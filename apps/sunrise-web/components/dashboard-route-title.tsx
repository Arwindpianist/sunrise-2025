"use client"

import { usePathname } from "next/navigation"
import { useMemo } from "react"
import { useBrand } from "@repo/ui/brand-provider"

/** Longest-prefix wins so `/dashboard/events/create` maps before `/dashboard/events`. */
const SUNRISE_ROUTE_LABELS: [string, string][] = [
  ["/dashboard/events/create", "New event"],
  ["/dashboard/admin/manage-users", "Manage users"],
  ["/dashboard/email-logs", "Email logs"],
  ["/dashboard/telegram-logs", "Telegram logs"],
  ["/dashboard/discord-logs", "Discord logs"],
  ["/dashboard/slack-logs", "Slack logs"],
  ["/dashboard/whatsapp-logs", "WhatsApp logs"],
  ["/dashboard/sms-logs", "SMS logs"],
  ["/dashboard/data-management", "Data"],
  ["/dashboard/export-contacts", "Export contacts"],
  ["/dashboard/emergency-alerts", "Emergency alerts"],
  ["/dashboard/notifications", "Notifications"],
  ["/dashboard/discord-settings", "Discord"],
  ["/dashboard/slack-settings", "Slack"],
  ["/dashboard/settings", "Settings"],
  ["/dashboard/check-in", "Daily check-in"],
  ["/dashboard/referrals", "Referrals"],
  ["/dashboard/plan", "Your plan"],
  ["/dashboard/statistics", "Statistics"],
  ["/dashboard/balance", "Balance"],
  ["/dashboard/contacts", "Contacts"],
  ["/dashboard/messages", "Messages"],
  ["/dashboard/admin", "Admin"],
  ["/dashboard/sos", "Emergency SOS"],
  ["/dashboard/events", "Events"],
  ["/dashboard", "Home"],
]

const SUNSET_ROUTE_LABELS: [string, string][] = SUNRISE_ROUTE_LABELS.map(([prefix, label]) => {
  if (prefix === "/dashboard/events/create") return [prefix, "New memorial notice"]
  if (prefix === "/dashboard/events") return [prefix, "Memorial notices"]
  return [prefix, label]
})

function labelsByLongestPrefixFirst(labels: [string, string][]): [string, string][] {
  return [...labels].sort((a, b) => b[0].length - a[0].length)
}

export function DashboardRouteTitle() {
  const pathname = usePathname()
  const isSunset = useBrand() === "sunset"

  const title = useMemo(() => {
    if (!pathname.startsWith("/dashboard")) return "Dashboard"

    const sorted = labelsByLongestPrefixFirst(isSunset ? SUNSET_ROUTE_LABELS : SUNRISE_ROUTE_LABELS)

    const dynamicEvent = /^\/dashboard\/events\/([^/]+)$/.exec(pathname)
    if (dynamicEvent && dynamicEvent[1] !== "create") {
      return isSunset ? "Memorial notice" : "Event"
    }

    for (const [prefix, label] of sorted) {
      if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
        return label
      }
    }

    return "Dashboard"
  }, [pathname, isSunset])

  return (
    <span className="truncate text-sm font-medium tracking-tight text-muted-foreground">{title}</span>
  )
}
