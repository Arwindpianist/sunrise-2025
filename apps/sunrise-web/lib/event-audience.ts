import { db } from "@/lib/db"
import { getContactIdsForEventCategory } from "@/lib/event-contact-ids"
import { toRateTier, type RateTier } from "@/lib/channel-rates"

export type AudienceContact = {
  id: string
  first_name: string | null
  last_name: string | null
  email: string | null
  phone: string | null
  telegram_chat_id: string | null
}

export const isUuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)

/** Resolves `all` or one of the caller's category ids. Returns null for unknown ids. */
export async function resolveAudienceName(userId: string, audience: string | null | undefined): Promise<string | null> {
  if (!audience || audience === "all") return "general"
  if (!isUuid(audience)) return null
  const { rows } = await db.query<{ name: string }>(
    `select name from contact_categories where id = $1 and user_id = $2 limit 1`,
    [audience, userId],
  )
  return rows[0]?.name ?? null
}

export async function loadAudienceContacts(userId: string, categoryName: string | null): Promise<AudienceContact[]> {
  const ids = await getContactIdsForEventCategory(userId, categoryName)
  if (ids.length === 0) return []
  const { rows } = await db.query<AudienceContact>(
    `select id, first_name, last_name, email, phone, telegram_chat_id
     from contacts where user_id = $1 and id = any($2::uuid[])
     order by created_at desc nulls last, id`,
    [userId, ids],
  )
  return rows
}

export async function getUserTier(userId: string): Promise<RateTier> {
  const { rows } = await db.query<{ tier: string | null }>(
    `select tier from user_subscriptions where user_id = $1 and status = 'active'
     order by created_at desc nulls last limit 1`,
    [userId],
  )
  return toRateTier(rows[0]?.tier)
}
