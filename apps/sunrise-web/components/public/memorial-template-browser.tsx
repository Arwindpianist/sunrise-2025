"use client"

import { useMemo, useState, type ComponentType, type SVGProps } from "react"
import Link from "next/link"
import { ArrowRight, Mail, MessageCircle, Send } from "lucide-react"
import { SlackIcon } from "@/components/events/create/channel-icons"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { memorialEmailTemplates, type MemorialEmailTemplateVars } from "@/components/memorial-email-templates"
import { memorialTelegramTemplates } from "@/components/memorial-telegram-templates"
import { memorialDiscordTemplates } from "@/components/memorial-discord-templates"
import { memorialSlackTemplates } from "@/components/memorial-slack-templates"
import { cn } from "@/lib/utils"
import type { TemplateChannel } from "@/lib/template-registry"

const SAMPLE_VARS: MemorialEmailTemplateVars = {
  firstName: "Aunt Rose",
  honoreeName: "Eleanor Hart",
  eventTitle: "Memorial Service for Eleanor Hart",
  eventDescription:
    "Service details, livestream link, and reception to follow. In lieu of flowers, donations to the Hart Family Fund are welcome.",
  eventDate: "Saturday, 14 June, 11:00 AM",
  eventLocation: "St. Mary's Chapel",
  hostName: "The Hart Family",
  customMessage: "Thank you for your kindness, your presence, and your messages of support.",
}

const CHANNELS: { key: TemplateChannel; label: string; icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { key: "email", label: "Email", icon: Mail },
  { key: "telegram", label: "Telegram", icon: Send },
  { key: "discord", label: "Discord", icon: MessageCircle },
  { key: "slack", label: "Slack", icon: SlackIcon },
]

const SETS = {
  email: memorialEmailTemplates,
  telegram: memorialTelegramTemplates,
  discord: memorialDiscordTemplates,
  slack: memorialSlackTemplates,
} as const

function hex(color?: number) {
  return `#${(color ?? 0x6272a4).toString(16).padStart(6, "0")}`
}

function SlackPreview({ templateKey }: { templateKey: string }) {
  const def = memorialSlackTemplates.find((t) => t.key === templateKey) ?? memorialSlackTemplates[0]
  const message = def.template({
    firstName: SAMPLE_VARS.firstName || "Guest",
    eventTitle: SAMPLE_VARS.eventTitle || "Memorial service",
    eventDescription: SAMPLE_VARS.eventDescription || "",
    eventDate: SAMPLE_VARS.eventDate || "",
    eventLocation: SAMPLE_VARS.eventLocation || "",
    hostName: SAMPLE_VARS.hostName || "The Family",
    customMessage: SAMPLE_VARS.customMessage || "",
    honoreeName: SAMPLE_VARS.honoreeName,
  })

  return (
    <div className="space-y-3 rounded-xl border border-border bg-background p-5">
      {(message.blocks ?? []).map((block, index) => {
        if (block.type === "header") {
          return (
            <p key={index} className="text-base font-semibold text-foreground">
              {block.text?.text}
            </p>
          )
        }
        if (block.type === "divider") return <hr key={index} className="border-border" />
        if (block.fields) {
          return (
            <div key={index} className="grid gap-3 sm:grid-cols-2">
              {block.fields.map((field, fieldIndex) => (
                <p key={fieldIndex} className="whitespace-pre-line text-sm text-muted-foreground">
                  {field.text.replace(/\*/g, "")}
                </p>
              ))}
            </div>
          )
        }
        if (block.text) {
          return (
            <p key={index} className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {block.text.text.replace(/\*/g, "")}
            </p>
          )
        }
        if (block.elements) {
          return (
            <p key={index} className="text-xs text-muted-foreground">
              {block.elements.map((el: { text?: string }) => el.text ?? "").join(" ")}
            </p>
          )
        }
        return null
      })}
    </div>
  )
}

function DiscordPreview({ templateKey }: { templateKey: string }) {
  const def = memorialDiscordTemplates.find((t) => t.key === templateKey) ?? memorialDiscordTemplates[0]
  const embed = def.template({ ...SAMPLE_VARS }).embeds[0]

  return (
    <div
      className="rounded-xl border border-border bg-background p-5"
      style={{ borderLeft: `4px solid ${hex(embed.color)}` }}
    >
      <p className="font-semibold text-foreground">{embed.title}</p>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{embed.description}</p>
      {embed.fields?.length ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {embed.fields.map((field) => (
            <div key={field.name}>
              <p className="text-xs font-semibold uppercase tracking-wide text-foreground">{field.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">{field.value}</p>
            </div>
          ))}
        </div>
      ) : null}
      {embed.footer ? <p className="mt-4 text-xs text-muted-foreground">{embed.footer.text}</p> : null}
    </div>
  )
}

export default function MemorialTemplateBrowser() {
  const [channel, setChannel] = useState<TemplateChannel>("email")
  const [templateKey, setTemplateKey] = useState("service")

  const templates = SETS[channel]

  const preview = useMemo(() => {
    if (channel === "email") {
      const def = memorialEmailTemplates.find((t) => t.key === templateKey) ?? memorialEmailTemplates[0]
      return (
        <div
          className="overflow-hidden rounded-xl border border-border [&>div]:!max-w-none"
          dangerouslySetInnerHTML={{ __html: def.template({ ...SAMPLE_VARS }) }}
        />
      )
    }
    if (channel === "telegram") {
      const def = memorialTelegramTemplates.find((t) => t.key === templateKey) ?? memorialTelegramTemplates[0]
      const html = def.template({ ...SAMPLE_VARS }).replace(/\n/g, "<br/>")
      return (
        <div
          className="rounded-xl border border-border bg-background p-5 text-sm leading-relaxed text-foreground"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      )
    }
    if (channel === "discord") return <DiscordPreview templateKey={templateKey} />
    return <SlackPreview templateKey={templateKey} />
  }, [channel, templateKey])

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <div className="space-y-5">
        <div className="grid gap-2">
          <Label>Channel</Label>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
            {CHANNELS.map(({ key, label, icon: Icon }) => (
              <Button
                key={key}
                type="button"
                variant={channel === key ? "default" : "outline"}
                className="justify-start"
                onClick={() => {
                  setChannel(key)
                  setTemplateKey(SETS[key][0].key)
                }}
              >
                <Icon className="mr-2 h-4 w-4" />
                {label}
              </Button>
            ))}
          </div>
        </div>
        <div className="grid gap-2">
          <Label>Memorial preset</Label>
          <Select value={templateKey} onValueChange={setTemplateKey}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {templates.map((template) => (
                <SelectItem key={template.key} value={template.key}>
                  {template.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Sample shown for Eleanor Hart. In your workspace the same preset fills in your service title, date,
          location, and family name, and every line stays editable before sending.
        </p>
        <Button asChild className="w-full sm:w-auto">
          <Link href="/dashboard/events/create">
            Use this preset
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      </div>
      <div className={cn("min-w-0")}>{preview}</div>
    </div>
  )
}
