import type { ComponentType, SVGProps } from "react"
import { Gamepad2, Mail, MessageCircle, MessageSquare, Send } from "lucide-react"
import type { SendChannel } from "@/lib/channel-rates"

type ChannelIcon = ComponentType<SVGProps<SVGSVGElement>>

/** Slack mark. Lucide has no Slack logo, so this is a small inline glyph. */
export function SlackIcon({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden {...props}>
      <path fill="#36C5F0" d="M9.1 2.2a2.1 2.1 0 0 0 0 4.2h2.1V4.3A2.1 2.1 0 0 0 9.1 2.2Z" />
      <path fill="#2EB67D" d="M21.8 9.1a2.1 2.1 0 0 0-4.2 0v2.1h2.1a2.1 2.1 0 0 0 2.1-2.1Z" />
      <path fill="#ECB22E" d="M14.9 21.8a2.1 2.1 0 0 0 0-4.2h-2.1v2.1a2.1 2.1 0 0 0 2.1 2.1Z" />
      <path fill="#E01E5A" d="M2.2 14.9a2.1 2.1 0 0 0 4.2 0v-2.1H4.3a2.1 2.1 0 0 0-2.1 2.1Z" />
      <path fill="#36C5F0" d="M6.4 9.1a2.1 2.1 0 1 0 0-4.2 2.1 2.1 0 0 0 0 4.2Zm2.7 0h2.1V6.4a2.1 2.1 0 1 0-4.2 0v.6A2.1 2.1 0 0 0 9.1 9.1Z" />
      <path fill="#2EB67D" d="M14.9 6.4a2.1 2.1 0 1 0 4.2 0 2.1 2.1 0 0 0-4.2 0Zm0 2.7v2.1h2.7a2.1 2.1 0 1 0 0-4.2h-.6a2.1 2.1 0 0 0-2.1 2.1Z" />
      <path fill="#ECB22E" d="M17.6 14.9a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2Zm-2.7 0h-2.1v2.7a2.1 2.1 0 1 0 4.2 0v-.6a2.1 2.1 0 0 0-2.1-2.1Z" />
      <path fill="#E01E5A" d="M9.1 17.6a2.1 2.1 0 1 0-4.2 0 2.1 2.1 0 0 0 4.2 0Zm0-2.7v-2.1H6.4a2.1 2.1 0 1 0 0 4.2h.6a2.1 2.1 0 0 0 2.1-2.1Z" />
    </svg>
  )
}

export const CHANNEL_ICONS: Record<SendChannel, ChannelIcon> = {
  email: Mail,
  whatsapp: MessageCircle,
  telegram: Send,
  sms: MessageSquare,
  discord: Gamepad2,
  slack: SlackIcon,
}
