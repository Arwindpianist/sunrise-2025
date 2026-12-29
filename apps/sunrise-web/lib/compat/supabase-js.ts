import { db } from "@/lib/db"

type QueryPayload<T = any> = { data: T; error: any; count?: number | null }

type Filter =
  | { field: string; op: "=" | "neq" | "gt" | "gte" | "lt" | "lte"; value: any }
  | { field: string; op: "in"; value: any[] }
  | { field: string; op: "not"; operator: string; value: any }
  | { op: "or"; value: string }

class QueryBuilder {
  private table: string
  private filters: Filter[] = []
  private selectedColumns: string = "*"
  private headOnly = false
  private withCount = false
  private limitValue: number | null = null
  private orderBy: { column: string; ascending: boolean } | null = null
  private singleResult = false
  private pendingOp: "select" | "insert" | "update" | "delete" = "select"
  private pendingData: Record<string, any>[] | null = null
  private upsertConflictColumn: string | null = null

  constructor(table: string) {
    this.table = table
  }

  select(columns?: string, options?: { count?: "exact"; head?: boolean }) {
    // Supabase allows .insert().select() / .update().select() / .delete().select(); keep the pending op.
    if (this.pendingOp === "insert" || this.pendingOp === "update" || this.pendingOp === "delete") {
      if (columns) this.selectedColumns = columns.includes("(") ? "*" : columns
      return this
    }
    this.pendingOp = "select"
    if (columns) this.selectedColumns = columns.includes("(") ? "*" : columns
    this.headOnly = !!options?.head
    this.withCount = options?.count === "exact"
    return this
  }

  eq(field: string, value: any) {
    this.filters.push({ field, op: "=", value })
    return this
  }

  in(field: string, value: any[]) {
    this.filters.push({ field, op: "in", value })
    return this
  }

  neq(field: string, value: any) {
    this.filters.push({ field, op: "neq", value })
    return this
  }

  gt(field: string, value: any) {
    this.filters.push({ field, op: "gt", value })
    return this
  }

  gte(field: string, value: any) {
    this.filters.push({ field, op: "gte", value })
    return this
  }

  lt(field: string, value: any) {
    this.filters.push({ field, op: "lt", value })
    return this
  }

  lte(field: string, value: any) {
    this.filters.push({ field, op: "lte", value })
    return this
  }

  not(field: string, operator: string, value: any) {
    this.filters.push({ field, op: "not", operator, value })
    return this
  }

  or(value: string) {
    this.filters.push({ op: "or", value })
    return this
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.orderBy = { column, ascending: options?.ascending !== false }
    return this
  }

  range(from: number, to: number) {
    this.limitValue = Math.max(0, to - from + 1)
    return this
  }

  limit(value: number) {
    this.limitValue = value
    return this
  }

  single() {
    this.singleResult = true
    this.limitValue = this.limitValue ?? 1
    return this
  }

  insert(values: Record<string, any> | Record<string, any>[]) {
    this.pendingOp = "insert"
    this.pendingData = Array.isArray(values) ? values : [values]
    return this
  }

  upsert(values: Record<string, any> | Record<string, any>[], options?: { onConflict?: string; ignoreDuplicates?: boolean }) {
    this.pendingOp = "insert"
    this.pendingData = Array.isArray(values) ? values : [values]
    this.upsertConflictColumn = options?.onConflict ?? null
    return this
  }

  update(values: Record<string, any>) {
    this.pendingOp = "update"
    this.pendingData = [values]
    return this
  }

  delete() {
    this.pendingOp = "delete"
    return this
  }

  private buildWhereClause(startIndex = 1) {
    if (!this.filters.length) {
      return { whereClause: "", params: [] as any[] }
    }
    const parts: string[] = []
    const params: any[] = []
    let idx = startIndex
    for (const filter of this.filters) {
      if (filter.op === "or") {
        const clauses = filter.value.split(",").map((piece) => {
          const [field, operator, ...rest] = piece.split(".")
          const value = rest.join(".")
          if (!field || operator !== "eq") return null
          params.push(value)
          return `${field} = $${idx++}`
        }).filter(Boolean)
        if (clauses.length) parts.push(`(${clauses.join(" or ")})`)
        continue
      }
      if (filter.op === "=" || filter.op === "neq" || filter.op === "gt" || filter.op === "gte" || filter.op === "lt" || filter.op === "lte") {
        const sqlOp = { "=": "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" }[filter.op]
        parts.push(`${filter.field} ${sqlOp} $${idx}`)
        params.push(filter.value)
        idx += 1
      } else if (filter.op === "in") {
        const placeholders = filter.value.map(() => `$${idx++}`).join(",")
        parts.push(`${filter.field} in (${placeholders})`)
        params.push(...filter.value)
      } else if (filter.op === "not") {
        if (filter.operator === "is" && filter.value == null) {
          parts.push(`${filter.field} is not null`)
        } else if (filter.operator === "in" && Array.isArray(filter.value)) {
          const placeholders = filter.value.map(() => `$${idx++}`).join(",")
          parts.push(`${filter.field} not in (${placeholders})`)
          params.push(...filter.value)
        } else {
          parts.push(`${filter.field} <> $${idx}`)
          params.push(filter.value)
          idx += 1
        }
      }
    }
    return { whereClause: `where ${parts.join(" and ")}`, params }
  }

