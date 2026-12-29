import type { BrandId } from "@repo/shared-types"
import { db } from "@/lib/db"
import { computeBreakdown, destinationFor, unitsFor } from "@/lib/channel-cost"
import { ALL_CHANNELS, CHANNEL_LABELS, channelRate, isBroadcastChannel, requiredTierFor, type RateTier, type SendChannel } from "@/lib/channel-rates"
import { buildBroadcastPayload, buildTelegramTemplate, fillTelegramTemplate, type ChannelEvent } from "@/lib/channel-templates"
import { acquireDispatchLock, claimDelivery, deliveredIn, finishDelivery, releaseDispatchLock, startNextRound } from "@/lib/dispatch-store"
import { getUserTier, isUuid, loadAudienceContacts, type AudienceContact } from "@/lib/event-audience"
import { getMessagingProvider, isChannelLive } from "@/lib/messaging-providers"
import { isDevOutbox, telegramApi, writeDevOutbox } from "@/lib/outbound"
import { recordUsage } from "@/lib/record-usage"
import { resolveEffectiveBrandId } from "@/lib/request-brand"
import { fillShortTemplate, shortTemplate, shortVars } from "@/lib/short-templates"
import { DEFAULT_FROM_EMAIL, escapeEmailHtml, getEmailBrand, sendEmail, wrapInvitationEmailHtml } from "@/lib/zoho-email"

type EventRow = {
  id: string
  user_id: string
  title: string
  description: string | null
  location: string | null
  category: string | null
  status: string | null
  event_date: Date
  metadata: { local_date?: string; local_time?: string } | null
  brand_id: string | null
  template_key: string | null
  email_subject: string
  email_template: string
  telegram_template: string | null
  discord_template: string | null
  slack_template: string | null
  short_message_template: string | null
  dispatch_round: number
} & Record<`send_${SendChannel}`, boolean | null>

type Owner = { full_name: string | null; discord_webhook_url: string | null; slack_webhook_url: string | null; slack_channel: string | null }

export type ChannelResult = {
  channel: SendChannel
  sent: number
  failed: number
  alreadySent: number
  skipped: number
  remaining: number
  tokens: number
  error?: string
}

export class DispatchError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

const TIME_BUDGET_MS = 240_000
const CONCURRENCY = 4

export const eventChannels = (e: Partial<Record<`send_${SendChannel}`, boolean | null>>) =>
  ALL_CHANNELS.filter((c) => Boolean(e[`send_${c}`]))

async function loadContext(userId: string, eventId: string) {
  if (!isUuid(eventId)) throw new DispatchError("Event not found", 404)
  const event = (await db.query<EventRow>(`select * from events where id = $1 and user_id = $2`, [eventId, userId])).rows[0]
  if (!event) throw new DispatchError("Event not found", 404)
  const [owner, tier, fallback] = await Promise.all([
    db.query<Owner>(`select full_name, discord_webhook_url, slack_webhook_url, slack_channel from users where id = $1`, [userId]),
    getUserTier(userId),
    resolveEffectiveBrandId("sunrise"),
  ])
  const brand: BrandId = event.brand_id === "sunrise" || event.brand_id === "sunset" ? event.brand_id : fallback
  // event_date holds the organiser's wall-clock time, stored as UTC.
  const iso = new Date(event.event_date).toISOString()
  const content: ChannelEvent = {
    brand,
    templateKey: event.template_key,
    title: event.title,
    description: event.description,
    location: event.location,
    date: event.metadata?.local_date || iso.slice(0, 10),
    time: event.metadata?.local_time || iso.slice(11, 16),
    hostName: owner.rows[0]?.full_name,
  }
  return { event, owner: owner.rows[0], tier, content }
}

type Ctx = Awaited<ReturnType<typeof loadContext>>

function shortTextFor({ event, content }: Ctx, contact: { first_name?: string | null }) {
  return fillShortTemplate(event.short_message_template || shortTemplate(content.brand, content.templateKey), shortVars({ ...content, firstName: contact.first_name, venue: content.location }))
}

