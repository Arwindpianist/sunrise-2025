import type { BrandId } from "@repo/config"
import { CHANNEL_BURN_BY_TYPE, type ChannelType } from "@/lib/financial-model"
import { db } from "@/lib/db"

export type UsageChannel = Extract<
  ChannelType,
  "email" | "telegram" | "discord" | "slack"
>

export async function resolveEventBrandId(
  eventId: string | null | undefined,
  fallback: BrandId,
): Promise<BrandId> {
  if (!eventId) return fallback
  const { rows } = await db.query<{ brand_id: string | null }>(
    `select brand_id from events where id = $1 limit 1`,
    [eventId],
  )
  const brand = rows[0]?.brand_id
  if (brand === "sunset" || brand === "sunrise") return brand
  return fallback
}

/**
 * Debit wallet and write an attributed usage ledger row.
 * `messageCount` is multiplied by the channel burn rate from the financial model.
 */
export async function recordUsage(params: {
  userId: string
  brandId: BrandId
  channel: UsageChannel
  messageCount: number
  eventId?: string | null
  description: string
}): Promise<{ tokens: number; newBalance: number }> {
  const count = Math.max(0, Math.floor(params.messageCount))
  if (count <= 0) {
    const { rows } = await db.query<{ balance: number }>(
      `select balance from user_balances where user_id = $1 limit 1`,
      [params.userId],
    )
    return { tokens: 0, newBalance: Number(rows[0]?.balance ?? 0) }
  }

  const burnPerMessage = CHANNEL_BURN_BY_TYPE[params.channel] ?? 1
  const tokens = count * burnPerMessage
  const client = await db.connect()

  try {
    await client.query("begin")

    const balRes = await client.query<{ balance: number }>(
      `select balance from user_balances where user_id = $1 for update`,
      [params.userId],
    )
    const current = Number(balRes.rows[0]?.balance ?? 0)
    const newBalance = current - tokens

    if (balRes.rows[0]) {
      await client.query(
        `update user_balances set balance = $1, updated_at = now() where user_id = $2`,
        [newBalance, params.userId],
      )
    } else {
      await client.query(
        `insert into user_balances (id, user_id, balance, updated_at) values (gen_random_uuid(), $1, $2, now())`,
        [params.userId, newBalance],
      )
    }

    await client.query(
      `
      insert into transactions (
        id, user_id, type, amount, description, status, created_at,
        brand_id, channel, event_id, tokens
      )
      values (
        gen_random_uuid(), $1, 'usage', $2, $3, 'completed', now(),
        $4, $5, $6, $7
      )
      `,
      [
        params.userId,
        -tokens,
        params.description,
        params.brandId,
        params.channel,
        params.eventId ?? null,
        -tokens,
      ],
    )

    await client.query("commit")
    return { tokens, newBalance }
  } catch (error) {
    try {
      await client.query("rollback")
    } catch {
      // ignore
    }
    throw error
  } finally {
    client.release()
  }
}
