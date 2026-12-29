import { Gamepad2, Hash, Mail, MessageCircle, MessageSquare, Send, type LucideIcon } from "lucide-react"
import type { SendChannel } from "@/lib/channel-rates"

export const CHANNEL_ICONS: Record<SendChannel, LucideIcon> = {
  email: Mail,
  whatsapp: MessageCircle,
  telegram: Send,
  sms: MessageSquare,
  discord: Gamepad2,
  slack: Hash,
}
