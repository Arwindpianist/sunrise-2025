"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Lock } from "lucide-react"
import { useBrand } from "@repo/ui/brand-provider"
import {
  buildMemorialTelegramChannelPreviewHtml,
  buildMemorialWhatsappChannelPreviewHtml,
  wrapSunsetEmailPreview,
} from "@repo/marketing/memorial-preview-html"
import {
  buildTelegramChannelPreviewHtml,
  buildWhatsappChannelPreviewHtml,
  wrapEmailHtmlForPreview,
} from "@/components/public/demo/sample-preview-html"
import { Field } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { BROADCAST_CHANNELS, CHANNEL_LABELS, DIRECT_CHANNELS, ALL_CHANNELS, requiredTierFor, type SendChannel } from "@/lib/channel-rates"
import { broadcastPreviewText, buildBroadcastPayload, buildTelegramTemplate, escapeHtml, fillTelegramTemplate } from "@/lib/channel-templates"
import { todayInMalaysia } from "@/lib/clash-logic"
import { EVENT_CREATOR_COPY, guestCount } from "@/lib/event-creator-copy"
import { fillShortTemplate, localParts, MAX_SHORT_MESSAGE, SHORT_PLACEHOLDERS, shortTemplate, shortVars } from "@/lib/short-templates"
import { cn } from "@/lib/utils"
import { CHANNEL_ICONS } from "./channel-icons"
import SmsPreview from "./sms-preview"
import type { AudienceMember, ChannelConfig, CreateEventForm } from "./types"

type Props = {
  value: CreateEventForm
  onChange: <K extends keyof CreateEventForm>(field: K, nextValue: CreateEventForm[K]) => void
  audience: AudienceMember[]
  config: ChannelConfig
}

