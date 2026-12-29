/**
 * Single source of truth for tokens charged per message.
 * SMS is charged per segment. Discord and Slack are charged once per post.
 *
 * Rule: a higher plan must never cost more tokens per message than a lower one.
 * `tests/channel-rates.test.mjs` enforces this.
 *
 * WhatsApp cost basis: Meta marketing rate for Malaysia, RM0.3467 per delivered message
 * on the MYR list-rate card effective 1 Oct 2026, and the same RM0.3467 on the
 * MYR card effective 1 Jan 2027.
 * https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing
 *
 * SMS cost basis: iSMS Malaysia 1,000-credit pack at RM0.125 per credit, listed 14 Oct 2026.
 * https://www.isms.com.my/rate.php
 */

export type SendChannel = "email" | "whatsapp" | "telegram" | "sms" | "discord" | "slack"
export type RateTier = "free" | "basic" | "pro" | "enterprise"

type TierRates = Record<RateTier, number>

const flat = (tokens: number): TierRates => ({ free: tokens, basic: tokens, pro: tokens, enterprise: tokens })

export const CHANNEL_RATES: Record<SendChannel, TierRates> = {
  email: flat(1),
  telegram: flat(1),
  discord: flat(1),
  slack: flat(1),
  whatsapp: flat(4),
  sms: flat(2),
}

/** Estimated provider cost in RM per billable unit. */
export const CHANNEL_COSTS_RM: Record<SendChannel, number> = {
  email: 0.012,
  telegram: 0.012,
  discord: 0.012,
  slack: 0.012,
  whatsapp: 0.3467,
  sms: 0.125,
}

export const CHANNEL_LABELS: Record<SendChannel, string> = {
  email: "Email",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
  sms: "SMS",
  discord: "Discord",
  slack: "Slack",
}

export const DIRECT_CHANNELS: SendChannel[] = ["email", "whatsapp", "telegram", "sms"]
export const BROADCAST_CHANNELS: SendChannel[] = ["discord", "slack"]
export const ALL_CHANNELS: SendChannel[] = [...DIRECT_CHANNELS, ...BROADCAST_CHANNELS]

export function isSendChannel(value: unknown): value is SendChannel {
  return typeof value === "string" && (ALL_CHANNELS as string[]).includes(value)
}

export function isBroadcastChannel(channel: SendChannel): boolean {
  return channel === "discord" || channel === "slack"
}

export function toRateTier(tier: string | null | undefined): RateTier {
  const value = (tier || "free").toLowerCase()
  return value === "basic" || value === "pro" || value === "enterprise" ? value : "free"
}

export function channelRate(channel: SendChannel, tier?: string | null): number {
  return CHANNEL_RATES[channel][toRateTier(tier)]
}

/** Plan needed to send on a channel, or null when the tier already allows it. */
export function requiredTierFor(channel: SendChannel, tier?: string | null): RateTier | null {
  const current = toRateTier(tier)
  if (channel === "telegram" && current === "free") return "basic"
  if (isBroadcastChannel(channel) && (current === "free" || current === "basic")) return "pro"
  return null
}
