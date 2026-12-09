import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireDashboardAdmin } from "@/lib/dashboard-admin"
import { SUBSCRIPTION_FEATURES, type SubscriptionTier } from "@repo/billing"

export const dynamic = "force-dynamic"

const EXCLUDED_USER_IDS = ["48227699-4260-448f-b418-e4b48afa9aca"]

function monthlyPriceForTier(tier: string): number {
  if (tier in SUBSCRIPTION_FEATURES) {
    return SUBSCRIPTION_FEATURES[tier as SubscriptionTier].monthlyPrice
  }
  return 0
}

function dayKeysLastN(n: number): string[] {
  const keys: string[] = []
  for (let i = n; i >= 0; i--) {
    const date = new Date()
    date.setDate(date.getDate() - i)
    keys.push(date.toISOString().slice(0, 10))
  }
  return keys
}

export async function GET() {
  const gate = await requireDashboardAdmin()
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status })
  }

  try {
    const excluded = EXCLUDED_USER_IDS[0]
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
    const since = thirtyDaysAgo.toISOString()

    const [
      totalUsersRes,
      activeUsersRes,
      emailCountRes,
      telegramCountRes,
      eventsRes,
      contactsRes,
      tokensRes,
      paidPlansRes,
      purchaseTxRes,
      userGrowthRes,
      revenueDaysRes,
      messageEmailDaysRes,
      messageTelegramDaysRes,
    ] = await Promise.all([
      db.query<{ count: string }>(
        `select count(*)::text as count from users
         where coalesce(deleted, false) = false and id <> $1::uuid`,
        [excluded],
      ),
      db.query<{ count: string }>(
        `select count(*)::text as count from users
         where coalesce(deleted, false) = false
           and id <> $1::uuid
           and created_at >= $2::timestamptz`,
        [excluded, since],
      ),
      db.query<{ count: string }>(`select count(*)::text as count from email_logs`),
      db.query<{ count: string }>(`select count(*)::text as count from telegram_logs`),
      db.query<{ count: string }>(
        `select count(*)::text as count from events where user_id <> $1::uuid`,
        [excluded],
      ),
      db.query<{ count: string }>(
        `select count(*)::text as count from contacts where user_id <> $1::uuid`,
        [excluded],
      ),
      db.query<{ total: string }>(
        `select coalesce(sum(coalesce(tokens, 0)), 0)::text as total
         from transactions
         where type = 'purchase' and user_id <> $1::uuid`,
        [excluded],
      ),
      db.query<{ subscription_plan: string; count: string }>(
        `select subscription_plan, count(*)::text as count
         from users
         where coalesce(deleted, false) = false
           and id <> $1::uuid
           and subscription_plan is not null
           and subscription_plan <> 'free'
           and subscription_plan <> 'admin'
         group by subscription_plan`,
        [excluded],
      ),
      db.query<{ amount: number }>(
        `select coalesce(amount, 0) as amount
         from transactions
         where type = 'purchase' and user_id <> $1::uuid`,
        [excluded],
      ),
      db.query<{ day: string; users: string }>(
        `select to_char(created_at at time zone 'UTC', 'YYYY-MM-DD') as day, count(*)::text as users
         from users
         where coalesce(deleted, false) = false
           and id <> $1::uuid
           and created_at >= $2::timestamptz
         group by 1
         order by 1`,
        [excluded, since],
      ),
      db.query<{ day: string; revenue: string }>(
        `select to_char(created_at at time zone 'UTC', 'YYYY-MM-DD') as day,
                coalesce(sum(amount), 0)::text as revenue
         from transactions
         where type = 'purchase'
           and user_id <> $1::uuid
           and created_at >= $2::timestamptz
         group by 1
         order by 1`,
        [excluded, since],
      ),
      db.query<{ day: string; count: string }>(
        `select to_char(sent_at at time zone 'UTC', 'YYYY-MM-DD') as day, count(*)::text as count
         from email_logs
         where sent_at >= $1::timestamptz
         group by 1
         order by 1`,
        [since],
      ),
      db.query<{ day: string; count: string }>(
        `select to_char(sent_at at time zone 'UTC', 'YYYY-MM-DD') as day, count(*)::text as count
         from telegram_logs
         where sent_at >= $1::timestamptz
         group by 1
         order by 1`,
        [since],
      ),
    ])

    const tokenRevenue = purchaseTxRes.rows.reduce((sum, tx) => sum + Number(tx.amount || 0), 0)

    let monthlyRecurringRevenue = 0
    let totalSubscriptions = 0
    const subscriptionData: Array<{ tier: string; count: number }> = []
    for (const row of paidPlansRes.rows) {
      const count = Number(row.count)
      totalSubscriptions += count
      monthlyRecurringRevenue += monthlyPriceForTier(row.subscription_plan) * count
      subscriptionData.push({
        tier: row.subscription_plan.charAt(0).toUpperCase() + row.subscription_plan.slice(1),
        count,
      })
    }
    if (subscriptionData.length === 0) {
      subscriptionData.push(
        { tier: "Free", count: 0 },
        { tier: "Basic", count: 0 },
        { tier: "Pro", count: 0 },
        { tier: "Enterprise", count: 0 },
      )
    }

    const subscriptionRevenue = monthlyRecurringRevenue
    const totalRevenue = tokenRevenue + subscriptionRevenue

    const days = dayKeysLastN(30)
    const userGrowthMap = new Map(userGrowthRes.rows.map((r) => [r.day, Number(r.users)]))
    const revenueMap = new Map(revenueDaysRes.rows.map((r) => [r.day, Number(r.revenue)]))
    const emailMap = new Map(messageEmailDaysRes.rows.map((r) => [r.day, Number(r.count)]))
    const telegramMap = new Map(messageTelegramDaysRes.rows.map((r) => [r.day, Number(r.count)]))

    return NextResponse.json({
      totalUsers: Number(totalUsersRes.rows[0]?.count || 0),
      activeUsers: Number(activeUsersRes.rows[0]?.count || 0),
      totalRevenue,
      monthlyRecurringRevenue,
      subscriptionRevenue,
      tokenRevenue,
      totalSubscriptions,
      totalMessages:
        Number(emailCountRes.rows[0]?.count || 0) + Number(telegramCountRes.rows[0]?.count || 0),
      totalEvents: Number(eventsRes.rows[0]?.count || 0),
      totalContacts: Number(contactsRes.rows[0]?.count || 0),
      totalTokensPurchased: Number(tokensRes.rows[0]?.total || 0),
      userGrowthData: days.map((date) => ({ date, users: userGrowthMap.get(date) || 0 })),
      revenueData: days.map((date) => ({ date, revenue: revenueMap.get(date) || 0 })),
      subscriptionData,
      messageData: days.map((date) => ({
        date,
        emails: emailMap.get(date) || 0,
        telegram: telegramMap.get(date) || 0,
      })),
    })
  } catch (error) {
    console.error("Error fetching admin stats:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