/** `refresh` adds current group members, as the events list has always done. */
async function audienceFor({ event }: Ctx, refresh: boolean, persist: boolean): Promise<AudienceContact[]> {
  const existing = (
    await db.query<AudienceContact>(
      `select c.id, c.first_name, c.last_name, c.email, c.phone, c.telegram_chat_id
       from event_contacts ec join contacts c on c.id = ec.contact_id
       where ec.event_id = $1 and c.user_id = $2 order by c.created_at desc nulls last, c.id`,
      [event.id, event.user_id],
    )
  ).rows
  if (existing.length > 0 && !refresh) return existing
  const current = await loadAudienceContacts(event.user_id, event.category)
  const known = new Set(existing.map((c) => c.id))
  const added = current.filter((c) => !known.has(c.id))
  if (persist && added.length) {
    await db.query(
      `insert into event_contacts (id, event_id, contact_id, status, created_at)
       select gen_random_uuid(), $1, id, 'pending', now() from unnest($2::uuid[]) as id
       on conflict (event_id, contact_id) do nothing`,
      [event.id, added.map((c) => c.id)],
    )
  }
  return [...existing, ...added]
}

function breakdownFor(ctx: Ctx, channels: SendChannel[], contacts: AudienceContact[], delivered?: Map<SendChannel, Set<string>>) {
  return computeBreakdown({
    channels,
    contacts,
    tier: ctx.tier,
    isLive: (c) => isChannelLive(c) && !requiredTierFor(c, ctx.tier),
    smsText: (c) => shortTextFor(ctx, c),
    alreadySent: delivered ? (c, id) => delivered.get(c)?.has(id) ?? false : undefined,
  })
}

const delivered = async (ctx: Ctx, channels: SendChannel[], round: number) =>
  new Map(await Promise.all(channels.filter(isChannelLive).map(async (c) => [c, await deliveredIn(db, c, ctx.event.id, round)] as const)))

export async function previewDispatch(userId: string, eventId: string, mode: "rebuild" | "existing" | "sendAgain") {
  const ctx = await loadContext(userId, eventId)
  const channels = eventChannels(ctx.event)
  const contacts = await audienceFor(ctx, mode !== "existing", false)
  const round = ctx.event.dispatch_round
  const prior = mode === "sendAgain" ? undefined : await delivered(ctx, channels, round)
  return { channels, round, tier: ctx.tier, breakdown: breakdownFor(ctx, channels, contacts, prior) }
}

export async function previewDraft(
  userId: string,
  input: { contacts: AudienceContact[]; channels: SendChannel[]; title: string; date: string; time: string; venue: string; templateKey?: string; shortMessage?: string },
) {
  const [tier, brand] = await Promise.all([getUserTier(userId), resolveEffectiveBrandId("sunrise")])
  const template = input.shortMessage?.trim() || shortTemplate(brand, input.templateKey)
  return {
    tier,
    breakdown: computeBreakdown({
      channels: input.channels,
      contacts: input.contacts,
      tier,
      isLive: isChannelLive,
      smsText: (c) => fillShortTemplate(template, shortVars({ ...input, firstName: c.first_name })),
    }),
  }
}

async function deliver(ctx: Ctx, channel: SendChannel, contact: AudienceContact, to: string, text: string, key: string) {
  const { event, content } = ctx
  if (channel === "email") {
    const vars: Record<string, string> = {
      firstName: contact.first_name || "",
      lastName: contact.last_name || "",
      eventTitle: event.title,
      eventDate: content.date,
      eventLocation: event.location || "",
    }
    if (isDevOutbox()) return void (await writeDevOutbox({ email: { to, subject: event.email_subject } }))
    const ok = await sendEmail({
      from: DEFAULT_FROM_EMAIL,
      to,
      subject: event.email_subject,
      html: wrapInvitationEmailHtml(content.brand, {
        eventTitle: event.title || "your invitation",
        bodyHtml: String(event.email_template || "").replace(/\{\{(firstName|lastName|eventTitle|eventDate|eventLocation)\}\}/g, (_, k) => escapeEmailHtml(vars[k])),
      }),
      // Mailto-only unsubscribe (no HTTPS one-click endpoint yet).
      headers: { "List-Unsubscribe": `<mailto:${getEmailBrand(content.brand).supportEmail}?subject=Unsubscribe>` },
    })
    if (!ok) throw new Error("Failed to send email via Zoho SMTP")
    return
  }
  if (channel === "telegram") {
    await telegramApi("sendMessage", { chat_id: to, text, parse_mode: "HTML" })
    return
  }
  const provider = getMessagingProvider(channel as "whatsapp" | "sms")
  if (!provider) throw new Error(`${CHANNEL_LABELS[channel]} is not connected`)
  return (await provider.send({ to, text, brand: content.brand, idempotencyKey: key })).providerMessageId
}

