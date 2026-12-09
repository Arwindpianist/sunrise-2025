import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireDashboardAdmin } from "@/lib/dashboard-admin"
import { SUBSCRIPTION_FEATURES, type SubscriptionTiers } from "@repo/billing"

export const dynamic = "force-dynamic"

const EXCLUDED_USER_IDS = ["48227699-4260-448f-b418-e4b48afa9aca"]

function monthlyPriceForTier(tier: string): number {
  if (tier in SUBSCRIPTION_FEATURES) {
    return SUBSCRIPTION_FEATURES[tier as SubscriptionTiers].monthlyPrice
  }
  return 0
}

export async function GET() {
  const gate = await requireDashboardAdmin()
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status })
  }

  try {
    const excluded = EXCLUDED_USER_IDS[0]

    const { rows: subscriptions } = await db.query<{
      id: string
      user_id: string
      tier: string | null
      status: string
      created_at: string
      current_period_start: string | null
      current_period_end: string | null
      total_tokens_purchased: number | null
      email: string | null
      full_name: string | null
    }>(
      `
      select
        s.id,
        s.user_id,
        coalesce(s.tier, s.plan_id) as tier,
        s.status,
        s.created_at::text,
        s.current_period_start::text,
        s.current_period_end::text,
        s.total_tokens_purchased,
        u.email,
        u.full_name
      from user_subscriptions s
      left join users u on u.id = s.user_id
      where s.status = 'active'
        and s.user_id <> $1::uuid
      order by s.created_at desc nulls last
      `,
      [excluded],
    )

    const tierBreakdown: Record<
      string,
      {
        count: number
        revenue: number
        users: Array<{
          id: string
          email: string
          fullName: string | null
          subscriptionCreated: string
          tokensPurchased: number
        }>
        totalTokensPurchased: number
      }
    > = {}

    for (const sub of subscriptions) {
      const tier = sub.tier || "unknown"
      if (!tierBreakdown[tier]) {
        tierBreakdown[tier] = {
          count: 0,
          revenue: 0,
          users: [],
          totalTokensPurchased: 0,
        }
      }
      tierBreakdown[tier].count++
      tierBreakdown[tier].revenue += monthlyPriceForTier(tier)
      tierBreakdown[tier].totalTokensPurchased += Number(sub.total_tokens_purchased || 0)
      if (sub.email) {
        tierBreakdown[tier].users.push({
          id: sub.user_id,
          email: sub.email,
          fullName: sub.full_name,
          subscriptionCreated: sub.created_at,
          tokensPurchased: Number(sub.total_tokens_purchased || 0),
        })
      }
    }

    const totalSubscriptions = subscriptions.length
    const totalRevenue = Object.values(tierBreakdown).reduce((sum, tier) => sum + tier.revenue, 0)
    const totalTokensPurchased = Object.values(tierBreakdown).reduce(
      (sum, tier) => sum + tier.totalTokensPurchased,
      0,
    )

    const ninetyDaysAgo = new Date()
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90)
    const { rows: growthRows } = await db.query<{ day: string; tier: string; count: string }>(
      `
      select to_char(created_at at time zone 'UTC', 'YYYY-MM-DD') as day,
             coalesce(tier, plan_id) as tier,
             count(*)::text as count
      from user_subscriptions
      where status = 'active'
        and user_id <> $1::uuid
        and created_at >= $2::timestamptz
      group by 1, 2
      order by 1
      `,
      [excluded, ninetyDaysAgo.toISOString()],
    )

    const growthByDate: Record<string, Record<string, number>> = {}
    for (const row of growthRows) {
      if (!growthByDate[row.day]) growthByDate[row.day] = {}
      growthByDate[row.day][row.tier] = Number(row.count)
    }

    return NextResponse.json({
      tierBreakdown,
      summary: {
        totalSubscriptions,
        totalRevenue,
        totalTokensPurchased,
        averageRevenuePerUser: totalSubscriptions > 0 ? totalRevenue / totalSubscriptions : 0,
        averageTokensPerUser:
          totalSubscriptions > 0 ? totalTokensPurchased / totalSubscriptions : 0,
      },
      subscriptionGrowth: Object.entries(growthByDate).map(([date, tiers]) => ({
        date,
        ...tiers,
      })),
      stripeData: null,
      lastUpdated: new Date().toISOString(),
    })
  } catch (error) {
    console.error("Error fetching subscription analytics:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
