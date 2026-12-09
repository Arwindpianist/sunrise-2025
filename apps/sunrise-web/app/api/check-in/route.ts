import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { creditTokens } from "@/lib/credit-tokens"
import {
  CHECK_IN_REWARDS,
  mytDateString,
  nextStreakDay,
  rewardForStreakDay,
  type CheckInRow,
} from "@/lib/check-in"

export const dynamic = "force-dynamic"

async function getSubscriptionTier(userId: string): Promise<string> {
  const { rows } = await db.query<{ tier: string | null }>(
    `
    select tier
    from user_subscriptions
    where user_id = $1::uuid
    order by created_at desc nulls last
    limit 1
    `,
    [userId],
  )
  return (rows[0]?.tier || "free").toLowerCase()
}

function isPaidTier(tier: string): boolean {
  return tier !== "free"
}

async function buildStatusPayload(userId: string) {
  const today = mytDateString()
  const tier = await getSubscriptionTier(userId)
  const eligible = isPaidTier(tier)

  const latestRes = await db.query<CheckInRow>(
    `
    select id, user_id, check_in_date::text, streak_day, tokens_awarded, created_at::text
    from daily_check_ins
    where user_id = $1
    order by check_in_date desc
    limit 1
    `,
    [userId],
  )
  const latest = latestRes.rows[0] ?? null
  const { streakDay, alreadyCheckedIn } = nextStreakDay(latest, today)

  const nextClaimDay = alreadyCheckedIn ? (streakDay % 7) + 1 : streakDay
  const nextReward = rewardForStreakDay(nextClaimDay)

  const totalsRes = await db.query<{ total: string }>(
    `select coalesce(sum(tokens_awarded), 0)::text as total from daily_check_ins where user_id = $1`,
    [userId],
  )
  const tokensEarnedTotal = Number(totalsRes.rows[0]?.total ?? 0)

  const recentRes = await db.query<
    Pick<CheckInRow, "check_in_date" | "streak_day" | "tokens_awarded">
  >(
    `
    select check_in_date::text, streak_day, tokens_awarded
    from daily_check_ins
    where user_id = $1
    order by check_in_date desc
    limit 7
    `,
    [userId],
  )

  return {
    today,
    eligible,
    tier,
    locked: !eligible,
    checkedInToday: alreadyCheckedIn,
    /** Streak day completed today; 0 if not checked in today. */
    currentStreakDay: alreadyCheckedIn ? streakDay : 0,
    nextStreakDay: nextClaimDay,
    nextReward,
    rewardSchedule: [...CHECK_IN_REWARDS],
    tokensEarnedTotal,
    latest: latest
      ? {
          checkInDate: String(latest.check_in_date).slice(0, 10),
          streakDay: latest.streak_day,
          tokensAwarded: latest.tokens_awarded,
        }
      : null,
    recent: recentRes.rows.map((r) => ({
      checkInDate: String(r.check_in_date).slice(0, 10),
      streakDay: r.streak_day,
      tokensAwarded: r.tokens_awarded,
    })),
  }
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const status = await buildStatusPayload(session.user.id)
    return NextResponse.json(status)
  } catch (error) {
    console.error("GET /api/check-in:", error)
    return NextResponse.json({ error: "Failed to load check-in status" }, { status: 500 })
  }
}

export async function POST() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const userId = session.user.id
  const tier = await getSubscriptionTier(userId)
  if (!isPaidTier(tier)) {
    const status = await buildStatusPayload(userId)
    return NextResponse.json(
      {
        error: "Daily check-in is available on paid plans",
        ...status,
      },
      { status: 403 },
    )
  }

  const today = mytDateString()
  const client = await db.connect()

  try {
    await client.query("begin")

    const latestRes = await client.query<CheckInRow>(
      `
      select id, user_id, check_in_date::text, streak_day, tokens_awarded, created_at::text
      from daily_check_ins
      where user_id = $1
      order by check_in_date desc
      limit 1
      for update
      `,
      [userId],
    )
    const latest = latestRes.rows[0] ?? null
    const { streakDay, alreadyCheckedIn } = nextStreakDay(latest, today)

    if (alreadyCheckedIn) {
      await client.query("rollback")
      const status = await buildStatusPayload(userId)
      return NextResponse.json(
        { error: "Already checked in today", ...status },
        { status: 409 },
      )
    }

    const tokensAwarded = rewardForStreakDay(streakDay)

    try {
      await client.query(
        `
        insert into daily_check_ins (user_id, check_in_date, streak_day, tokens_awarded)
        values ($1, $2::date, $3, $4)
        `,
        [userId, today, streakDay, tokensAwarded],
      )
    } catch (insertError: unknown) {
      const code =
        insertError && typeof insertError === "object" && "code" in insertError
          ? String((insertError as { code: string }).code)
          : ""
      if (code === "23505") {
        await client.query("rollback")
        const status = await buildStatusPayload(userId)
        return NextResponse.json(
          { error: "Already checked in today", ...status },
          { status: 409 },
        )
      }
      throw insertError
    }

    const { newBalance } = await creditTokens({
      userId,
      amount: tokensAwarded,
      type: "check_in_reward",
      description: `Daily check-in day ${streakDay} (+${tokensAwarded} tokens)`,
      client,
    })

    await client.query("commit")

    const status = await buildStatusPayload(userId)
    return NextResponse.json({
      ok: true,
      tokensAwarded,
      streakDay,
      newBalance,
      ...status,
    })
  } catch (error) {
    try {
      await client.query("rollback")
    } catch {
      // ignore
    }
    console.error("POST /api/check-in:", error)
    return NextResponse.json({ error: "Failed to check in" }, { status: 500 })
  } finally {
    client.release()
  }
}