const markContact = (eventId: string, contactId: string, ok: boolean) =>
  db.query(
    ok
      ? `update event_contacts set status = 'sent', sent_at = coalesce(sent_at, now()) where event_id = $1 and contact_id = $2`
      : `update event_contacts set status = 'failed' where event_id = $1 and contact_id = $2 and status is distinct from 'sent'`,
    [eventId, contactId],
  )

async function runChannel(ctx: Ctx, channel: SendChannel, contacts: AudienceContact[], round: number, deadline: number): Promise<ChannelResult> {
  const { event, owner, tier, content } = ctx
  const result: ChannelResult = { channel, sent: 0, failed: 0, alreadySent: 0, skipped: 0, remaining: 0, tokens: 0 }
  const label = CHANNEL_LABELS[channel]
  const needed = requiredTierFor(channel, tier)
  if (needed) return { ...result, error: `${label} needs the ${needed[0].toUpperCase()}${needed.slice(1)} plan or above.` }
  if (channel === "email" && !event.email_template) return { ...result, error: "This event has no email message." }

  const prior = await deliveredIn(db, channel, event.id, round)
  let units = 0

  const attempt = async (claim: Omit<Parameters<typeof claimDelivery>[2], "eventId" | "userId" | "round">, send: () => Promise<string | void>) => {
    const id = await claimDelivery(db, channel, { eventId: event.id, userId: event.user_id, round, ...claim })
    if (!id) {
      result.alreadySent++
      return
    }
    let providerId: string | void
    try {
      providerId = await send()
    } catch (error) {
      result.failed++
      const message = ((error as Error)?.message || "Unknown error").slice(0, 500)
      result.error ??= message
      await finishDelivery(db, channel, id, message)
      if (claim.contactId) await markContact(event.id, claim.contactId, false)
      return
    }
    // Counted before the log update so a delivered message is always billed.
    result.sent++
    units += claim.units ?? 1
    await finishDelivery(db, channel, id, null, providerId || undefined)
    if (claim.contactId) await markContact(event.id, claim.contactId, true)
  }

  try {
    if (channel === "discord" || channel === "slack") {
      if (prior.size) return { ...result, alreadySent: 1 }
      const webhook = channel === "discord" ? owner?.discord_webhook_url : owner?.slack_webhook_url
      if (!webhook) return { ...result, error: `Add a ${label} webhook in Settings first.` }
      const stored = channel === "discord" ? event.discord_template : event.slack_template
      const payload = stored ? JSON.parse(stored) : buildBroadcastPayload(channel, content)
      if (channel === "slack" && owner?.slack_channel) payload.channel = owner.slack_channel
      const body = JSON.stringify(payload)
      await attempt({ webhook, content: body, slackChannel: owner?.slack_channel }, async () => {
        if (isDevOutbox()) return void (await writeDevOutbox({ [channel]: payload }))
        if (!webhook.startsWith("https://")) throw new Error(`${label} webhook must use https`)
        const res = await fetch(webhook, { method: "POST", headers: { "Content-Type": "application/json" }, body, signal: AbortSignal.timeout(10_000), redirect: "error" })
        if (!res.ok) throw new Error(`${label} rejected the message (${res.status}): ${(await res.text()).slice(0, 200)}`)
      })
      return result
    }

    const queue: { contact: AudienceContact; to: string }[] = []
    for (const contact of contacts) {
      const to = destinationFor(channel, contact)
      if (!to) result.skipped++
      else if (prior.has(contact.id)) result.alreadySent++
      else queue.push({ contact, to })
    }

    if (channel === "whatsapp" || channel === "sms") {
      const cost = queue.reduce((sum, q) => sum + unitsFor(channel, shortTextFor(ctx, q.contact)), 0) * channelRate(channel, tier)
      const balance = Number((await db.query(`select balance from user_balances where user_id = $1`, [event.user_id])).rows[0]?.balance ?? 0)
      if (balance < cost) return { ...result, error: `${label} needs ${cost} tokens and you have ${balance}.` }
    }

    const telegram = channel === "telegram" ? event.telegram_template || buildTelegramTemplate(content) : ""
    const worker = async () => {
      while (queue.length) {
        if (Date.now() > deadline) return
        const { contact, to } = queue.shift()!
        const text = channel === "telegram" ? fillTelegramTemplate(telegram, content, contact.first_name, contact.last_name) : channel === "email" ? "" : shortTextFor(ctx, contact)
        await attempt({ contactId: contact.id, units: unitsFor(channel, text) }, () =>
          deliver(ctx, channel, contact, to, text, `${event.id}:${channel}:${contact.id}:${round}`),
        )
      }
    }
    // Wait for every worker even if one throws, so billing sees the final count.
    const outcomes = await Promise.allSettled(Array.from({ length: CONCURRENCY }, () => worker().catch((e) => { queue.length = 0; throw e })))
    result.remaining = queue.length
    const broken = outcomes.find((o): o is PromiseRejectedResult => o.status === "rejected")
    if (broken) throw broken.reason
    return result
  } catch (error) {
    console.error(`Dispatch ${channel} failed:`, error)
    result.error = `${label} sending was interrupted. ${result.sent} sent.`
    return result
  } finally {
    if (units > 0) result.tokens = await charge(event, content.brand, tier, channel, units, result.sent)
  }
}

