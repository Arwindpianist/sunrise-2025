"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { 
  Mail, 
  Send, 
  MessageSquare, 
  TrendingUp, 
  Settings, 
  Crown, 
  Users, 
  Calendar,
  CheckCircle,
  Zap
} from "lucide-react"
import { channelRate } from "@/lib/channel-rates"

interface FeatureAvailabilityProps {
  className?: string
  /** When false, hides the promotional banner at the top (e.g. playground comparisons). */
  showPromoBanner?: boolean
}

export default function FeatureAvailability({
  className = "",
  showPromoBanner = true,
}: FeatureAvailabilityProps) {
  const features: Array<{
    name: string
    icon: React.ComponentType<any>
    free: boolean | string
    basic: boolean | string
    pro: boolean | string
    enterprise: boolean | string
    description: string
    tokenCost: string
  }> = [
    {
      name: "Email Messaging",
      icon: Mail,
      free: true,
      basic: true,
      pro: true,
      enterprise: true,
      description: "Professional email campaigns with rich templates",
      tokenCost: `${channelRate("email")} token per email`
    },
    {
      name: "Telegram Integration",
      icon: Send,
      free: false,
      basic: true,
      pro: true,
      enterprise: true,
      description: "Send messages via Telegram bot",
      tokenCost: `${channelRate("telegram")} token per message`
    },
    {
      name: "WhatsApp Messaging",
      icon: MessageSquare,
      free: false,
      basic: false,
      pro: true,
      enterprise: true,
      description: "Direct WhatsApp messages from the same wallet",
      tokenCost: `${channelRate("whatsapp")} tokens per message`
    },
    {
      name: "SMS Messaging",
      icon: TrendingUp,
      free: true,
      basic: true,
      pro: true,
      enterprise: true,
      description: "Text messages charged per segment",
      tokenCost: `${channelRate("sms")} tokens per segment`
    },
    {
      name: "Discord Integration",
      icon: MessageSquare,
      free: false,
      basic: false,
      pro: true,
      enterprise: true,
      description: "Send one message to Discord webhook",
      tokenCost: "1 token per event"
    },
    {
      name: "Slack Integration",
      icon: MessageSquare,
      free: false,
      basic: false,
      pro: true,
      enterprise: true,
      description: "Send one message to Slack channel",
      tokenCost: "1 token per event"
    },
    {
      name: "Custom Templates",
      icon: Settings,
      free: false,
      basic: false,
      pro: true,
      enterprise: true,
      description: "Advanced template customization",
      tokenCost: "Included"
    },
    {
      name: "Custom Branding",
      icon: Crown,
      free: false,
      basic: false,
      pro: true,
      enterprise: true,
      description: "White-label and custom branding",
      tokenCost: "Included"
    },
    {
      name: "Unlimited Contacts",
      icon: Users,
      free: true,
      basic: true,
      pro: true,
      enterprise: true,
      description: "No limit on contact storage",
      tokenCost: "Free"
    },
    {
      name: "Event Limits",
      icon: Calendar,
      free: "5 events",
      basic: "20 events",
      pro: "100 events",
      enterprise: "Unlimited",
      description: "Maximum events per month",
      tokenCost: "Free"
    }
  ]

  const tiers = [
    { name: "Free", color: "bg-muted text-muted-foreground" },
    { name: "Basic", color: "bg-sky-500/15 text-sky-700 dark:text-sky-300" },
    { name: "Pro", color: "bg-primary/15 text-primary" },
    { name: "Enterprise", color: "bg-violet-500/15 text-violet-700 dark:text-violet-300" },
  ]

    return (
    <div className={className}>
      {showPromoBanner ? (
        <div className="mb-4 flex items-center gap-3 rounded-lg bg-emerald-600 p-4 text-white dark:bg-emerald-600">
          <Zap className="h-5 w-5" />
          <span className="font-semibold">High monthly token allocation</span>
        </div>
      ) : null}

      {/* Available Features */}
      <div className="space-y-3 mb-6">
        <h3 className="text-sm font-semibold text-foreground">Available Features</h3>
        {features.map((feature) => {
          const IconComponent = feature.icon
          const isUnlimited = feature.name.includes("Unlimited") || feature.tokenCost === "Free"
          
          return (
            <div
              key={feature.name}
              className="flex items-center justify-between rounded-lg border border-border bg-card p-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-6 h-6 bg-green-100 rounded-lg flex items-center justify-center">
                  <IconComponent className="h-3 w-3 text-green-600" />
                </div>
                <div>
                  <p className="text-xs font-medium text-foreground">{feature.name}</p>
                  {isUnlimited && (
                    <Badge variant="outline" className="mt-1 border-border bg-muted text-xs text-muted-foreground">
                      Unlimited
                    </Badge>
                  )}
                </div>
              </div>
              <CheckCircle className="h-3 w-3 text-green-600" />
            </div>
          )
        })}
      </div>

    </div>
  )
} 