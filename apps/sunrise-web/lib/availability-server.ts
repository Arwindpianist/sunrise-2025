import { createHash, randomBytes } from "node:crypto"
import type { PoolClient } from "pg"
import { sendAvailabilityEmail } from "@repo/email"
import type { BrandId } from "@repo/shared-types"
import { db } from "@/lib/db"
import { MAX_RANGES, parseRanges, type AwayRange, type ConfirmVia, type OptInPayload, type OptInResult } from "@/lib/availability"
import { todayInMalaysia } from "@/lib/clash-logic"
import { isDevOutbox, telegramApi, writeDevOutbox } from "@/lib/outbound"
import { resolveEffectiveBrandId } from "@/lib/request-brand"
import { trustedOrigin } from "@/lib/trusted-origin"

export const newToken = () => randomBytes(32).toString("base64url")
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex")
export const isTokenShaped = (token: unknown): token is string => typeof token === "string" && /^[\w-]{43}$/.test(token)

export async function inTransaction<T>(run: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await db.connect()
  try {
    await client.query("begin")
    const result = await run(client)
    await client.query("commit")
    return result
  } catch (error) {
    await client.query("rollback").catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

const manageUrl = (origin: string, token: string) => `${origin}/availability/${token}`

/** Validates the optional availability block on a public form before the contact is saved. */
export function parseOptIn(raw: unknown, allowTelegram: boolean): { optIn: OptInPayload | null } | { error: string } {
  if (!raw || typeof raw !== "object") return { optIn: null }
  const input = raw as Partial<OptInPayload>
  if (input.consent !== true) return { error: "Please tick the consent box to share your availability." }
  const parsed = parseRanges(input.ranges, todayInMalaysia())
  if ("error" in parsed) return parsed
  const confirmVia: ConfirmVia = allowTelegram && input.confirmVia === "telegram" ? "telegram" : "email"
  return { optIn: { consent: true, ranges: parsed.ranges, confirmVia } }
}

async function emailGuest(opts: Parameters<typeof sendAvailabilityEmail>[0]) {
  if (isDevOutbox()) return writeDevOutbox({ email: opts })
  return sendAvailabilityEmail(opts)
}

/** Telegram rejects non-https URL buttons, so local links go in the text. */
async function telegramWithLink(chatId: string, text: string, label: string, url: string) {
  const canButton = url.startsWith("https://")
  await telegramApi("sendMessage", {
    chat_id: chatId,
    text: canButton ? text : `${text}\n\n${url}`,
    link_preview_options: { is_disabled: true },
    ...(canButton ? { reply_markup: { inline_keyboard: [[{ text: label, url }]] } } : {}),
  })
}

/** Inline callbacks only work when this deployment's webhook receives them with a secret. */
async function callbacksAvailable(origin: string): Promise<boolean> {
  if (!process.env.TELEGRAM_WEBHOOK_SECRET) return false
  if (isDevOutbox()) return true
  try {
    const info = await telegramApi<{ url?: string; allowed_updates?: string[] }>("getWebhookInfo", {})
    const receivesCallbacks = !info.allowed_updates?.length || info.allowed_updates.includes("callback_query")
    return receivesCallbacks && Boolean(info.url?.endsWith("/api/telegram/webhook")) && process.env.VERCEL_ENV !== "preview" && origin.startsWith("https://")
  } catch {
    return false
  }
}

function summarise(ranges: AwayRange[]) {
  if (!ranges.length) return "No dates added yet."
  const lines = ranges
    .slice(0, 5)
    .map((r) => `• ${r.start}${r.end !== r.start ? ` to ${r.end}` : ""} (${r.category})`)
  if (ranges.length > 5) lines.push(`• and ${ranges.length - 5} more`)
  return lines.join("\n")
}

export async function requestAvailability(request: Request, contactId: string, optIn: OptInPayload): Promise<OptInResult> {
  try {
    const brand = await resolveEffectiveBrandId()
    const origin = trustedOrigin(request, brand)
    const { rows } = await db.query<{ first_name: string; email: string; telegram_chat_id: string | null; user_id: string; organiser: string | null }>(
      `select c.first_name, c.email, c.telegram_chat_id, c.user_id, u.full_name as organiser
       from contacts c join users u on u.id = c.user_id where c.id = $1`,
      [contactId],
    )
    const contact = rows[0]
    if (!contact) return { status: "failed", error: "We could not find your details." }
    const organiser = contact.organiser?.trim().slice(0, 80) || "the organiser"

    const attempts: ConfirmVia[] = optIn.confirmVia === "telegram" && /^[1-9]\d{0,15}$/.test(contact.telegram_chat_id || "") ? ["telegram", "email"] : ["email"]
    for (const via of attempts) {
      const destination = via === "telegram" ? contact.telegram_chat_id! : contact.email.toLowerCase()
      const recent = await db.query<{ mine: number; total: number }>(
        `select count(*) filter (where r.destination = $1)::int as mine,
                count(*) filter (where c.user_id = $2)::int as total
         from availability_requests r join contacts c on c.id = r.contact_id
         where r.created_at > now() - interval '24 hours' and (r.destination = $1 or c.user_id = $2)`,
        [destination, contact.user_id],
      )
      if (recent.rows[0].mine >= 5 || recent.rows[0].total >= 200) {
        return { status: "failed", error: "Too many confirmation requests today. Please try again tomorrow." }
      }

      const token = newToken()
      await db.query(
        `insert into availability_requests (contact_id, confirm_via, destination, ranges, brand_id, origin, token_hash, expires_at)
         values ($1, $2, $3, $4, $5, $6, $7, now() + interval '48 hours')`,
        [contactId, via, destination, JSON.stringify(optIn.ranges), brand, origin, hashToken(token)],
      )

      let delivered = false
      if (via === "email") {
        delivered = await emailGuest({ to: contact.email, name: contact.first_name, organiserName: organiser, url: manageUrl(origin, token), kind: "confirm", brand })
      } else {
        const text =
          `Share your availability with ${organiser}?\n\n${summarise(optIn.ranges)}\n\n` +
          `They will only see the dates and a general category, including days you have been invited to other Sunrise or Sunset events through this Telegram account. ` +
          `If this wasn't you, ignore this message.`
        try {
          if (await callbacksAvailable(origin)) {
            await telegramApi("sendMessage", {
              chat_id: destination,
              text,
              reply_markup: {
                inline_keyboard: [[
                  { text: "✅ Confirm", callback_data: `av:${token}` },
                  { text: "Not me", callback_data: `avno:${token}` },
                ]],
              },
            })
          } else {
            await telegramWithLink(destination, text, "Confirm", manageUrl(origin, token))
          }
          delivered = true
        } catch (error) {
          console.error("Availability Telegram confirmation failed:", (error as Error).message)
        }
      }

      if (delivered) return { status: "sent", via }
      await db.query(`delete from availability_requests where token_hash = $1`, [hashToken(token)])
    }
    return { status: "failed", error: "We couldn't send your confirmation link. Please try again later." }
  } catch (error) {
    console.error("requestAvailability:", (error as Error).message)
    return { status: "failed", error: "We couldn't save your availability. Your contact details were saved." }
  }
}

type PendingRow = {
  id: string
  contact_id: string
  confirm_via: ConfirmVia
  destination: string
  ranges: AwayRange[]
  brand_id: BrandId
  origin: string
  first_name: string
  organiser: string | null
}

const PENDING_SQL = `
  select r.id, r.contact_id, r.confirm_via, r.destination, r.ranges, r.brand_id, r.origin, c.first_name, u.full_name as organiser
  from availability_requests r
  join contacts c on c.id = r.contact_id
  join users u on u.id = c.user_id
  where r.token_hash = $1 and r.expires_at > now()
    and ((r.confirm_via = 'email' and lower(c.email) = r.destination)
      or (r.confirm_via = 'telegram' and c.telegram_chat_id = r.destination))`

export async function findPending(token: string): Promise<PendingRow | null> {
  if (!isTokenShaped(token)) return null
  return (await db.query<PendingRow>(PENDING_SQL, [hashToken(token)])).rows[0] ?? null
}

async function insertRanges(client: PoolClient, contactId: string, ranges: AwayRange[]) {
  if (!ranges.length) return
  await client.query(
    `insert into contact_availability (contact_id, start_date, end_date, category, note, source)
     select $1, r.start::date, r."end"::date, r.category, nullif(r.note, ''), 'self_declared'
     from jsonb_to_recordset($2::jsonb) as r(start text, "end" text, category text, note text)
     where not exists (
       select 1 from contact_availability a
       where a.contact_id = $1 and a.source = 'self_declared'
         and a.start_date = r.start::date and a.end_date = r."end"::date and a.category = r.category)`,
    [contactId, JSON.stringify(ranges)],
  )
}

/**
 * Turns a pending request into consent. Returns the management token and
 * sends the guest a copy so they can withdraw later.
 */
export async function confirmAvailability(token: string, telegramChatId?: string): Promise<string | null> {
  if (!isTokenShaped(token)) return null
  const manageToken = newToken()

  const pending = await inTransaction(async (client) => {
    const row = (await client.query<PendingRow>(`${PENDING_SQL} for update of r`, [hashToken(token)])).rows[0]
    if (!row) return null
    if (telegramChatId !== undefined && (row.confirm_via !== "telegram" || row.destination !== telegramChatId)) return null

    const email = row.confirm_via === "email" ? row.destination : null
    const chat = row.confirm_via === "telegram" ? row.destination : null

    const existing = (
      await client.query<{ id: string; verified_email: string | null; verified_telegram_chat_id: string | null }>(
        `select id, verified_email, verified_telegram_chat_id from availability_consents where contact_id = $1 for update`,
        [row.contact_id],
      )
    ).rows[0]
    const samePerson = existing && (email ? existing.verified_email === email : existing.verified_telegram_chat_id === chat)

    if (existing && samePerson) {
      await client.query(`update availability_consents set manage_token_hash = $2, brand_id = $3 where id = $1`, [existing.id, hashToken(manageToken), row.brand_id])
    } else {
      // Never hand one person's notes or calendar to a different identity.
      await client.query(`delete from availability_consents where contact_id = $1`, [row.contact_id])
      await client.query(`delete from contact_availability where contact_id = $1`, [row.contact_id])
      await client.query(
        `insert into availability_consents (contact_id, confirmed_via, verified_email, verified_telegram_chat_id, brand_id, manage_token_hash)
         values ($1, $2, $3, $4, $5, $6)`,
        [row.contact_id, row.confirm_via, email, chat, row.brand_id, hashToken(manageToken)],
      )
    }

    const count = (await client.query<{ n: number }>(
      `select count(*)::int as n from contact_availability where contact_id = $1 and source = 'self_declared'`,
      [row.contact_id],
    )).rows[0].n
    await insertRanges(client, row.contact_id, row.ranges.slice(0, Math.max(0, MAX_RANGES - count)))
    // Expire rather than delete so the daily rate limit still sees it.
    await client.query(
      `update availability_requests set expires_at = now(), ranges = '[]' where contact_id = $1 and expires_at > now()`,
      [row.contact_id],
    )
    return row
  })
  if (!pending) return null

  const url = manageUrl(pending.origin, manageToken)
  const organiser = pending.organiser?.trim().slice(0, 80) || "the organiser"
  try {
    if (pending.confirm_via === "telegram") {
      await telegramWithLink(pending.destination, `Confirmed. ${organiser} can now see when you're away. Keep this message to edit your dates, connect a calendar or withdraw.`, "Manage or withdraw", url)
    } else {
      await emailGuest({ to: pending.destination, name: pending.first_name, organiserName: organiser, url, kind: "manage", brand: pending.brand_id })
    }
  } catch (error) {
    console.error("Availability manage link failed:", (error as Error).message)
  }
  return manageToken
}

export async function declineFromTelegram(token: string, chatId: string) {
  if (!isTokenShaped(token)) return false
  const r = await db.query(
    `update availability_requests set expires_at = now(), ranges = '[]'
     where token_hash = $1 and confirm_via = 'telegram' and destination = $2 and expires_at > now()`,
    [hashToken(token), chatId],
  )
  return (r.rowCount ?? 0) > 0
}

export type Consent = { id: string; contact_id: string; brand_id: BrandId; organiser: string | null }

export async function findConsent(token: string): Promise<Consent | null> {
  if (!isTokenShaped(token)) return null
  const { rows } = await db.query<Consent>(
    `select ac.id, ac.contact_id, ac.brand_id, u.full_name as organiser
     from availability_consents ac
     join contacts c on c.id = ac.contact_id
     join users u on u.id = c.user_id
     where ac.manage_token_hash = $1`,
    [hashToken(token)],
  )
  return rows[0] ?? null
}

export async function listDeclared(contactId: string): Promise<AwayRange[]> {
  const { rows } = await db.query<AwayRange>(
    `select to_char(start_date, 'YYYY-MM-DD') as start, to_char(end_date, 'YYYY-MM-DD') as "end", category, coalesce(note, '') as note
     from contact_availability where contact_id = $1 and source = 'self_declared' and end_date >= $2::date - 30
     order by start_date`,
    [contactId, todayInMalaysia()],
  )
  return rows
}

/** Locks the consent row so writes cannot race a withdrawal. */
export async function lockConsent(client: PoolClient, consentId: string) {
  return ((await client.query(`select id from availability_consents where id = $1 for update`, [consentId])).rowCount ?? 0) > 0
}

export async function replaceDeclared(consent: Consent, ranges: AwayRange[]) {
  await inTransaction(async (client) => {
    if (!(await lockConsent(client, consent.id))) return
    await client.query(`delete from contact_availability where contact_id = $1 and source = 'self_declared'`, [consent.contact_id])
    await insertRanges(client, consent.contact_id, ranges)
  })
}

export async function handleAvailabilityCallback(query: {
  id: string
  data?: string
  from?: { id: number }
  message?: { message_id: number; chat: { id: number; type: string } }
}) {
  const [action, token = ""] = (query.data || "").split(":")
  const chat = query.message?.chat
  let text = "This request has expired or was already used."
  if (chat && chat.type === "private" && chat.id === query.from?.id) {
    const chatId = String(chat.id)
    if (action === "av" && (await confirmAvailability(token, chatId))) text = "Thanks, your availability is shared."
    if (action === "avno" && (await declineFromTelegram(token, chatId))) text = "Okay, nothing was shared."
    await telegramApi("editMessageReplyMarkup", { chat_id: chat.id, message_id: query.message!.message_id, reply_markup: { inline_keyboard: [] } }).catch(() => {})
  }
  await telegramApi("answerCallbackQuery", { callback_query_id: query.id, text }).catch(() => {})
}