export default function MessagePreviewSection({ value, onChange, audience, config }: Props) {
  const brand = useBrand()
  const isSunset = brand === "sunset"
  const [activeChoice, setActive] = useState<SendChannel>(value.channels[0] ?? "email")
  const [hint, setHint] = useState<"locked" | "minimum" | null>(null)

  const locked = (c: SendChannel) => Boolean(requiredTierFor(c, config.tier))
  const active = value.channels.includes(activeChoice) || locked(activeChoice) ? activeChoice : value.channels[0]
  const guest = audience[0]
  const firstName = guest?.first_name || (isSunset ? "friend" : "there")
  const shortMessage = value.shortMessage ?? shortTemplate(brand, value.templateKey)

  const tap = (c: SendChannel) => {
    setHint(null)
    if (locked(c)) {
      setActive(c)
      setHint("locked")
    } else if (!value.channels.includes(c)) {
      onChange("channels", ALL_CHANNELS.filter((x) => x === c || value.channels.includes(x)))
      setActive(c)
    } else if (active !== c) {
      setActive(c)
    } else if (value.channels.length === 1) {
      setHint("minimum")
    } else {
      const next = value.channels.filter((x) => x !== c)
      onChange("channels", next)
      setActive(next[0])
    }
  }

  const when = localParts(value.eventDate)
  const date = when?.local_date ?? todayInMalaysia()
  const time = when?.local_time ?? "12:00"
  const shortText = fillShortTemplate(shortMessage, shortVars({ firstName: guest?.first_name, title: value.title, date, time, venue: value.location }))

  const preview = useMemo(() => {
    const event = { brand, templateKey: value.templateKey, title: value.title, description: value.description, location: value.location, date, time, hostName: config.hostName }
    switch (active) {
      case "email": {
        if (!value.emailTemplate.trim()) return { text: "Choose a template or write your email above to preview it." }
        const vars: Record<string, string> = { firstName, lastName: guest?.last_name || "", eventTitle: value.title, eventDate: date, eventLocation: value.location }
        const html = value.emailTemplate.replace(/\{\{(firstName|lastName|eventTitle|eventDate|eventLocation)\}\}/g, (_, k) => escapeHtml(vars[k]))
        return { html: isSunset ? wrapSunsetEmailPreview(html, value.emailSubject, { guest: firstName }) : wrapEmailHtmlForPreview(html, value.title, { subject: value.emailSubject, guest: firstName }) }
      }
      case "whatsapp": {
        const live = { title: config.hostName || (isSunset ? "Sunset" : "Sunrise"), bodyHtml: escapeHtml(shortText) }
        return { html: isSunset ? buildMemorialWhatsappChannelPreviewHtml(live) : buildWhatsappChannelPreviewHtml(live) }
      }
      case "telegram": {
        const tpl = buildTelegramTemplate(config.tier === "basic" ? { ...event, templateKey: "generic" } : event)
        const live = { title: value.title, bodyHtml: fillTelegramTemplate(tpl, event, guest?.first_name, guest?.last_name) }
        return { html: isSunset ? buildMemorialTelegramChannelPreviewHtml(live) : buildTelegramChannelPreviewHtml(live) }
      }
      case "discord":
      case "slack":
        return { text: broadcastPreviewText(buildBroadcastPayload(active, event)) }
      default:
        return {}
    }
  }, [active, brand, isSunset, value, config, guest, firstName, date, time, shortText])

  const tile = (c: SendChannel) => {
    const Icon = locked(c) ? Lock : CHANNEL_ICONS[c]
    const selected = value.channels.includes(c)
    return (
      <button
        key={c}
        type="button"
        aria-pressed={selected}
        aria-label={`${CHANNEL_LABELS[c]}${locked(c) ? ", requires upgrade" : selected && active === c ? ", previewing" : ""}`}
        onClick={() => tap(c)}
        className={cn(
          "relative flex min-h-[72px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-[10px] border px-1 py-3 text-[13px] font-semibold outline-none transition-[background-color,color,box-shadow,transform] duration-motion-fast ease-motion focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-safe:active:scale-[0.98]",
          selected ? "border-primary bg-brand-soft text-foreground" : "border-border bg-card text-foreground hover:bg-brand-soft",
          locked(c) && "text-muted-foreground",
        )}
      >
        {selected ? (
          <span className="absolute right-1.5 top-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground" aria-hidden>
            ✓
          </span>
        ) : null}
        <Icon className="size-[18px]" aria-hidden />
        <span className="max-w-full text-center text-[13px] leading-tight">{CHANNEL_LABELS[c]}</span>
      </button>
    )
  }

  const showBroadcast = !locked("discord")
  const previewOnly = !locked(active) && !config.live.includes(active)
  const missingWebhook = (active === "discord" || active === "slack") && !config.webhooks[active]

  return (
    <section aria-labelledby="preview-heading" className="min-w-0 space-y-4" data-testid="message-preview">
      <header>
        <h2 id="preview-heading" className="text-xl font-semibold tracking-tight">{EVENT_CREATOR_COPY[brand].previewHeading}</h2>
        <p className="truncate text-sm text-muted-foreground">{value.title} · {guestCount(audience.length)}</p>
      </header>

      <div className="space-y-2" role="group" aria-label="Sending channels">
        <div className="grid grid-cols-3 gap-2">{[...DIRECT_CHANNELS, ...(showBroadcast ? BROADCAST_CHANNELS : [])].map(tile)}</div>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {hint === "minimum"
            ? "Keep at least one channel selected."
            : `Sending on ${value.channels.map((c) => CHANNEL_LABELS[c]).join(", ")}. Tap a channel to add it, and tap it again to remove it.`}
        </p>
      </div>

      {value.channels.length > 0 ? (
        <div className="flex rounded-[10px] bg-brand-soft p-1" role="tablist" aria-label="Preview channel">
          {value.channels.map((channel) => (
            <button
              key={channel}
              type="button"
              role="tab"
              aria-selected={active === channel}
              className={cn(
                "min-h-9 flex-1 rounded-[7px] px-2 text-[13px] font-semibold",
                active === channel ? "bg-card text-primary shadow-xs" : "text-muted-foreground",
              )}
              onClick={() => setActive(channel)}
            >
              {CHANNEL_LABELS[channel]}
            </button>
          ))}
        </div>
      ) : null}

      <div key={active} className="clash-fade-in mx-auto w-full max-w-md space-y-3">
        {locked(active) ? (
          <Notice>
            {CHANNEL_LABELS[active]} is available on the Basic plan and above.{" "}
            <Link href="/dashboard/plan" target="_blank" className="font-medium text-primary underline">View plans</Link>
          </Notice>
        ) : null}
        {previewOnly ? <Notice>Preview only. {CHANNEL_LABELS[active]} sending isn&apos;t available yet, so nothing will be sent or charged.</Notice> : null}
        {missingWebhook ? (
          <Notice>
            Add a {CHANNEL_LABELS[active]} webhook in{" "}
            <Link href="/dashboard/settings" target="_blank" className="font-medium text-primary underline">Settings</Link> before sending.
          </Notice>
        ) : null}

        {active === "sms" ? (
          <SmsPreview text={shortText} organiser={config.hostName} recipients={audience.length} />
        ) : preview.html ? (
          <iframe
            title={`${CHANNEL_LABELS[active]} preview`}
            srcDoc={preview.html}
            sandbox=""
            className="block h-[26rem] w-full rounded-[24px] border bg-muted"
          />
        ) : (
          <div className="whitespace-pre-wrap break-words rounded-xl border-l-4 border-l-primary bg-muted/60 p-4 text-sm leading-relaxed">{preview.text}</div>
        )}

        {active === "sms" || active === "whatsapp" ? (
          <Field id="short-message" label="Short message" helper={`Used for SMS and WhatsApp. Placeholders: ${SHORT_PLACEHOLDERS.join(" ")}`}>
            <Textarea rows={4} maxLength={MAX_SHORT_MESSAGE} value={shortMessage} onChange={(e) => onChange("shortMessage", e.target.value)} />
          </Field>
        ) : null}
      </div>
    </section>
  )
}

function Notice({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">{children}</p>
}
