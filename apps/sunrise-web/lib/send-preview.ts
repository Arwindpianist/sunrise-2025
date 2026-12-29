import type { SendChannel } from "@/lib/channel-rates"
import type { ChannelBreakdown } from "@/lib/channel-cost"
import { DispatchError, previewDispatch, previewDraft } from "@/lib/dispatcher"
import { loadAudienceContacts, resolveAudienceName } from "@/lib/event-audience"

export type SendPreviewAudience = "rebuild" | "existing" | "sendAgain"

export type SendPreviewCounts = {
  sendEmail: boolean
  sendTelegram: boolean
  sendDiscord: boolean
  sendSlack: boolean
  sendWhatsapp: boolean
  sendSms: boolean
  emailRecipients: number
  telegramRecipients: number
  whatsappRecipients: number
  smsRecipients: number
  tier: string
  round: number
  channels: ChannelBreakdown
}

function toCounts(channels: SendChannel[], tier: string, round: number, breakdown: ChannelBreakdown): SendPreviewCounts {
  const count = (c: SendChannel) => breakdown.lines.find((l) => l.channel === c)?.recipients ?? 0
  return {
    sendEmail: channels.includes("email"),
    sendTelegram: channels.includes("telegram"),
    sendDiscord: channels.includes("discord"),
    sendSlack: channels.includes("slack"),
    sendWhatsapp: channels.includes("whatsapp"),
    sendSms: channels.includes("sms"),
    emailRecipients: count("email"),
    telegramRecipients: count("telegram"),
    whatsappRecipients: count("whatsapp"),
    smsRecipients: count("sms"),
    tier,
    round,
    channels: breakdown,
  }
}

/** Prices a draft using the same audience resolver and rates as dispatch. */
export async function previewCategoryAudience(
  userId: string,
  categoryId: string | null | undefined,
  draft: Partial<Omit<Parameters<typeof previewDraft>[1], "contacts">> = {},
): Promise<SendPreviewCounts> {
  const categoryName = (await resolveAudienceName(userId, categoryId)) ?? "general"
  const channels = draft.channels ?? ["email"]
  const { tier, breakdown } = await previewDraft(userId, {
    title: "",
    date: "",
    time: "",
    venue: "",
    ...draft,
    channels,
    contacts: await loadAudienceContacts(userId, categoryName),
  })
  return toCounts(channels, tier, 0, breakdown)
}

/** Prices exactly what dispatch would send, without writing rows. */
export async function previewEventSend(userId: string, eventId: string, audience: SendPreviewAudience): Promise<SendPreviewCounts | null> {
  try {
    const p = await previewDispatch(userId, eventId, audience)
    return toCounts(p.channels, p.tier, p.round, p.breakdown)
  } catch (error) {
    if (error instanceof DispatchError && error.status === 404) return null
    throw error
  }
}
