import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { ALL_CHANNELS, type SendChannel } from "@/lib/channel-rates"

export const dynamic = "force-dynamic"

type BrandKey = "sunrise" | "sunset"
type ChannelKey = SendChannel

const RANGES = new Set([7, 30, 90])

function emptyBrandChannel(): Record<BrandKey, Record<ChannelKey, number>> {
  return {
    sunrise: { email: 0, telegram: 0, discord: 0, slack: 0, whatsapp: 0, sms: 0 },
    sunset: { email: 0, telegram: 0, discord: 0, slack: 0, whatsapp: 0, sms: 0 },
  }
}

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const userId = session.user.id
    const url = new URL(request.url)
    const rangeParam = Number.parseInt(url.searchParams.get("range") || "30", 10)
    const rangeDays = RANGES.has(rangeParam) ? rangeParam : 30
    const since = new Date(Date.now() - rangeDays * 24 * 60 * 60 * 1000)

    const [eventsRes, tokensRes, emailRes, telegramRes, discordRes, slackRes, recentRes] =
      await Promise.all([
        db.query<{ brand_id: string; n: string }>(
          `
          select coalesce(brand_id, 'sunrise') as brand_id, count(*)::text as n
          from events
          where user_id = $1 and created_at >= $2
          group by coalesce(brand_id, 'sunrise')
          `,
          [userId, since.toISOString()],
        ),
        db.query<{ brand_id: string | null; channel: string | null; tokens: string }>(
          `
          select brand_id, channel, coalesce(sum(abs(coalesce(tokens, amount))), 0)::text as tokens
          from transactions
          where user_id = $1
            and type = 'usage'
            and created_at >= $2
          group by brand_id, channel
          `,
          [userId, since.toISOString()],
        ),
        db.query<{ brand_id: string; n: string }>(
          `
          select coalesce(e.brand_id, 'sunrise') as brand_id, count(*)::text as n
          from email_logs l
          join events e on e.id = l.event_id
          where e.user_id = $1
            and l.status = 'sent'
            and l.sent_at >= $2
          group by coalesce(e.brand_id, 'sunrise')
          `,
          [userId, since.toISOString()],
        ),
        db.query<{ brand_id: string; n: string }>(
          `
          select coalesce(e.brand_id, 'sunrise') as brand_id, count(*)::text as n
          from telegram_logs l
          join events e on e.id = l.event_id
          where e.user_id = $1
            and l.status = 'sent'
            and l.sent_at >= $2
          group by coalesce(e.brand_id, 'sunrise')
          `,
          [userId, since.toISOString()],
        ),
        db.query<{ brand_id: string; n: string }>(
          `
          select coalesce(e.brand_id, 'sunrise') as brand_id, count(*)::text as n
          from discord_logs l
          left join events e on e.id = l.event_id
          where l.user_id = $1
            and l.status = 'sent'
            and l.created_at >= $2
          group by coalesce(e.brand_id, 'sunrise')
          `,
          [userId, since.toISOString()],
        ),
        db.query<{ brand_id: string; n: string }>(
          `
          select coalesce(e.brand_id, 'sunrise') as brand_id, count(*)::text as n
          from slack_logs l
          left join events e on e.id = l.event_id
          where l.user_id = $1
            and l.status = 'sent'
            and l.created_at >= $2
          group by coalesce(e.brand_id, 'sunrise')
          `,
          [userId, since.toISOString()],
        ),
        db.query<{
          id: string
          created_at: string
          brand_id: string | null
          channel: string | null
          tokens: string | null
          amount: number
          description: string
          event_title: string | null
        }>(
          `
          select t.id, t.created_at, t.brand_id, t.channel, t.tokens::text, t.amount,
                 t.description, e.title as event_title
          from transactions t
          left join events e on e.id = t.event_id
          where t.user_id = $1
            and t.type = 'usage'
            and t.created_at >= $2
          order by t.created_at desc
          limit 20
          `,
          [userId, since.toISOString()],
        ),
      ])

    const eventsByBrand: Record<BrandKey, number> = { sunrise: 0, sunset: 0 }
    for (const row of eventsRes.rows) {
      const key = row.brand_id === "sunset" ? "sunset" : "sunrise"
      eventsByBrand[key] = Number.parseInt(row.n, 10) || 0
    }

    const tokensByBrandChannel = emptyBrandChannel()
    let tokensBurned = 0
    for (const row of tokensRes.rows) {
      const brand: BrandKey = row.brand_id === "sunset" ? "sunset" : "sunrise"
      const channel = (row.channel || "email") as ChannelKey
      const value = Number.parseFloat(row.tokens) || 0
      tokensBurned += value
      if (channel in tokensByBrandChannel[brand]) {
        tokensByBrandChannel[brand][channel] += value
      }
    }

    const messagesByBrandChannel = emptyBrandChannel()
    const addMessages = (
      rows: { brand_id: string; n: string }[],
      channel: ChannelKey,
    ) => {
      for (const row of rows) {
        const brand: BrandKey = row.brand_id === "sunset" ? "sunset" : "sunrise"
        messagesByBrandChannel[brand][channel] += Number.parseInt(row.n, 10) || 0
      }
    }
    addMessages(emailRes.rows, "email")
    addMessages(telegramRes.rows, "telegram")
    addMessages(discordRes.rows, "discord")
    addMessages(slackRes.rows, "slack")
    for (const channel of ["whatsapp", "sms"] as const) {
      const res = await db.query<{ brand_id: string; n: string }>(
        `select coalesce(e.brand_id, 'sunrise') as brand_id, count(*)::text as n
         from ${channel}_logs l join events e on e.id = l.event_id
         where e.user_id = $1 and l.status = 'sent' and l.sent_at >= $2
         group by coalesce(e.brand_id, 'sunrise')`,
        [userId, since.toISOString()],
      ).catch(() => ({ rows: [] }))
      addMessages(res.rows, channel)
    }

    let messagesSent = 0
    for (const brand of ["sunrise", "sunset"] as BrandKey[]) {
      for (const channel of ALL_CHANNELS) {
        messagesSent += messagesByBrandChannel[brand][channel]
      }
    }

    const tokensByBrand: Record<BrandKey, number> = {
      sunrise:
        ALL_CHANNELS.reduce((sum, c) => sum + tokensByBrandChannel.sunrise[c], 0),
      sunset:
        ALL_CHANNELS.reduce((sum, c) => sum + tokensByBrandChannel.sunset[c], 0),
    }

    const messagesByBrand: Record<BrandKey, number> = {
      sunrise:
        ALL_CHANNELS.reduce((sum, c) => sum + messagesByBrandChannel.sunrise[c], 0),
      sunset:
        ALL_CHANNELS.reduce((sum, c) => sum + messagesByBrandChannel.sunset[c], 0),
    }

    const dailyRows = await Promise.all([
      db.query<{ day: string; n: string }>(
        `select to_char(date_trunc('day', l.sent_at), 'YYYY-MM-DD') as day, count(*)::text as n
         from email_logs l join events e on e.id = l.event_id
         where e.user_id = $1 and l.status = 'sent' and l.sent_at >= $2
         group by 1`,
        [userId, since.toISOString()],
      ),
      db.query<{ day: string; n: string }>(
        `select to_char(date_trunc('day', l.sent_at), 'YYYY-MM-DD') as day, count(*)::text as n
         from telegram_logs l join events e on e.id = l.event_id
         where e.user_id = $1 and l.status = 'sent' and l.sent_at >= $2
         group by 1`,
        [userId, since.toISOString()],
      ),
      db.query<{ day: string; n: string }>(
        `select to_char(date_trunc('day', l.created_at), 'YYYY-MM-DD') as day, count(*)::text as n
         from discord_logs l
         where l.user_id = $1 and l.status = 'sent' and l.created_at >= $2
         group by 1`,
        [userId, since.toISOString()],
      ),
      db.query<{ day: string; n: string }>(
        `select to_char(date_trunc('day', l.created_at), 'YYYY-MM-DD') as day, count(*)::text as n
         from slack_logs l
         where l.user_id = $1 and l.status = 'sent' and l.created_at >= $2
         group by 1`,
        [userId, since.toISOString()],
      ),
      db.query<{ day: string; n: string }>(
        `select to_char(date_trunc('day', l.sent_at), 'YYYY-MM-DD') as day, count(*)::text as n
         from whatsapp_logs l join events e on e.id = l.event_id
         where e.user_id = $1 and l.status = 'sent' and l.sent_at >= $2
         group by 1`,
        [userId, since.toISOString()],
      ).catch(() => ({ rows: [] as { day: string; n: string }[] })),
      db.query<{ day: string; n: string }>(
        `select to_char(date_trunc('day', l.sent_at), 'YYYY-MM-DD') as day, count(*)::text as n
         from sms_logs l join events e on e.id = l.event_id
         where e.user_id = $1 and l.status = 'sent' and l.sent_at >= $2
         group by 1`,
        [userId, since.toISOString()],
      ).catch(() => ({ rows: [] as { day: string; n: string }[] })),
    ])

    const dailyMap = new Map<string, number>()
    for (const result of dailyRows) {
      for (const row of result.rows) {
        dailyMap.set(row.day, (dailyMap.get(row.day) ?? 0) + (Number.parseInt(row.n, 10) || 0))
      }
    }
    const messagesOverTime: Array<{ date: string; messages: number }> = []
    for (let i = rangeDays - 1; i >= 0; i -= 1) {
      const day = new Date()
      day.setHours(0, 0, 0, 0)
      day.setDate(day.getDate() - i)
      const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`
      messagesOverTime.push({ date: key, messages: dailyMap.get(key) ?? 0 })
    }

    return NextResponse.json({
      rangeDays,
      since: since.toISOString(),
      totals: {
        tokensBurned,
        messagesSent,
        eventsCreated: eventsByBrand.sunrise + eventsByBrand.sunset,
      },
      byBrand: {
        events: eventsByBrand,
        tokens: tokensByBrand,
        messages: messagesByBrand,
      },
      byBrandChannel: {
        tokens: tokensByBrandChannel,
        messages: messagesByBrandChannel,
      },
      messagesOverTime,
      recentActivity: recentRes.rows.map((row) => ({
        id: row.id,
        at: row.created_at,
        brand: row.brand_id === "sunset" ? "sunset" : row.brand_id === "sunrise" ? "sunrise" : null,
        channel: row.channel,
        tokens: Math.abs(Number(row.tokens ?? row.amount) || 0),
        description: row.description,
        eventTitle: row.event_title,
      })),
      attributionNote:
        "Brand and channel mix includes activity after brand attribution launched. Older sends may appear under Sunrise or as unattributed until new messages are sent.",
    })
  } catch (error) {
    console.error("GET /api/dashboard/statistics:", error)
    return NextResponse.json({ error: "Failed to load statistics" }, { status: 500 })
  }
}
