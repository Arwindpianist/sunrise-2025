import { NextResponse } from "next/server"
import webpush from "web-push"
import { requireDashboardAdmin } from "@/lib/dashboard-admin"
import { db } from "@/lib/db"
import { resolveEffectiveBrandId } from "@/lib/request-brand"
import { getEmailBrand, sendAdminTestNotificationEmail } from "@/lib/zoho-email"

export const dynamic = "force-dynamic"

const CHANNELS = ["email", "push", "in_app", "discord", "slack"] as const
type Channel = (typeof CHANNELS)[number]

type UserTarget = {
  id: string
  email: string | null
  full_name: string | null
  discord_webhook_url: string | null
  slack_webhook_url: string | null
}

type PushRow = {
  id: string
  user_id: string
  endpoint: string
  p256dh_key: string
  auth_key: string
}

type ChannelResult = {
  channel: Channel
  ok: boolean
  detail: string
}

type UserResult = {
  userId: string
  email: string | null
  channels: ChannelResult[]
}

function isChannel(value: unknown): value is Channel {
  return typeof value === "string" && (CHANNELS as readonly string[]).includes(value)
}

function configureWebPush() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY
  if (!publicKey || !privateKey) {
    return false
  }
  webpush.setVapidDetails("mailto:admin@sunrise-2025.com", publicKey, privateKey)
  return true
}

