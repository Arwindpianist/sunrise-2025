import type { ChannelBreakdown } from "@/lib/channel-cost"
import { channelRate, type SendChannel } from "@/lib/channel-rates"

export type SendChannelFlags = {
  sendEmail?: boolean
  sendTelegram?: boolean
  sendDiscord?: boolean
  sendSlack?: boolean
  sendWhatsapp?: boolean
  sendSms?: boolean
}

export type SendTokenCharge = {
  recipients: number
  tokens: number
  breakdown: Record<SendChannel, number>
  channels?: ChannelBreakdown
  round?: number
}

/**
 * Preview the wallet debit using the same rates `recordUsage` charges.
 * Discord and Slack bill one message each, SMS bills per segment.
 */
export function estimateSendTokenCharge(
  flags: SendChannelFlags,
  counts: { emailRecipients?: number; telegramRecipients?: number; whatsappRecipients?: number; smsUnits?: number },
  tier?: string,
): SendTokenCharge {
  const n = (v?: number) => Math.max(0, v ?? 0)
  const breakdown: Record<SendChannel, number> = {
    email: flags.sendEmail ? n(counts.emailRecipients) * channelRate("email", tier) : 0,
    telegram: flags.sendTelegram ? n(counts.telegramRecipients) * channelRate("telegram", tier) : 0,
    whatsapp: flags.sendWhatsapp ? n(counts.whatsappRecipients) * channelRate("whatsapp", tier) : 0,
    sms: flags.sendSms ? n(counts.smsUnits) * channelRate("sms", tier) : 0,
    discord: flags.sendDiscord ? channelRate("discord", tier) : 0,
    slack: flags.sendSlack ? channelRate("slack", tier) : 0,
  }
  return {
    recipients: Math.max(n(counts.emailRecipients), n(counts.telegramRecipients), n(counts.whatsappRecipients)),
    tokens: Object.values(breakdown).reduce((a, b) => a + b, 0),
    breakdown,
  }
}

const plural = (n: number, word: string) => `${n.toLocaleString("en-MY")} ${word}${n === 1 ? "" : "s"}`

export function formatSendConfirmCopy(charge: SendTokenCharge): string {
  if (charge.tokens === 0) return "There is nothing new to send for this event, so no tokens will be used."
  const target = charge.recipients > 0 ? `Send to ${plural(charge.recipients, "contact")}` : "Post this message"
  return `${target}, using up to ${plural(charge.tokens, "token")}. Tokens are charged only for successful sends.`
}

async function load(url: string, body?: unknown): Promise<SendTokenCharge> {
  const response = await fetch(url, {
    credentials: "include",
    ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  })
  if (response.status === 401) throw new Error("Unauthorized")
  const preview = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(preview?.error || "Could not preview this send")
  const channels = preview.channels as ChannelBreakdown
  const breakdown = estimateSendTokenCharge({}, {}).breakdown
  for (const line of channels.lines) breakdown[line.channel] = line.tokens
  return { recipients: channels.recipients, tokens: channels.tokens, breakdown, channels, round: preview.round }
}

export type DraftPreview = {
  categoryId: string
  channels: SendChannel[]
  title: string
  eventDate: string
  location: string
  templateKey: string
  shortMessage: string | null
}

export function fetchAudienceChargePreview(draft: DraftPreview): Promise<SendTokenCharge> {
  const { categoryId, channels, title, eventDate, location, templateKey, shortMessage } = draft
  return load("/api/events/audience-preview", { categoryId, channels, title, eventDate, location, templateKey, shortMessage })
}

export function fetchSendChargePreview(eventId: string, audience: "rebuild" | "existing" | "sendAgain"): Promise<SendTokenCharge> {
  return load(`/api/events/${eventId}/send-preview?audience=${encodeURIComponent(audience)}`)
}