  private async execute(): Promise<QueryPayload<any>> {
    try {
      if (this.pendingOp === "insert") {
        const rowsToInsert = this.pendingData ?? []
        const inserted: any[] = []
        for (const row of rowsToInsert) {
          const keys = Object.keys(row)
          const values = keys.map((k) => row[k])
          const placeholders = keys.map((_, i) => `$${i + 1}`).join(", ")
          const conflict = this.upsertConflictColumn
            ? `on conflict (${this.upsertConflictColumn}) do update set ${keys
                .filter((k) => k !== this.upsertConflictColumn)
                .map((k) => `${k} = excluded.${k}`)
                .join(", ")}`
            : ""
          const returning = this.selectedColumns || "*"
          const sql = `insert into ${this.table} (${keys.join(", ")}) values (${placeholders}) ${conflict} returning ${returning}`
          const { rows } = await db.query(sql, values)
          inserted.push(...rows)
        }
        return { data: this.singleResult ? inserted[0] ?? null : inserted, error: null }
      }

      if (this.pendingOp === "update") {
        const valuesObj = this.pendingData?.[0] ?? {}
        const setKeys = Object.keys(valuesObj)
        const setClause = setKeys.map((k, i) => `${k} = $${i + 1}`).join(", ")
        const where = this.buildWhereClause(setKeys.length + 1)
        const returning = this.selectedColumns || "*"
        const sql = `update ${this.table} set ${setClause} ${where.whereClause} returning ${returning}`
        const { rows } = await db.query(sql, [...setKeys.map((k) => valuesObj[k]), ...where.params])
        return { data: this.singleResult ? rows[0] ?? null : rows, error: null }
      }

      if (this.pendingOp === "delete") {
        const where = this.buildWhereClause(1)
        const returning = this.selectedColumns || "*"
        const sql = `delete from ${this.table} ${where.whereClause} returning ${returning}`
        const { rows } = await db.query(sql, where.params)
        return { data: this.singleResult ? rows[0] ?? null : rows, error: null }
      }

      const where = this.buildWhereClause(1)
      const countSql = this.withCount ? `select count(*)::int as c from ${this.table} ${where.whereClause}` : ""
      const countResult = this.withCount ? await db.query(countSql, where.params) : null
      const orderClause = this.orderBy
        ? `order by ${this.orderBy.column} ${this.orderBy.ascending ? "asc" : "desc"}`
        : ""
      const limitClause = this.limitValue ? `limit ${this.limitValue}` : ""
      const sql = `select ${this.selectedColumns} from ${this.table} ${where.whereClause} ${orderClause} ${limitClause}`
      const { rows } = this.headOnly
        ? { rows: [] as any[] }
        : await db.query(sql, where.params)
      const count = countResult?.rows?.[0]?.c ?? null
      return {
        data: this.singleResult ? rows[0] ?? null : rows,
        error: null,
        count,
      }
    } catch (error) {
      return {
        data: this.singleResult ? null : [],
        error,
        count: null,
      }
    }
  }

  then<TResult1 = QueryPayload, TResult2 = never>(
    onfulfilled?: ((value: QueryPayload) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected)
  }
}

export type SupabaseClient = ReturnType<typeof createClient>

export function createClient(__url?: string, __key?: string, __options?: unknown) {
  return {
    auth: {
      signInWithPassword: async () => ({ data: { user: null as any, session: null as any }, error: null as { message: string } | null }),
      signUp: async (__credentials?: unknown) => ({ data: { user: null as any, session: null as any }, error: null as { message: string } | null }),
      signOut: async () => ({ error: null as { message: string } | null }),
      getSession: async () => ({ data: { session: null as any }, error: null as { message: string } | null }),
      getUser: async () => ({ data: { user: null as any }, error: null as { message: string } | null }),
      exchangeCodeForSession: async (__code?: string) => ({ data: { session: null as any, user: null as any }, error: null as { message: string } | null }),
      resetPasswordForEmail: async (__email?: string, __options?: unknown) => ({ data: null, error: null as { message: string } | null }),
      updateUser: async (__attributes?: unknown) => ({ data: { user: null }, error: null as { message: string } | null }),
      onAuthStateChange: (__callback?: unknown) => ({ data: { subscription: { unsubscribe: () => {} } } }),
      admin: {
        listUsers: async () => ({ data: { users: [] as any[] }, error: null as { message: string } | null }),
        getUserById: async (__id?: string) => ({ data: { user: null as any }, error: null as { message: string } | null }),
        deleteUser: async (__id?: string) => ({ data: { user: null as any }, error: null as { message: string } | null }),
        updateUserById: async (__id?: string, __attributes?: unknown) => ({ data: { user: null as any }, error: null as { message: string } | null }),
        signOut: async (__id?: string) => ({ error: null as { message: string } | null }),
      },
    },
    from: (table: string) => new QueryBuilder(table),
    rpc: async (__fn?: string, __args?: unknown) => ({ data: null as any, error: null as { message: string } | null }),
    functions: {
      invoke: async <T = any>(__name?: string, __options?: unknown): Promise<{ data: T | null; error: { message: string } | null }> => ({ data: null, error: null }),
    },
  }
}