export async function POST(request: Request) {
  const gate = await requireDashboardAdmin()
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status })
  }

  try {
    const body = await request.json()
    const userIds = Array.isArray(body.userIds)
      ? body.userIds.filter((id: unknown): id is string => typeof id === "string" && id.length > 0)
      : []
    const channels = Array.isArray(body.channels)
      ? Array.from(new Set(body.channels.filter(isChannel)))
      : []
    const title = typeof body.title === "string" ? body.title.trim() : ""
    const message = typeof body.message === "string" ? body.message.trim() : ""

    if (userIds.length === 0) {
      return NextResponse.json({ error: "Select at least one user" }, { status: 400 })
    }
    if (channels.length === 0) {
      return NextResponse.json({ error: "Select at least one channel" }, { status: 400 })
    }
    if (!title || !message) {
      return NextResponse.json({ error: "Title and message are required" }, { status: 400 })
    }
    if (userIds.length > 50) {
      return NextResponse.json({ error: "Limit is 50 users per test send" }, { status: 400 })
    }

    const brand = await resolveEffectiveBrandId("sunrise")
    const brandMeta = getEmailBrand(brand)
    const site = brand === "sunset" ? brandMeta.site : process.env.NEXT_PUBLIC_SITE_URL || brandMeta.site

    const { rows: users } = await db.query<UserTarget>(
      `select id, email, full_name, discord_webhook_url, slack_webhook_url
         from users
        where id = any($1::uuid[])`,
      [userIds],
    )

    if (users.length === 0) {
      return NextResponse.json({ error: "No matching users found" }, { status: 404 })
    }

    const pushReady = channels.includes("push") ? configureWebPush() : false
    let pushByUser = new Map<string, PushRow[]>()
    if (channels.includes("push") && pushReady) {
      const { rows: pushRows } = await db.query<PushRow>(
        `select id, user_id, endpoint, p256dh_key, auth_key
           from push_subscriptions
          where user_id = any($1::uuid[])
            and is_active = true`,
        [users.map((u) => u.id)],
      )
      pushByUser = pushRows.reduce((map, row) => {
        const list = map.get(row.user_id) || []
        list.push(row)
        map.set(row.user_id, list)
        return map
      }, new Map<string, PushRow[]>())
    }

    const results: UserResult[] = []

    for (const user of users) {
      const channelResults: ChannelResult[] = []
      const displayName = user.full_name || user.email || "there"

      if (channels.includes("email")) {
        if (!user.email) {
          channelResults.push({ channel: "email", ok: false, detail: "No email on account" })
        } else {
          const ok = await sendAdminTestNotificationEmail(
            user.email,
            displayName,
            title,
            message,
            brand,
          )
          channelResults.push({
            channel: "email",
            ok,
            detail: ok ? `Sent to ${user.email}` : "SMTP send failed",
          })
        }
      }

      if (channels.includes("in_app")) {
        try {
          await db.query(
            `insert into notifications (user_id, type, title, message, data, is_read, priority)
             values ($1::uuid, 'admin_test', $2, $3, $4::jsonb, false, 'normal')`,
            [
              user.id,
              title,
              message,
              JSON.stringify({ source: "admin_test", brand, sent_by: gate.session.user?.id }),
            ],
          )
          channelResults.push({ channel: "in_app", ok: true, detail: "In-app notification created" })
        } catch (error: any) {
          channelResults.push({
            channel: "in_app",
            ok: false,
            detail: error?.message || "Failed to create in-app notification",
          })
        }
      }

      if (channels.includes("push")) {
        if (!pushReady) {
          channelResults.push({
            channel: "push",
            ok: false,
            detail: "VAPID keys are not configured",
          })
        } else {
          const subs = pushByUser.get(user.id) || []
          if (subs.length === 0) {
            channelResults.push({
              channel: "push",
              ok: false,
              detail: "No active push subscription",
            })
          } else {
            let sent = 0
            let failed = 0
            for (const sub of subs) {
              try {
                await webpush.sendNotification(
                  {
                    endpoint: sub.endpoint,
                    keys: { p256dh: sub.p256dh_key, auth: sub.auth_key },
                  },
                  JSON.stringify({
                    title: `[${brandMeta.name} test] ${title}`,
                    message,
                    type: "admin_test",
                    priority: "normal",
                    tag: `admin-test-${Date.now()}`,
                    url: "/dashboard/notifications",
                    data: {
                      type: "admin_test",
                      url: "/dashboard/notifications",
                      brand,
                      site,
                    },
                    timestamp: Date.now(),
                  }),
                )
                sent += 1
              } catch (error: any) {
                failed += 1
                if (error?.statusCode === 410) {
                  await db.query(
                    `update push_subscriptions set is_active = false, updated_at = now() where id = $1::uuid`,
                    [sub.id],
                  )
                }
              }
            }
            channelResults.push({
              channel: "push",
              ok: sent > 0,
              detail: `Push sent to ${sent}/${subs.length} subscription(s)${failed ? `, ${failed} failed` : ""}`,
            })
          }
        }
      }

      if (channels.includes("discord")) {
        if (!user.discord_webhook_url) {
          channelResults.push({
            channel: "discord",
            ok: false,
            detail: "No Discord webhook configured",
          })
        } else {
          try {
            const res = await fetch(user.discord_webhook_url, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                content: null,
                embeds: [
                  {
                    title: `[${brandMeta.name} test] ${title}`,
                    description: message,
                    color: brand === "sunset" ? 0x6272a4 : 0xf97316,
                    footer: { text: `${brandMeta.name} admin test notification` },
                    timestamp: new Date().toISOString(),
                  },
                ],
              }),
            })
            channelResults.push({
              channel: "discord",
              ok: res.ok,
              detail: res.ok ? "Discord webhook delivered" : `Discord HTTP ${res.status}`,
            })
          } catch (error: any) {
            channelResults.push({
              channel: "discord",
              ok: false,
              detail: error?.message || "Discord webhook failed",
            })
          }
        }
      }

      if (channels.includes("slack")) {
        if (!user.slack_webhook_url) {
          channelResults.push({
            channel: "slack",
            ok: false,
            detail: "No Slack webhook configured",
          })
        } else {
          try {
            const res = await fetch(user.slack_webhook_url, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                text: `*[${brandMeta.name} test]* ${title}\n${message}`,
              }),
            })
            channelResults.push({
              channel: "slack",
              ok: res.ok,
              detail: res.ok ? "Slack webhook delivered" : `Slack HTTP ${res.status}`,
            })
          } catch (error: any) {
            channelResults.push({
              channel: "slack",
              ok: false,
              detail: error?.message || "Slack webhook failed",
            })
          }
        }
      }

      results.push({
        userId: user.id,
        email: user.email,
        channels: channelResults,
      })
    }

    const totals = {
      users: results.length,
      channelAttempts: results.reduce((n, r) => n + r.channels.length, 0),
      successes: results.reduce((n, r) => n + r.channels.filter((c) => c.ok).length, 0),
      failures: results.reduce((n, r) => n + r.channels.filter((c) => !c.ok).length, 0),
    }

    return NextResponse.json({
      ok: totals.successes > 0,
      brand,
      totals,
      results,
    })
  } catch (error) {
    console.error("POST /api/admin/test-notifications:", error)
    return NextResponse.json({ error: "Failed to send test notifications" }, { status: 500 })
  }
}
