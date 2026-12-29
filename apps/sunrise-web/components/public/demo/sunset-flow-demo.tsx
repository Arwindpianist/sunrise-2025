"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Flower2 } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { toast } from "@/components/ui/use-toast"
import { cn } from "@/lib/utils"
import EventDetailsStep from "@/components/events/create/event-details-step"
import AudienceStep from "@/components/events/create/audience-step"
import EmailTemplateStep from "@/components/events/create/email-template-step"
import ReviewStep from "@/components/events/create/review-step"
import type { AcceptedSuggestion, AudienceMember, ChannelConfig, CreateEventForm } from "@/components/events/create/types"
import { MEMORIAL_DEMO_CONTACTS } from "@repo/marketing"
import { SUNSET_DEMO_CATEGORIES, countSunsetDemoRecipients } from "@/lib/sunset-demo-data"
import { format } from "date-fns"
import { memorialEmailTemplates } from "@/components/memorial-email-templates"
import { wrapSunsetEmailPreview } from "@repo/marketing/memorial-preview-html"

const steps = ["Memorial details", "Audience", "Template & timing", "Review"]

function defaultDatetimeLocal() {
  const d = new Date()
  d.setDate(d.getDate() + 14)
  d.setHours(11, 0, 0, 0)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function formatDatetimeLocal(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value)
  if (!match) return value
  const [, y, m, d, hh, mm] = match
  const local = new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm))
  return format(local, "EEEE, MMMM do yyyy, h:mm a")
}

function buildDemoTemplate(title: string, description: string, eventDate: string, location: string) {
  const service = memorialEmailTemplates.find((template) => template.key === "service")
  return (
    service?.template({
      eventTitle: title,
      eventDescription: description,
      eventDate: formatDatetimeLocal(eventDate),
      eventLocation: location,
      hostName: "The Family",
      customMessage: description,
    }) ?? ""
  )
}

function initialDemoForm(): CreateEventForm {
  const eventDate = defaultDatetimeLocal()
  const title = "Celebration of life - Eleanor Hart"
  const description = "A quiet service followed by light refreshments. All who knew Eleanor are welcome."
  const location = "St. Andrew's Chapel"

  return {
    title,
    description,
    eventDate,
    location,
    categoryId: "all",
    emailSubject: `Arrangements: ${title}`,
    emailTemplate: buildDemoTemplate(title, description, eventDate, location),
    sendOption: "schedule",
    scheduledSendTime: "",
    channels: ["email"],
    templateKey: "service",
    shortMessage: null,
  }
}

const DEMO_CONFIG: ChannelConfig = {
  tier: "pro",
  live: ["email"],
  hostName: "The Family",
  webhooks: { discord: false, slack: false },
}

function demoAudience(categoryId: string): AudienceMember[] {
  const contacts =
    categoryId === "all"
      ? MEMORIAL_DEMO_CONTACTS
      : MEMORIAL_DEMO_CONTACTS.filter((contact) => contact.categoryIds.includes(categoryId))
  return contacts.map((contact) => {
    const [first, ...rest] = contact.name.split(" ")
    return { id: contact.id, first_name: first, last_name: rest.join(" ") || null, email: contact.email }
  })
}

type Props = {
  compact?: boolean
  className?: string
}

