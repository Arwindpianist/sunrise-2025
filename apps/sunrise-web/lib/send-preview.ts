import { db } from "@/lib/db"
import { getContactIdsForEventCategory } from "@/lib/event-contact-ids"

export type SendPreviewAudience = "rebuild" | "existing" | "sendAgain"

export type SendPreviewCounts = {
  sendEmail: boolean
  sendTelegram: boolean
  sendDiscord: boolean
  sendSlack: boolean
  emailRecipients: number
  telegramRecipients: number
}

type EventRow = {
  category: string | null
  send_email: boolean | null
  send_telegram: boolean | null
  send_discord: boolean | null
  send_slack: boolean | null
}

async function countContacts(contactIds: string[]): Promise<{
  emailRecipients: number
  telegramRecipients: number
}> {
  if (contactIds.length === 0) {
    return { emailRecipients: 0, telegramRecipients: 0 }
  }

  const result = await db.query<{ email_recipients: string; telegram_recipients: string }>(
    `
    select
      count(*)::text as email_recipients,
      count(*) filter (
        where telegram_chat_id is not null and btrim(telegram_chat_id) <> ''
      )::text as telegram_recipients
    from contacts
    where id::text = any($1::text[])
    `,
    [contactIds],
  )

  return {
    emailRecipients: Number.parseInt(result.rows[0]?.email_recipients ?? "0", 10),
    telegramRecipients: Number.parseInt(result.rows[0]?.telegram_recipients ?? "0", 10),
  }
}

async function legacyCategoryContactIds(
  userId: string,
  category: string | null,
): Promise<string[]> {
  if (!category || category === "general") {
    const all = await db.query<{ id: string }>(`select id from contacts where user_id = $1`, [userId])
    return all.rows.map((row) => row.id)
  }

  const legacy = await db.query<{ id: string }>(
    `select id from contacts where user_id = $1 and category is not null and category = $2`,
    [userId, category],
  )
  return legacy.rows.map((row) => row.id)
}

async function pendingEventContactCounts(eventId: string): Promise<{
  emailRecipients: number
  telegramRecipients: number
} | null> {
  const existing = await db.query<{ n: string }>(
    `select count(*)::text as n from event_contacts where event_id = $1`,
    [eventId],
  )
  if (Number.parseInt(existing.rows[0]?.n ?? "0", 10) === 0) {
    return null
  }

  const pending = await db.query<{ email_recipients: string; telegram_recipients: string }>(
    `
    select
      count(*)::text as email_recipients,
      count(*) filter (
        where c.telegram_chat_id is not null and btrim(c.telegram_chat_id) <> ''
      )::text as telegram_recipients
    from event_contacts ec
    join contacts c on c.id = ec.contact_id
    where ec.event_id = $1 and ec.status = 'pending'
    `,
    [eventId],
  )

  return {
    emailRecipients: Number.parseInt(pending.rows[0]?.email_recipients ?? "0", 10),
    telegramRecipients: Number.parseInt(pending.rows[0]?.telegram_recipients ?? "0", 10),
  }
}

/**
 * Counts the audience a create-and-send will queue, using the same category resolver as event create.
 */
export async function previewCategoryAudience(
  userId: string,
  categoryId: string | null | undefined,
): Promise<SendPreviewCounts> {
  let categoryName = "general"
  if (categoryId && categoryId !== "all") {
    const categoryResult = await db.query<{ name: string }>(
      `select name from contact_categories where id = $1 and user_id = $2 limit 1`,
      [categoryId, userId],
    )
    categoryName = categoryResult.rows[0]?.name || "general"
  }

  const counts = await countContacts(await getContactIdsForEventCategory(userId, categoryName))
  return {
    sendEmail: true,
    sendTelegram: false,
    sendDiscord: false,
    sendSlack: false,
    emailRecipients: counts.emailRecipients,
    telegramRecipients: counts.telegramRecipients,
  }
}

/**
 * Counts the audience a send path will actually queue, without writing rows.
 * `rebuild` matches prepare-dispatch. `existing` matches the event detail first send.
 * `sendAgain` matches the detail page send-again audience resolver.
 */
export async function previewEventSend(
  userId: string,
  eventId: string,
  audience: SendPreviewAudience,
): Promise<SendPreviewCounts | null> {
  const eventResult = await db.query<EventRow>(
    `
    select category, send_email, send_telegram, send_discord, send_slack
    from events
    where id = $1 and user_id = $2
    `,
    [eventId, userId],
  )
  const event = eventResult.rows[0]
  if (!event) return null

  let counts: { emailRecipients: number; telegramRecipients: number }

  if (audience === "existing") {
    const pending = await pendingEventContactCounts(eventId)
    counts = pending ?? (await countContacts(await legacyCategoryContactIds(userId, event.category)))
  } else {
    const contactIds = await getContactIdsForEventCategory(userId, event.category)
    counts = await countContacts(contactIds)
  }

  return {
    sendEmail: !!event.send_email,
    sendTelegram: !!event.send_telegram,
    sendDiscord: !!event.send_discord,
    sendSlack: !!event.send_slack,
    emailRecipients: counts.emailRecipients,
    telegramRecipients: counts.telegramRecipients,
  }
}
