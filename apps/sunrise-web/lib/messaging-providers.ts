import type { BrandId } from "@repo/shared-types"
import type { SendChannel } from "@/lib/channel-rates"
import { featureFlags } from "@/lib/feature-flags"
import { isDevOutbox, writeDevOutbox } from "@/lib/outbound"

export type PhoneChannel = "whatsapp" | "sms"

export type OutboundMessage = {
  /** Normalised to +<digits>. */
  to: string
  text: string
  brand: BrandId
  /** Stable per event, channel, contact and round. Pass to providers that support it. */
  idempotencyKey: string
}

export interface MessagingProvider {
  name: string
  /** Resolve once the provider accepts the message. Throw on rejection. */
  send(message: OutboundMessage): Promise<{ providerMessageId: string }>
}

/** No provider is connected yet. Register an implementation here to go live. */
const PROVIDERS: Record<PhoneChannel, MessagingProvider | null> = {
  whatsapp: null,
  sms: null,
}

const devProvider: MessagingProvider = {
  name: "dev-outbox",
  async send(message) {
    await writeDevOutbox({ phone: message })
    return { providerMessageId: `dev-${message.idempotencyKey}` }
  },
}

export function getMessagingProvider(channel: PhoneChannel): MessagingProvider | null {
  const enabled = channel === "whatsapp" ? featureFlags.enableWhatsapp : featureFlags.enableSms
  if (!enabled) return null
  if (isDevOutbox()) return devProvider
  return PROVIDERS[channel]
}

export function isChannelLive(channel: SendChannel): boolean {
  return channel === "whatsapp" || channel === "sms" ? getMessagingProvider(channel) !== null : true
}
