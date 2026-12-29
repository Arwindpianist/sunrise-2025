'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { signOut, useSession } from 'next-auth/react'
import { usePathname } from 'next/navigation'
type AppUser = {
  id: string
  email?: string | null
  user_metadata?: { full_name?: string | null } | null
}

type SupabaseContext = {
  supabase: any
  user: AppUser | null
}

const Context = createContext<SupabaseContext | undefined>(undefined)

/** PostgREST-shaped error returned when client code still calls `.from()` after Neon migration. */
export const CLIENT_DB_DISABLED_ERROR = {
  message:
    "Direct database access from the browser is disabled. Use fetch() to a Next.js route under /api/... (server uses Neon via db or the server compat layer).",
  code: "client_db_disabled",
  details: null,
  hint: null,
} as const

/**
 * Chainable no-op builder: never silently returns fake rows (that caused null derefs and false success).
 * Always resolves with `error: CLIENT_DB_DISABLED_ERROR` so `if (error)` paths fire.
 */
class ClientQueryBuilder {
  private singleMode = false
  private maybeSingleMode = false
  private headMode = false
  private includeCount = false

  select(_columns?: string, options?: { count?: "exact"; head?: boolean }) {
    this.headMode = !!options?.head
    this.includeCount = options?.count === "exact"
    return this
  }

  insert(__values?: unknown) {
    return this
  }

  upsert(__values?: unknown, __options?: { onConflict?: string }) {
    return this
  }

  update(__values?: Record<string, unknown>) {
    return this
  }

  delete() {
    return this
  }

  eq(__field: string, __value: unknown) {
    return this
  }

  neq(__field: string, __value: unknown) {
    return this
  }

  in(__field: string, __value: unknown[]) {
    return this
  }

  not(__column: string, __operator: string, __value: unknown) {
    return this
  }

  is(__column: string, __value: unknown) {
    return this
  }

  or(__filters: string) {
    return this
  }

  filter(__column: string, __operator: string, __value: unknown) {
    return this
  }

  match(__query: Record<string, unknown>) {
    return this
  }

  ilike(__column: string, __pattern: string) {
    return this
  }

  like(__column: string, __pattern: string) {
    return this
  }

  gte(__column: string, __value: unknown) {
    return this
  }

  lte(__column: string, __value: unknown) {
    return this
  }

  gt(__column: string, __value: unknown) {
    return this
  }

  lt(__column: string, __value: unknown) {
    return this
  }

  textSearch(__column: string, __query: string) {
    return this
  }

  order(__column: string, __options?: { ascending?: boolean }) {
    return this
  }

  range(__from: number, __to: number) {
    return this
  }

  limit(__value: number) {
    return this
  }

  single() {
    this.singleMode = true
    return this
  }

  maybeSingle() {
    this.singleMode = true
    this.maybeSingleMode = true
    return this
  }

  async then(resolve: (value: unknown) => void) {
    if (process.env.NODE_ENV === "development") {
      console.error("[sunrise-web]", CLIENT_DB_DISABLED_ERROR.message)
    }
    resolve({
      data: this.singleMode ? null : [],
      error: { ...CLIENT_DB_DISABLED_ERROR },
      count: this.includeCount ? null : null,
      head: this.headMode,
    })
  }
}

export default function SupabaseProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const [user, setUser] = useState<AppUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const pathname = usePathname()
  const { data: session, status } = useSession()

  useEffect(() => {
    if (status === 'loading') {
      return
    }

    if (session?.user?.id) {
      setUser({
        id: session.user.id,
        email: session.user.email,
      })
    } else {
      setUser(null)
    }

    setIsLoading(false)

  }, [status, session, pathname])

  const supabase = {
    auth: {
      getSession: async () => ({
        data: {
          session: session?.user?.id
            ? { user: { id: session.user.id, email: session.user.email } }
            : null,
        },
      }),
      signOut: async () => {
        await signOut({ callbackUrl: '/' })
      },
      getUser: async () => ({
        data: {
          user: session?.user?.id
            ? { id: session.user.id, email: session.user.email }
            : null,
        },
      }),
    },
    from: () => new ClientQueryBuilder(),
  }

  if (isLoading) {
    return null // or a loading spinner
  }

  return (
    <Context.Provider value={{ supabase, user }}>
      {children}
    </Context.Provider>
  )
}

export const useSupabase = () => {
  const context = useContext(Context)
  if (context === undefined) {
    throw new Error('useSupabase must be used inside SupabaseProvider')
  }
  return context
} 