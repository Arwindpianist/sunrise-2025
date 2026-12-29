import { db } from "@/lib/db"
import { inTransaction, lockConsent } from "@/lib/availability-server"
import type { CalendarProvider } from "@/lib/availability"
import { busyDaysToRanges, type BusyBlock } from "@/lib/busy-days"
import { addDays, todayInMalaysia } from "@/lib/clash-logic"
import { decryptGuestToken, encryptGuestToken, hasGuestTokenKey } from "@/lib/guest-token-crypto"

const GOOGLE_SCOPE = "https://www.googleapis.com/auth/calendar.freebusy"
const HORIZON_DAYS = 180
export const OAUTH_COOKIE = "guest_calendar_oauth"

type ProviderConfig = {
  authUrl: string
  tokenUrl: string
  scope: string
  extra: Record<string, string>
  credentials: () => [string | undefined, string | undefined]
}

const PROVIDERS: Record<CalendarProvider, ProviderConfig> = {
  google: {
    authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    scope: GOOGLE_SCOPE,
    extra: { access_type: "offline", prompt: "consent" },
    credentials: () => [process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET],
  },
  microsoft: {
    authUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
    tokenUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
    scope: "offline_access Calendars.ReadBasic",
    extra: { prompt: "select_account" },
    credentials: () => [process.env.MICROSOFT_CLIENT_ID, process.env.MICROSOFT_CLIENT_SECRET],
  },
}

export function availableProviders(): CalendarProvider[] {
  if (!hasGuestTokenKey()) return []
  return (Object.keys(PROVIDERS) as CalendarProvider[]).filter((p) => PROVIDERS[p].credentials().every(Boolean))
}

export function isAvailableProvider(value: unknown): value is CalendarProvider {
  return availableProviders().includes(value as CalendarProvider)
}

export const calendarRedirectUri = (origin: string, provider: CalendarProvider) =>
  `${origin}/api/availability/calendar/${provider}/callback`

const context = (consentId: string, provider: CalendarProvider) => `${consentId}:${provider}`

export function authorizationUrl(provider: CalendarProvider, redirectUri: string, state: string) {
  const cfg = PROVIDERS[provider]
  const params = new URLSearchParams({
    client_id: cfg.credentials()[0]!,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: cfg.scope,
    state,
    ...cfg.extra,
  })
  return `${cfg.authUrl}?${params}`
}

type TokenResponse = { access_token: string; refresh_token?: string; scope?: string }

async function tokenRequest(provider: CalendarProvider, body: Record<string, string>): Promise<TokenResponse> {
  const cfg = PROVIDERS[provider]
  const [id, secret] = cfg.credentials()
  const res = await fetch(cfg.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: id!, client_secret: secret!, ...body }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error(`${provider} token request failed (${res.status})`)
  return res.json()
}

const microsoftUtc = (value: string) => Date.parse(value.endsWith("Z") ? value : `${value.slice(0, 19)}Z`)

async function fetchBusy(provider: CalendarProvider, accessToken: string, from: string, to: string): Promise<BusyBlock[]> {
  const timeMin = new Date(`${from}T00:00:00+08:00`).toISOString()
  const timeMax = new Date(`${addDays(to, 1)}T00:00:00+08:00`).toISOString()
  const auth = { Authorization: `Bearer ${accessToken}` }

  if (provider === "google") {
    const res = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
      method: "POST",
      headers: { ...auth, "Content-Type": "application/json" },
      body: JSON.stringify({ timeMin, timeMax, timeZone: "Asia/Kuala_Lumpur", items: [{ id: "primary" }] }),
      signal: AbortSignal.timeout(15_000),
    })
    if (!res.ok) throw new Error(`google freebusy failed (${res.status})`)
    const data = (await res.json()) as { calendars?: Record<string, { busy?: { start: string; end: string }[]; errors?: unknown[] }> }
    const calendar = data.calendars?.primary
    if (!calendar || calendar.errors?.length) throw new Error("google calendar unavailable")
    return (calendar.busy ?? []).map((b) => ({ start: Date.parse(b.start), end: Date.parse(b.end) }))
  }

  const blocks: BusyBlock[] = []
  const query = new URLSearchParams({ startDateTime: timeMin, endDateTime: timeMax, $select: "start,end,showAs", $top: "500" })
  let next: string | undefined = `https://graph.microsoft.com/v1.0/me/calendarView?${query}`
  for (let page = 0; next && page < 10; page++) {
    const res: Response = await fetch(next, {
      headers: { ...auth, Prefer: 'outlook.timezone="UTC"' },
      signal: AbortSignal.timeout(15_000),
    })
    if (!res.ok) throw new Error(`microsoft calendarView failed (${res.status})`)
    const data = (await res.json()) as {
      value?: { start: { dateTime: string }; end: { dateTime: string }; showAs: string }[]
      "@odata.nextLink"?: string
    }
    for (const item of data.value ?? []) {
      if (["free", "workingElsewhere"].includes(item.showAs)) continue
      let start = microsoftUtc(item.start.dateTime)
      let end = microsoftUtc(item.end.dateTime)
      // All-day items come back as midnight UTC boundaries; keep them on their own day.
      if (item.start.dateTime.includes("T00:00:00") && item.end.dateTime.includes("T00:00:00")) {
        start -= 8 * 3_600_000
        end -= 8 * 3_600_000
      }
      blocks.push({ start, end })
    }
    const link = data["@odata.nextLink"]
    next = link?.startsWith("https://graph.microsoft.com/") ? link : undefined
  }
  return blocks
}

