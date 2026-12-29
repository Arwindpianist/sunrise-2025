import { db } from "@/lib/db"

export const REFERRAL_REWARD_TOKENS = 10

export async function createPendingReferral(referrerId: string, email: string) {
  const referredEmail = email.trim().toLowerCase()
  if (!referrerId || !referredEmail) {
    throw new Error("Missing required fields")
  }

  const referrer = await db.query<{ id: string; email: string }>(
    `select id, email from users where id = $1::uuid limit 1`,
    [referrerId],
  )
  if (!referrer.rowCount) {
    throw new Error("Invalid referrer")
  }
  if (referrer.rows[0].email.toLowerCase() === referredEmail) {
    throw new Error("You cannot refer yourself")
  }

  const inserted = await db.query(
    `insert into referrals (referrer_id, referred_email, status, tokens_awarded)
     values ($1::uuid, $2, 'pending', 0)
     on conflict do nothing
     returning *`,
    [referrerId, referredEmail],
  )

  return inserted.rows[0] ?? null
}

export async function completePendingReferralForEmail(email: string) {
  const referredEmail = email.trim().toLowerCase()
  if (!referredEmail) return { completed: false }

  const client = await db.connect()
  try {
    await client.query("BEGIN")
    const pending = await client.query<{
      id: string
      referrer_id: string
      referred_email: string
    }>(
      `select id, referrer_id, referred_email
       from referrals
       where lower(referred_email) = $1 and status = 'pending'
       for update`,
      [referredEmail],
    )
    const referral = pending.rows[0]
    if (!referral) {
      await client.query("COMMIT")
      return { completed: false }
    }

    const updated = await client.query(
      `update referrals
         set status = 'completed',
             tokens_awarded = $2,
             completed_at = now(),
             updated_at = now()
       where id = $1::uuid and status = 'pending'
       returning id`,
      [referral.id, REFERRAL_REWARD_TOKENS],
    )
    if (!updated.rowCount) {
      await client.query("COMMIT")
      return { completed: false }
    }

    await client.query(
      `insert into user_balances (id, user_id, balance, created_at, updated_at)
       values (gen_random_uuid(), $1::uuid, $2, now(), now())
       on conflict (user_id) do update
         set balance = user_balances.balance + excluded.balance,
             updated_at = now()`,
      [referral.referrer_id, REFERRAL_REWARD_TOKENS],
    )
    await client.query(
      `update users
         set token_balance = coalesce(token_balance, 0) + $2,
             updated_at = now()
       where id = $1::uuid`,
      [referral.referrer_id, REFERRAL_REWARD_TOKENS],
    )
    await client.query(
      `insert into transactions (user_id, type, amount, tokens, description, status)
       values ($1::uuid, 'referral_reward', $2, $2, $3, 'completed')`,
      [referral.referrer_id, REFERRAL_REWARD_TOKENS, `Referral reward for ${referral.referred_email}`],
    )
    await client.query("COMMIT")
    return { completed: true, referrerId: referral.referrer_id }
  } catch (error) {
    await client.query("ROLLBACK")
    throw error
  } finally {
    client.release()
  }
}

export async function referredUserExists(email: string) {
  const result = await db.query(
    `select id from users where lower(email) = lower($1) limit 1`,
    [email],
  )
  return Boolean(result.rowCount)
}