async function charge(event: EventRow, brandId: BrandId, tier: RateTier, channel: SendChannel, units: number, sent: number) {
  const { tokens } = await recordUsage({
    userId: event.user_id,
    brandId,
    channel,
    tier,
    messageCount: units,
    eventId: event.id,
    description: `${CHANNEL_LABELS[channel]} send for event: ${event.title} (${sent})`,
  })
  return tokens
}

export async function dispatchEvent(
  userId: string,
  eventId: string,
  opts: { resend?: boolean; expectedRound?: number; refresh?: boolean; only?: SendChannel } = {},
) {
  const ctx = await loadContext(userId, eventId)
  const { event } = ctx
  if (event.status === "cancelled") throw new DispatchError("This event was cancelled.", 409)

  const selected = opts.only ? eventChannels(event).filter((c) => c === opts.only) : eventChannels(event)
  const channels = selected.filter(isChannelLive)
  const previewOnly = selected.filter((c) => !isChannelLive(c))
  if (!channels.length) throw new DispatchError("No channels on this event are available to send yet.", 400)
  if (opts.resend && !Number.isInteger(opts.expectedRound)) throw new DispatchError("expectedRound is required to resend.", 400)

  const locks: [string, string][] = []
  const busy = new DispatchError("This event is already being sent. Give it a moment.", 409)
  try {
    // Starting a new round needs every channel idle.
    for (const name of opts.resend ? ALL_CHANNELS : channels) {
      const holder = await acquireDispatchLock(db, event.id, name)
      if (!holder) throw busy
      locks.push([name, holder])
    }

    let round = (await db.query<{ dispatch_round: number }>(`select dispatch_round from events where id = $1`, [event.id])).rows[0].dispatch_round
    if (opts.resend) {
      const next = await startNextRound(db, event.id, opts.expectedRound!)
      if (next === null) throw new DispatchError("This event was already resent from another tab.", 409)
      round = next
    } else if (opts.expectedRound !== undefined && opts.expectedRound !== round) {
      throw new DispatchError("This event was resent elsewhere. Refresh and try again.", 409)
    }

    const contacts = await audienceFor(ctx, Boolean(opts.refresh || opts.resend), true)
    const deadline = Date.now() + TIME_BUDGET_MS
    const results = await Promise.all(channels.map((c) => runChannel(ctx, c, contacts, round, deadline)))

    const sum = (k: "sent" | "failed" | "alreadySent" | "remaining" | "tokens") => results.reduce((n, r) => n + r[k], 0)
    if (sum("sent") + sum("alreadySent") > 0 && sum("remaining") === 0) {
      if (results.some((r) => isBroadcastChannel(r.channel) && r.sent > 0)) {
        await db.query(`update event_contacts set status = 'sent', sent_at = coalesce(sent_at, now()) where event_id = $1 and status = 'pending'`, [event.id])
      }
      await db.query(`update events set status = 'sent' where id = $1`, [event.id])
    }
    return { round, sent: sum("sent"), failed: sum("failed"), alreadySent: sum("alreadySent"), remaining: sum("remaining"), tokens: sum("tokens"), results, previewOnly }
  } finally {
    for (const [name, holder] of locks) await releaseDispatchLock(db, event.id, name, holder).catch(() => {})
  }
}
