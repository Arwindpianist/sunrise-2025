import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { getContactIdsForEventCategory } from "@/lib/event-contact-ids"
import { fetchEventsRowsForUser } from "@/lib/events-list-query"
import { resolveEffectiveBrandId } from "@/lib/request-brand"
import { ALL_CHANNELS, CHANNEL_LABELS, isSendChannel, requiredTierFor } from "@/lib/channel-rates"
import { buildBroadcastPayload, buildTelegramTemplate } from "@/lib/channel-templates"
import { getUserTier } from "@/lib/event-audience"
import { isChannelLive } from "@/lib/messaging-providers"
import { isTemplateKey, localParts, MAX_SHORT_MESSAGE, shortTemplate } from "@/lib/short-templates"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const userId = session.user.id

    const rows = await fetchEventsRowsForUser(userId)

    const payload = rows.map((row: Record<string, unknown>) => {
      const r = { ...row }
      delete r.contact_count
      const ec = row.contact_count as number
      const raw = row as {
        description?: string | null
        location?: string | null
        scheduled_send_time?: string | null
        telegram_template?: string | null
        discord_template?: string | null
        slack_template?: string | null
        email_subject?: string | null
        email_template?: string | null
        status?: string | null
      }
      return {
        ...r,
        description: raw.description ?? "",
        location: raw.location ?? "",
        scheduled_send_time: raw.scheduled_send_time ?? "",
        telegram_template: raw.telegram_template ?? null,
        discord_template: raw.discord_template ?? null,
        slack_template: raw.slack_template ?? null,
        email_subject: raw.email_subject ?? "",
        email_template: raw.email_template ?? "",
        status: (raw.status || "draft") as "draft" | "scheduled" | "sent" | "cancelled",
        contact_count: ec ?? 0,
      }
    })

    return NextResponse.json(payload)
  } catch (error) {
    console.error("GET /api/events:", error)
    return NextResponse.json({ error: "Failed to load events" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const {
      title,
      description,
      eventDate,
      location,
      categoryId,
      emailSubject,
      emailTemplate,
      sendOption,
      scheduledSendTime,
      sendEmail,
    } = body

    // Preview-only channels are never stored on the event.
    const channels = Array.isArray(body.channels)
      ? ALL_CHANNELS.filter((c) => body.channels.filter(isSendChannel).includes(c) && isChannelLive(c))
      : sendEmail !== false ? ["email" as const] : []
    const has = (c: (typeof ALL_CHANNELS)[number]) => channels.includes(c)
    const when = localParts(eventDate)
    if (Array.isArray(body.channels) && channels.length === 0) {
      return NextResponse.json({ error: "Choose at least one channel that can send messages." }, { status: 400 })
    }
    if (Array.isArray(body.channels) && !when) {
      return NextResponse.json({ error: "Choose a valid date and time." }, { status: 400 })
    }
    const needsEmail = has("email") || !Array.isArray(body.channels)

    if (!title || !eventDate || (needsEmail && (!emailSubject || !emailTemplate))) {
      return NextResponse.json(
        { error: needsEmail ? "Title, event date, email subject, and template are required." : "Title and event date are required." },
        { status: 400 },
      )
    }

    let categoryName = "general"
    if (categoryId && categoryId !== "all") {
      const categoryResult = await db.query<{ name: string }>(
        `select name from contact_categories where id = $1 and user_id = $2 limit 1`,
        [categoryId, session.user.id],
      )
      categoryName = categoryResult.rows[0]?.name || "general"
    }

    const brandId = await resolveEffectiveBrandId("sunrise")
    const templateKey = isTemplateKey(brandId, body.templateKey) ? body.templateKey : null
    let telegram: string | null = null
    let discord: string | null = null
    let slack: string | null = null
    const shortMessage = has("sms") || has("whatsapp")
      ? String(body.shortMessage || "").trim().slice(0, MAX_SHORT_MESSAGE) || shortTemplate(brandId, templateKey)
      : null

    if (channels.some((c) => c !== "email")) {
      const tier = await getUserTier(session.user.id)
      const owner = (await db.query(`select full_name, discord_webhook_url, slack_webhook_url from users where id = $1`, [session.user.id])).rows[0] ?? {}
      for (const c of channels) {
        const needed = requiredTierFor(c, tier)
        if (needed) return NextResponse.json({ error: `${CHANNEL_LABELS[c]} isn't included in your plan.` }, { status: 403 })
        if ((c === "discord" && !owner.discord_webhook_url) || (c === "slack" && !owner.slack_webhook_url)) {
          return NextResponse.json({ error: `Add a ${CHANNEL_LABELS[c]} webhook in Settings first.` }, { status: 400 })
        }
      }
      const content = { brand: brandId, templateKey, title: String(title), description: description ? String(description) : "", location: location ? String(location) : "", date: when!.local_date, time: when!.local_time, hostName: owner.full_name }
      // Basic includes the generic Telegram template only.
      if (has("telegram")) telegram = buildTelegramTemplate(tier === "basic" ? { ...content, templateKey: "generic" } : content)
      if (has("discord")) discord = JSON.stringify(buildBroadcastPayload("discord", content))
      if (has("slack")) slack = JSON.stringify(buildBroadcastPayload("slack", content))
    }

    const eventResult = await db.query(
      `
      insert into events (
        id, user_id, title, description, event_date, location, category,
        email_subject, email_template, send_email, status, scheduled_send_time, created_at,
        brand_id, template_key, metadata, send_telegram, send_discord, send_slack, send_whatsapp, send_sms,
        telegram_template, discord_template, slack_template, short_message_template
      )
      values (
        gen_random_uuid(), $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10, $11, now(),
        $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23
      )
      returning *
      `,
      [
        session.user.id,
        title,
        description || null,
        eventDate,
        location || null,
        categoryName,
        has("email") || needsEmail ? emailSubject : String(title),
        has("email") || needsEmail ? emailTemplate : "",
        has("email"),
        "draft",
        sendOption === "schedule" ? scheduledSendTime || null : null,
        brandId,
        templateKey,
        JSON.stringify(when ?? {}),
        has("telegram"),
        has("discord"),
        has("slack"),
        has("whatsapp"),
        has("sms"),
        telegram,
        discord,
        slack,
        shortMessage,
      ],
    )

    const event = eventResult.rows[0]

    const contactIds = await getContactIdsForEventCategory(session.user.id, categoryName)

    if (contactIds.length) {
      try {
        const placeholders = contactIds
          .map((_, i) => `(gen_random_uuid(), $1, $${i + 2}, 'pending', now())`)
          .join(", ")

        await db.query(
          `
          insert into event_contacts (id, event_id, contact_id, status, created_at)
          values ${placeholders}
          `,
          [event.id, ...contactIds],
        )
      } catch (insertErr: unknown) {
        const msg = insertErr instanceof Error ? insertErr.message : String(insertErr)
        const code = insertErr && typeof insertErr === "object" && "code" in insertErr ? (insertErr as { code: string }).code : ""
        if (code === "42P01" && msg.includes("event_contacts")) {
          console.warn(
            "[events POST] event_contacts table missing; event saved without audience links. Run db/migrations/001_event_contacts.sql on Neon.",
          )
        } else {
          throw insertErr
        }
      }
    }

    return NextResponse.json({
      event,
      contactCount: contactIds.length,
    })
  } catch (error) {
    console.error("Failed to create event:", error)
    return NextResponse.json({ error: "Failed to create event" }, { status: 500 })
  }
}