export default function SunsetFlowDemo({ compact, className }: Props) {
  const [step, setStep] = useState(0)
  const [form, setForm] = useState<CreateEventForm>(initialDemoForm)
  const [accepted, setAccepted] = useState<AcceptedSuggestion | null>(null)

  const estimatedRecipients = useMemo(() => countSunsetDemoRecipients(form.categoryId), [form.categoryId])
  const audience = useMemo(() => demoAudience(form.categoryId), [form.categoryId])

  const updateForm = <K extends keyof CreateEventForm>(field: K, nextValue: CreateEventForm[K]) => {
    if (field === "categoryId") setAccepted(null)
    setForm((prev) => {
      const next = { ...prev, [field]: nextValue }
      if (field === "title" || field === "description" || field === "eventDate" || field === "location") {
        next.emailTemplate = buildDemoTemplate(next.title, next.description, next.eventDate, next.location)
        if (field === "title") {
          next.emailSubject = `Arrangements: ${String(nextValue)}`
        }
      }
      return next
    })
  }

  const progress = ((step + 1) / steps.length) * 100

  const validateStep = () => {
    if (step === 0 && (!form.title || !form.eventDate)) {
      toast({
        title: "Missing details",
        description: "Add an occasion title and date; same checks as the live builder.",
        variant: "destructive",
      })
      return false
    }
    if (step === 2 && (!form.emailSubject || !form.emailTemplate)) {
      toast({
        title: "Template required",
        description: "Choose a memorial template and confirm the subject line.",
        variant: "destructive",
      })
      return false
    }
    return true
  }

  const finishDemo = () => {
    toast({
      title: "Demo complete",
      description: "Nothing was sent. Create a free account to send real notices.",
    })
  }

  return (
    <Card className={cn("border-border shadow-sm", className)}>
      <CardHeader className="space-y-3 pb-2">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-xl">
              {compact ? "Try the memorial builder" : "Interactive memorial builder"}
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Step {step + 1} of {steps.length}: {steps[step]}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Flower2 className="h-4 w-4 shrink-0 text-primary" />
            <span>Demo: no messages sent</span>
          </div>
        </div>
        <Progress value={progress} className="h-2 motion-safe:transition-all motion-safe:duration-500 motion-safe:ease-out" />
        <div className="flex flex-wrap gap-2">
          {steps.map((label, i) => (
            <button
              key={label}
              type="button"
              className={cn(
                "rounded-full px-3 py-1 text-xs motion-safe:transition-all motion-safe:duration-300 motion-safe:ease-out",
                i === step
                  ? "scale-[1.02] bg-primary/15 font-semibold text-primary shadow-sm ring-1 ring-primary/25"
                  : "bg-muted/60 text-muted-foreground hover:scale-[1.01] hover:bg-muted",
              )}
              onClick={() => setStep(i)}
            >
              {i + 1}. {label}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className={cn("space-y-6", compact && "[&_textarea]:min-h-[160px] [&_textarea]:text-[11px]")}>
        <div className="grid gap-6 lg:grid-cols-[1fr_minmax(0,340px)]">
          <div
            key={step}
            className="space-y-6 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-2 motion-safe:duration-400 motion-safe:ease-out"
          >
            {step === 0 ? (
              <EventDetailsStep value={form} onChange={updateForm} accepted={accepted} onAccept={setAccepted} demo />
            ) : null}
            {step === 1 ? (
              <AudienceStep
                categories={SUNSET_DEMO_CATEGORIES}
                estimatedRecipients={estimatedRecipients}
                value={form}
                onChange={updateForm}
              />
            ) : null}
            {step === 2 ? (
              <EmailTemplateStep value={form} onChange={updateForm} audience={audience} config={DEMO_CONFIG} />
            ) : null}
            {step === 3 ? <ReviewStep value={form} estimatedRecipients={estimatedRecipients} demo /> : null}
          </div>

          {step === 2 && form.emailTemplate ? (
            <div className="space-y-2 lg:sticky lg:top-24 lg:self-start">
              <p className="text-sm font-medium text-foreground">Live HTML preview</p>
              <div className="relative mx-auto w-full max-w-[min(100%,420px)] overflow-hidden rounded-2xl border border-border bg-card shadow-inner">
                <iframe
                  title="Email preview"
                  className="block h-[clamp(220px,36svh,340px)] w-full max-h-[min(52svh,380px)] border-0 bg-transparent sm:h-[clamp(240px,34svh,360px)]"
                  srcDoc={wrapSunsetEmailPreview(form.emailTemplate, form.emailSubject)}
                  sandbox="allow-same-origin"
                  scrolling="no"
                />
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Button variant="outline" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
            Back
          </Button>
          <div className="flex flex-wrap gap-2">
            {step < steps.length - 1 ? (
              <Button onClick={() => validateStep() && setStep((s) => s + 1)}>Next</Button>
            ) : (
              <Button onClick={finishDemo}>Finish demo</Button>
            )}
            {!compact ? (
              <Button type="button" variant="ghost" asChild>
                <Link href="/register">Sign up to send for real</Link>
              </Button>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
