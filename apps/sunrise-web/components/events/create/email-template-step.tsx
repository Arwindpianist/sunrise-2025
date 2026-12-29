"use client"

import { format } from "date-fns"
import { useState } from "react"
import { useBrand } from "@repo/ui/brand-provider"
import { DateTimeLocalPicker } from "@/components/ui/date-time-picker"
import { SunsetProductHint } from "@/components/sunset-product-hint"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { getEmailTemplateSet, getTemplatesByChannel } from "@/lib/template-registry"
import { cn } from "@/lib/utils"
import MessagePreviewSection from "./message-preview-section"
import type { AudienceMember, ChannelConfig, CreateEventForm } from "./types"

type Props = {
  value: CreateEventForm
  onChange: <K extends keyof CreateEventForm>(field: K, nextValue: CreateEventForm[K]) => void
  errors?: Record<string, string>
  audience: AudienceMember[]
  config: ChannelConfig
}

export default function EmailTemplateStep({ value, onChange, errors = {}, audience, config }: Props) {
  const brand = useBrand()
  const isSunset = brand === "sunset"
  const availableTemplates = getTemplatesByChannel("email", brand)
  const [htmlOpen, setHtmlOpen] = useState(false)

  const applyTemplate = (templateKey: string) => {
    const template = getEmailTemplateSet(brand).find((item) => item.key === templateKey)
    if (!template) return
    const html = template.template({
      eventTitle: value.title || (isSunset ? "Memorial Service" : "Your Event"),
      eventDescription: value.description,
      eventDate: value.eventDate
        ? (() => {
            const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value.eventDate)
            if (!match) return value.eventDate
            const [, y, m, d, hh, mm] = match
            return format(
              new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm)),
              "EEEE, MMMM do yyyy, h:mm a",
            )
          })()
        : "TBA",
      eventLocation: value.location || "TBA",
      hostName: isSunset ? "The Family" : "Sunrise Team",
    })
    onChange("emailTemplate", html)
    onChange("templateKey", templateKey)
    onChange("shortMessage", null)
    if (!value.emailSubject) {
      onChange(
        "emailSubject",
        isSunset ? `Arrangements: ${value.title || "Memorial service"}` : `You're invited: ${value.title || "Your Event"}`,
      )
    }
  }

  const invitationTitle = value.title.trim() || (isSunset ? "Memorial service" : "Your event")

  return (
    <div className="grid grid-cols-1 gap-4">
      {!isSunset ? <SunsetProductHint /> : null}
      {isSunset ? (
        <p className="rounded-xl bg-primary/5 px-4 py-3 text-sm text-muted-foreground">
          Dignified memorial presets are shown here. Wording stays calm and measured, and you can edit every
          line before sending.
        </p>
      ) : null}
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-foreground">
          {isSunset ? "Memorial template" : "Invitation template"}
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {availableTemplates.map((template) => {
            const selected = value.templateKey === template.key
            return (
              <button
                key={template.key}
                type="button"
                aria-pressed={selected}
                onClick={() => applyTemplate(template.key)}
                className={cn(
                  "rounded-[10px] bg-brand-soft p-4 text-left motion-safe:transition-shadow",
                  selected ? "ring-1 ring-primary" : "ring-1 ring-transparent hover:ring-border",
                )}
              >
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">{template.label}</p>
                <p className="mt-2 font-[Georgia,Lora,serif] text-[22px] leading-[1.15] text-foreground">
                  {invitationTitle}
                </p>
                <div className="my-3 h-px bg-border" />
                <p className="text-sm text-muted-foreground">
                  {value.location.trim() || (isSunset ? "Details shared with the family" : "Date and place on the invitation")}
                </p>
              </button>
            )
          })}
        </div>
        {errors.templateKey ? <p className="text-sm text-destructive">{errors.templateKey}</p> : null}
      </fieldset>
      {value.channels.includes("email") ? (
      <>
      <Field id="email-subject" label="Email subject" required error={errors.emailSubject}>
        <Input
          value={value.emailSubject}
          onChange={(event) => onChange("emailSubject", event.target.value)}
          placeholder={isSunset ? "Arrangements: Memorial service" : "You're invited to..."}
        />
      </Field>
      <details
        className="rounded-[10px] border border-border bg-card p-3"
        open={htmlOpen}
        onToggle={(event) => setHtmlOpen((event.currentTarget as HTMLDetailsElement).open)}
      >
        <summary className="cursor-pointer text-sm font-medium text-foreground">Edit HTML</summary>
        <div className="mt-3">
          <Field id="email-template" label="Email HTML" required error={errors.emailTemplate}>
            <Textarea
              value={value.emailTemplate}
              onChange={(event) => onChange("emailTemplate", event.target.value)}
              className="h-40 min-h-40 font-mono text-xs [field-sizing:fixed]"
            />
          </Field>
        </div>
      </details>
      </>
      ) : null}
      <div className="border-y py-5">
        <MessagePreviewSection value={value} onChange={onChange} audience={audience} config={config} />
      </div>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <Field id="event-send-mode" label="Send mode">
          <Select
            value={value.sendOption}
            onValueChange={(nextValue: "now" | "schedule") => onChange("sendOption", nextValue)}
          >
            <SelectTrigger id="event-send-mode">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="now">Send now</SelectItem>
              <SelectItem value="schedule">Schedule send</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        {value.sendOption === "schedule" && (
          <Field id="scheduled-send" label="Scheduled send time">
            <DateTimeLocalPicker
              value={value.scheduledSendTime}
              onChange={(next) => onChange("scheduledSendTime", next)}
              allowClear
            />
          </Field>
        )}
      </div>
    </div>
  )
}
