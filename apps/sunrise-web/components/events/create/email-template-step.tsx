"use client"

import { format } from "date-fns"
import { useBrand } from "@repo/ui/brand-provider"
import { DateTimeLocalPicker } from "@/components/ui/date-time-picker"
import { SunsetProductHint } from "@/components/sunset-product-hint"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import type { CreateEventForm } from "./types"

type Props = {
  value: CreateEventForm
  onChange: <K extends keyof CreateEventForm>(field: K, nextValue: CreateEventForm[K]) => void
}

export default function EmailTemplateStep({ value, onChange }: Props) {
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
        ? format(new Date(value.eventDate), "EEEE, MMMM do yyyy, h:mm a")
        : "TBA",
      eventLocation: value.location || "TBA",
      hostName: isSunset ? "The Family" : "Sunrise Team",
    })
    onChange("emailTemplate", html)
    if (!value.emailSubject) {
      onChange(
        "emailSubject",
        isSunset ? `Arrangements: ${value.title || "Memorial service"}` : `You're invited: ${value.title || "Your Event"}`,
      )
    }
  }

  return (
    <div className="grid gap-4">
      {!isSunset ? <SunsetProductHint /> : null}
      {isSunset ? (
        <p className="rounded-xl bg-primary/5 px-4 py-3 text-sm text-muted-foreground">
          Dignified memorial presets are shown here. Wording stays calm and measured, and you can edit every
          line before sending.
        </p>
      ) : null}
      <div className="grid gap-2">
        <Label>{isSunset ? "Memorial template preset" : "Email template preset"}</Label>
        <Select onValueChange={applyTemplate}>
          <SelectTrigger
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
      </div>
      <div className="grid gap-2">
        <Label htmlFor="email-subject">Email subject</Label>
        <Input
          id="email-subject"
          value={value.emailSubject}
          onChange={(event) => onChange("emailSubject", event.target.value)}
          placeholder={isSunset ? "Arrangements: Memorial service" : "You're invited to..."}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="email-template">Email HTML</Label>
        <Textarea
          id="email-template"
          value={value.emailTemplate}
          onChange={(event) => onChange("emailTemplate", event.target.value)}
          className="min-h-[260px] font-mono text-xs"
        />
      </div>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <div className="grid content-start gap-2">
          <Label>Send mode</Label>
          <Select
            value={value.sendOption}
            onValueChange={(nextValue: "now" | "schedule") => onChange("sendOption", nextValue)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="now">Send now</SelectItem>
              <SelectItem value="schedule">Schedule send</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {value.sendOption === "schedule" && (
          <div className="grid content-start gap-2">
            <Label htmlFor="scheduled-send">Scheduled send time</Label>
            <DateTimeLocalPicker
              id="scheduled-send"
              value={value.scheduledSendTime}
              onChange={(next) => onChange("scheduledSendTime", next)}
              allowClear
            />
          </div>
        )}
      </div>
    </div>
  )
}
