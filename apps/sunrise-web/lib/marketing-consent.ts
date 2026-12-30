export const MARKETING_CONSENT_SOURCES = ["register", "settings"] as const

export type MarketingConsentSource = (typeof MARKETING_CONSENT_SOURCES)[number]

export type MarketingConsentRecord = {
  marketing_opt_in: boolean
  marketing_opt_in_at: string
  marketing_opt_in_source: MarketingConsentSource
}

export type MarketingRecipient = {
  email?: string | null
  marketing_opt_in?: boolean | null
}

export type ConsentQuery = {
  query: (sql: string, params?: unknown[]) => Promise<{ rows: Array<Record<string, unknown>>; rowCount?: number | null }>
}

export function coerceMarketingOptIn(value: unknown): boolean {
  return value === true
}

export function isMarketingConsentSource(value: unknown): value is MarketingConsentSource {
  return value === "register" || value === "settings"
}

export function recordMarketingChoice(
  optIn: boolean,
  source: MarketingConsentSource,
  at: Date = new Date(),
): MarketingConsentRecord {
  return {
    marketing_opt_in: optIn === true,
    marketing_opt_in_at: at.toISOString(),
    marketing_opt_in_source: source,
  }
}

export function filterMarketingRecipients<T extends MarketingRecipient>(rows: T[]): T[] {
  return rows.filter((row) => row.marketing_opt_in === true)
}

export function canSendMarketingEmail(row: MarketingRecipient | null | undefined): boolean {
  return row?.marketing_opt_in === true
}

export async function saveRegisterMarketingConsent(
  db: ConsentQuery,
  userId: string,
  optIn: boolean,
  at: Date = new Date(),
): Promise<MarketingConsentRecord> {
  const record = recordMarketingChoice(optIn, "register", at)
  await db.query(
    `
    update users
    set marketing_opt_in = $2,
        marketing_opt_in_at = $3,
        marketing_opt_in_source = $4,
        updated_at = now()
    where id = $1
    `,
    [userId, record.marketing_opt_in, record.marketing_opt_in_at, record.marketing_opt_in_source],
  )
  return record
}

export async function toggleMarketingConsent(
  db: ConsentQuery,
  userId: string,
  optIn: boolean,
  at: Date = new Date(),
): Promise<MarketingConsentRecord> {
  const record = recordMarketingChoice(optIn, "settings", at)
  await db.query(
    `
    update users
    set marketing_opt_in = $2,
        marketing_opt_in_at = $3,
        marketing_opt_in_source = $4,
        updated_at = now()
    where id = $1
    `,
    [userId, record.marketing_opt_in, record.marketing_opt_in_at, record.marketing_opt_in_source],
  )
  return record
}

export async function loadMarketingConsent(
  db: ConsentQuery,
  userId: string,
): Promise<MarketingConsentRecord & { marketing: boolean }> {
  const result = await db.query(
    `
    select marketing_opt_in, marketing_opt_in_at, marketing_opt_in_source
    from users
    where id = $1
    limit 1
    `,
    [userId],
  )
  const row = result.rows[0]
  const marketing = row?.marketing_opt_in === true
  const source = isMarketingConsentSource(row?.marketing_opt_in_source)
    ? row.marketing_opt_in_source
    : "register"
  const at =
    row?.marketing_opt_in_at instanceof Date
      ? row.marketing_opt_in_at.toISOString()
      : typeof row?.marketing_opt_in_at === "string"
        ? row.marketing_opt_in_at
        : new Date(0).toISOString()

  return {
    marketing,
    marketing_opt_in: marketing,
    marketing_opt_in_at: at,
    marketing_opt_in_source: source,
  }
}

export async function loadMarketingRecipientByEmail(
  db: ConsentQuery,
  email: string,
): Promise<MarketingRecipient | null> {
  const result = await db.query(
    `
    select email, marketing_opt_in
    from users
    where lower(email) = lower($1)
      and coalesce(deleted, false) = false
    limit 1
    `,
    [email],
  )
  const row = result.rows[0]
  if (!row) return null
  return {
    email: typeof row.email === "string" ? row.email : email,
    marketing_opt_in: row.marketing_opt_in === true,
  }
}

export async function listMarketingRecipients(db: ConsentQuery): Promise<MarketingRecipient[]> {
  const result = await db.query(
    `
    select email, marketing_opt_in
    from users
    where marketing_opt_in = true
      and coalesce(deleted, false) = false
    `,
  )
  return filterMarketingRecipients(
    result.rows.map((row) => ({
      email: typeof row.email === "string" ? row.email : null,
      marketing_opt_in: row.marketing_opt_in === true,
    })),
  )
}
