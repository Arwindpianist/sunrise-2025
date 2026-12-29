import type { RateTier, SendChannel } from "@/lib/channel-rates"

export type ChannelConfig = {
  tier: RateTier
  live: SendChannel[]
  hostName: string
  webhooks: { discord: boolean; slack: boolean }
}

export type AcceptedSuggestion = { date: string; clashCount: number; total: number; audience: string }

export type SendOption = "now" | "schedule"

export type CreateEventForm = {
  title: string
  description: string
  eventDate: string
  location: string
  categoryId: string
  emailSubject: string
  emailTemplate: string
  sendOption: SendOption
  scheduledSendTime: string
  channels: SendChannel[]
  templateKey: string
  /** null follows the chosen template. */
  shortMessage: string | null
}

export type AudienceMember = {
  id: string
  first_name?: string | null
  last_name?: string | null
  email?: string | null
  phone?: string | null
  telegram_chat_id?: string | null
  category?: string | null
  categories?: Array<{ id: string; name: string }>
}

export type ContactCategory = {
  id: string
  name: string
  color?: string
}

