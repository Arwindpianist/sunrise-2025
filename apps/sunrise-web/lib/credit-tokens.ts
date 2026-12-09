import type { PoolClient } from "pg"
import { db } from "@/lib/db"

export type CreditTokensParams = {
  userId: string
  amount: number
  type: string
  description: string
  /** When set, runs inside the caller's open transaction (no begin/commit). */
  client?: PoolClient
}

/**
 * Atomically credit a user's wallet and append a ledger row.
 * Prefer this over upsert({ balance }) which overwrites instead of incrementing.
 */
export async function creditTokens(
  params: CreditTokensParams,
): Promise<{ newBalance: number }> {
  const amount = Math.floor(params.amount)
  if (amount <= 0) {
    throw new Error("creditTokens amount must be a positive integer")
  }

  if (params.client) {
    return creditWithClient(params.client, params.userId, amount, params.type, params.description)
  }

  const client = await db.connect()
  try {
    await client.query("begin")
    const result = await creditWithClient(
      client,
      params.userId,
      amount,
      params.type,
      params.description,
    )
    await client.query("commit")
    return result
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

async function creditWithClient(
  client: PoolClient,
  userId: string,
  amount: number,
  type: string,
  description: string,
): Promise<{ newBalance: number }> {
  const balRes = await client.query<{ balance: number }>(
    `select balance from user_balances where user_id = $1 for update`,
    [userId],
  )
  const current = Number(balRes.rows[0]?.balance ?? 0)
  const newBalance = current + amount

  if (balRes.rows[0]) {
    await client.query(
      `update user_balances set balance = $1, updated_at = now() where user_id = $2`,
      [newBalance, userId],
    )
  } else {
    await client.query(
      `insert into user_balances (id, user_id, balance, updated_at) values (gen_random_uuid(), $1, $2, now())`,
      [userId, newBalance],
    )
  }

  // amount is double precision; tokens is numeric — bind separately so Postgres
  // does not infer a single conflicting type for one parameter.
  await client.query(
    `
    insert into transactions (
      id, user_id, type, amount, description, status, created_at, tokens
    )
    values (
      gen_random_uuid(), $1, $2, $3::float8, $4, 'completed', now(), $5::numeric
    )
    `,
    [userId, type, amount, description, amount],
  )

  return { newBalance }
}
