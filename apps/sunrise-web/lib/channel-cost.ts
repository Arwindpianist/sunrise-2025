import { ALL_CHANNELS, channelRate, isBroadcastChannel, type SendChannel } from "./channel-rates"
import { measureSms } from "./sms-segments"

export type ReachableContact = {
  id: string
  first_name?: string | null
  last_name?: string | null
  email?: string | null
  phone?: string | null
  telegram_chat_id?: string | null
}

export type ChannelLine = {
  channel: SendChannel
  recipients: number
  /** Billable units: segments for SMS, otherwise one per recipient. */
  units: number
  rate: number
  /** Zero when the channel is preview only. */
  tokens: number
  previewOnly: boolean
  skipped: { id: string; name: string }[]
}

export type ChannelBreakdown = { lines: ChannelLine[]; tokens: number; recipients: number }

export const SKIP_REASONS: Partial<Record<SendChannel, string>> = {
  email: "no email address",
  telegram: "no Telegram chat ID",
  whatsapp: "no valid phone number",
  sms: "no valid phone number",
}

/** Accepts +country numbers and Malaysian local 0-prefixed numbers. */
export function normalizePhone(raw?: string | null): string | null {
  const cleaned = (raw || "").trim().replace(/[\s\-().]/g, "")
  let digits: string
  if (/^\+\d+$/.test(cleaned)) digits = cleaned.slice(1)
  else if (/^00\d+$/.test(cleaned)) digits = cleaned.slice(2)
  else if (/^0\d+$/.test(cleaned)) digits = `60${cleaned.slice(1)}`
  else if (/^60\d+$/.test(cleaned)) digits = cleaned
  else return null
  return /^[1-9]\d{8,14}$/.test(digits) ? `+${digits}` : null
}

export function destinationFor(channel: SendChannel, c: ReachableContact): string | null {
  if (channel === "email") return c.email?.trim() || null
  if (channel === "telegram") return c.telegram_chat_id?.trim() || null
  if (channel === "whatsapp" || channel === "sms") return normalizePhone(c.phone)
  return null
}

export const contactName = (c: ReachableContact) =>
  [c.first_name, c.last_name].filter(Boolean).join(" ").trim() || c.email || "Guest"

export function unitsFor(channel: SendChannel, text: string): number {
  return channel === "sms" ? Math.max(1, measureSms(text).segments) : 1
}

export function computeBreakdown(input: {
  channels: SendChannel[]
  contacts: ReachableContact[]
  tier: string
  isLive: (channel: SendChannel) => boolean
  smsText: (contact: ReachableContact) => string
  alreadySent?: (channel: SendChannel, contactId: string) => boolean
}): ChannelBreakdown {
  const reached = new Set<string>()
  const lines = ALL_CHANNELS.filter((c) => input.channels.includes(c)).map((channel): ChannelLine => {
    const rate = channelRate(channel, input.tier)
    const previewOnly = !input.isLive(channel)
    const skipped: ChannelLine["skipped"] = []
    let recipients = 0
    let units = 0
    if (isBroadcastChannel(channel)) {
      if (!input.alreadySent?.(channel, "")) recipients = units = 1
    } else {
      for (const contact of input.contacts) {
        if (!destinationFor(channel, contact)) {
          skipped.push({ id: contact.id, name: contactName(contact) })
          continue
        }
        if (input.alreadySent?.(channel, contact.id)) continue
        recipients++
        units += channel === "sms" ? unitsFor(channel, input.smsText(contact)) : 1
        if (!previewOnly) reached.add(contact.id)
      }
    }
    return { channel, recipients, units, rate, tokens: previewOnly ? 0 : units * rate, previewOnly, skipped }
  })
  return { lines, tokens: lines.reduce((sum, l) => sum + l.tokens, 0), recipients: reached.size }
}
