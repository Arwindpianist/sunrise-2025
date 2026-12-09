import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireDashboardAdmin } from "@/lib/dashboard-admin"

export const dynamic = "force-dynamic"

type ActivityItem = {
  id: string
  type: "user_signup" | "subscription" | "message_sent" | "event_created"
  user_email: string
  description: string
  created_at: string
}

export async function GET() {
  const gate = await requireDashboardAdmin()
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status })
  }

  try {
    const activities: ActivityItem[] = []

    const usersRes = await db.query<{ id: string; email: string; created_at: string }>(
      `
      select id, email, created_at::text
      from users
      where coalesce(deleted, false) = false
      order by created_at desc nulls last
      limit 5
      `,
    )
    for (const user of usersRes.rows) {
      activities.push({
        id: `user_${user.id}`,
        type: "user_signup",
        user_email: user.email,
        description: "New user signed up",
        created_at: user.created_at,
      })
    }

    const subsRes = await db.query<{
      user_id: string
      tier: string
      created_at: string
      email: string | null
    }>(
      `
      select s.user_id, coalesce(s.tier, s.plan_id) as tier, s.created_at::text, u.email
      from user_subscriptions s
      left join users u on u.id = s.user_id
      order by s.created_at desc nulls last
      limit 5
      `,
    )
    for (const sub of subsRes.rows) {
      activities.push({
        id: `sub_${sub.user_id}_${sub.created_at}`,
        type: "subscription",
        user_email: sub.email || "Unknown",
        description: `Upgraded to ${sub.tier} plan`,
        created_at: sub.created_at,
      })
    }

    // email_logs / telegram_logs use sent_at and join users via events
    const emailRes = await db.query<{
      id: string
      sent_at: string
      email: string | null
    }>(
      `
      select el.id, el.sent_at::text, u.email
      from email_logs el
      join events e on e.id = el.event_id
      left join users u on u.id = e.user_id
      order by el.sent_at desc nulls last
      limit 5
      `,
    )
    for (const row of emailRes.rows) {
      activities.push({
        id: `email_${row.id}`,
        type: "message_sent",
        user_email: row.email || "Unknown",
        description: "Sent email message",
        created_at: row.sent_at,
      })
    }

    const telegramRes = await db.query<{
      id: string
      sent_at: string
      email: string | null
    }>(
      `
      select tl.id, tl.sent_at::text, u.email
      from telegram_logs tl
      join events e on e.id = tl.event_id
      left join users u on u.id = e.user_id
      order by tl.sent_at desc nulls last
      limit 5
      `,
    )
    for (const row of telegramRes.rows) {
      activities.push({
        id: `telegram_${row.id}`,
        type: "message_sent",
        user_email: row.email || "Unknown",
        description: "Sent Telegram message",
        created_at: row.sent_at,
      })
    }

    const eventsRes = await db.query<{
      id: string
      title: string
      created_at: string
      email: string | null
    }>(
      `
      select e.id, e.title, e.created_at::text, u.email
      from events e
      left join users u on u.id = e.user_id
      order by e.created_at desc nulls last
      limit 5
      `,
    )
    for (const event of eventsRes.rows) {
      activities.push({
        id: `event_${event.id}`,
        type: "event_created",
        user_email: event.email || "Unknown",
        description: `Created event: ${event.title}`,
        created_at: event.created_at,
      })
    }

    const sorted = activities
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 20)

    return NextResponse.json(sorted)
  } catch (error) {
    console.error("Error fetching activity:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
