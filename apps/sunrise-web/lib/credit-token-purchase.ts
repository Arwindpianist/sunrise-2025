import { db } from "@/lib/db"
import { findTopupPack } from "@/lib/token-topup"

export async function creditTokenPurchase(input: {
  userId: string
  packName: string
  stripePaymentId: string
  amountSen: number
}): Promise<{ credited: boolean; tokens: number }> {
  const pack = findTopupPack(input.packName)
  if (!pack) {
    throw new Error("Unknown token pack")
  }
  if (!Number.isFinite(input.amountSen) || input.amountSen <= 0) {
    throw new Error("Invalid payment amount")
  }

  const client = await db.connect()
  try {
    await client.query("BEGIN")
    const inserted = await client.query<{ id: string }>(
      `insert into transactions (user_id, type, amount, tokens, description, status, stripe_payment_id)
       values ($1::uuid, 'purchase', $2, $2, $3, 'completed', $4)
       on conflict (stripe_payment_id) do nothing
       returning id`,
      [input.userId, pack.tokens, `Token purchase: ${pack.name}`, input.stripePaymentId],
    )

    if (!inserted.rowCount) {
      await client.query("COMMIT")
      return { credited: false, tokens: pack.tokens }
    }

    await client.query(
      `insert into user_balances (id, user_id, balance, created_at, updated_at)
       values (gen_random_uuid(), $1::uuid, $2, now(), now())
       on conflict (user_id) do update
         set balance = user_balances.balance + excluded.balance,
             updated_at = now()`,
      [input.userId, pack.tokens],
    )
    await client.query(
      `update users
         set token_balance = coalesce(token_balance, 0) + $2,
             updated_at = now()
       where id = $1::uuid`,
      [input.userId, pack.tokens],
    )
    await client.query("COMMIT")
    return { credited: true, tokens: pack.tokens }
  } catch (error) {
    await client.query("ROLLBACK")
    throw error
  } finally {
    client.release()
  }
}