type Connection = { id: string; provider: CalendarProvider; refresh_token_encrypted: string }

export async function connectCalendar(consentId: string, provider: CalendarProvider, code: string, redirectUri: string) {
  const tokens = await tokenRequest(provider, { code, redirect_uri: redirectUri, grant_type: "authorization_code" })
  if (!tokens.refresh_token) throw new Error("No refresh token returned")
  if (provider === "google" && !tokens.scope?.split(" ").includes(GOOGLE_SCOPE)) throw new Error("Free/busy scope not granted")
  await db.query(
    `insert into guest_calendar_connections (consent_id, provider, refresh_token_encrypted) values ($1, $2, $3)
     on conflict (consent_id, provider) do update set refresh_token_encrypted = excluded.refresh_token_encrypted, last_error = null`,
    [consentId, provider, encryptGuestToken(tokens.refresh_token, context(consentId, provider))],
  )
  return syncConsent(consentId)
}

/**
 * Refreshes every connection for one guest and replaces their calendar days.
 * On failure the previous days are kept.
 */
export async function syncConsent(consentId: string): Promise<boolean> {
  const consent = (await db.query<{ contact_id: string }>(`select contact_id from availability_consents where id = $1`, [consentId])).rows[0]
  if (!consent) return false
  const connections = (
    await db.query<Connection>(`select id, provider, refresh_token_encrypted from guest_calendar_connections where consent_id = $1`, [consentId])
  ).rows

  const from = todayInMalaysia()
  const to = addDays(from, HORIZON_DAYS)
  const blocks: BusyBlock[] = []
  for (const conn of connections) {
    try {
      const ctx = context(consentId, conn.provider)
      const tokens = await tokenRequest(conn.provider, {
        grant_type: "refresh_token",
        refresh_token: decryptGuestToken(conn.refresh_token_encrypted, ctx),
      })
      if (tokens.refresh_token) {
        await db.query(`update guest_calendar_connections set refresh_token_encrypted = $2 where id = $1`, [conn.id, encryptGuestToken(tokens.refresh_token, ctx)])
      }
      blocks.push(...(await fetchBusy(conn.provider, tokens.access_token, from, to)))
    } catch (error) {
      const message = (error as Error).message.slice(0, 200)
      await db.query(`update guest_calendar_connections set last_error = $2 where id = $1`, [conn.id, message])
      return false
    }
  }

  const ranges = busyDaysToRanges(blocks, from, to)
  const ids = connections.map((c) => c.id)
  await inTransaction(async (client) => {
    if (!(await lockConsent(client, consentId))) return
    const current = await client.query(`select id from guest_calendar_connections where consent_id = $1 and id = any($2::uuid[])`, [consentId, ids])
    if (current.rowCount !== ids.length) return // disconnected mid-sync
    await client.query(`delete from contact_availability where contact_id = $1 and source = 'calendar'`, [consent.contact_id])
    await client.query(
      `insert into contact_availability (contact_id, start_date, end_date, category, source)
       select $1, s::date, e::date, 'busy', 'calendar' from unnest($2::text[], $3::text[]) as t(s, e)`,
      [consent.contact_id, ranges.map((r) => r.start), ranges.map((r) => r.end)],
    )
    await client.query(`update guest_calendar_connections set last_synced_at = now(), last_error = null where id = any($1::uuid[])`, [ids])
  })
  return true
}

async function dropConnections(consentId: string, provider: CalendarProvider | null, withdraw: boolean) {
  // The Google client is shared with sign-in, so only the stored token is destroyed.
  await inTransaction(async (client) => {
    if (!(await lockConsent(client, consentId))) return
    await client.query(
      `delete from guest_calendar_connections where consent_id = $1 and ($2::text is null or provider = $2)`,
      [consentId, provider],
    )
    const { contact_id } = (await client.query<{ contact_id: string }>(`select contact_id from availability_consents where id = $1`, [consentId])).rows[0]
    await client.query(`delete from contact_availability where contact_id = $1 and ($2 or source = 'calendar')`, [contact_id, withdraw])
    if (withdraw) {
      await client.query(`delete from availability_consents where id = $1`, [consentId])
      await client.query(`update availability_requests set expires_at = least(expires_at, now()), ranges = '[]' where contact_id = $1`, [contact_id])
    }
  })
}

export async function disconnectCalendar(consentId: string, provider: CalendarProvider) {
  await dropConnections(consentId, provider, false)
  await syncConsent(consentId)
}

export async function withdrawConsent(consentId: string) {
  await dropConnections(consentId, null, true)
}
