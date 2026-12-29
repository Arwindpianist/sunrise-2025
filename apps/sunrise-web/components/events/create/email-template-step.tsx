"use client"

import { format } from "date-fns"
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

  return (
    <div className="grid grid-cols-1 gap-4">
      {!isSunset ? <SunsetProductHint /> : null}
      {isSunset ? (
        <p className="rounded-xl bg-primary/5 px-4 py-3 text-sm text-muted-foreground">
          Dignified memorial presets are shown here. Wording stays calm and measured, and you can edit every
          line before sending.
        </p>
      ) : null}
      <Field id="event-template-preset" label={isSunset ? "Memorial template preset" : "Template preset"}>
        <Select value={value.templateKey} onValueChange={applyTemplate}>
          <SelectTrigger
            id="event-template-preset"
            className={cn(
              "motion-safe:transition-all motion-safe:duration-200",
              !isSunset && "hover:border-orange-200 focus-visible:ring-orange-500/30",
            )}
          >
            <SelectValue placeholder="Choose a base template" />
          </SelectTrigger>
          <SelectContent>
            {availableTemplates.map((template) => (
              <SelectItem key={template.key} value={template.key}>
                {template.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      {value.channels.includes("email") ? (
      <>
      <Field id="email-subject" label="Email subject" required error={errors.emailSubject}>
        <Input
          value={value.emailSubject}
          onChange={(event) => onChange("emailSubject", event.target.value)}
          placeholder={isSunset ? "Arrangements: Memorial service" : "You're invited to..."}
        />
      </Field>
      <Field id="email-template" label="Email HTML" required error={errors.emailTemplate}>
        <Textarea
          value={value.emailTemplate}
          onChange={(event) => onChange("emailTemplate", event.target.value)}
          className="h-40 min-h-40 font-mono text-xs [field-sizing:fixed]"
        />
      </Field>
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
