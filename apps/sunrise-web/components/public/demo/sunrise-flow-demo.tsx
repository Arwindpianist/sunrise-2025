"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Sparkles } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/use-toast"
import { cn } from "@/lib/utils"
import EventDetailsStep from "@/components/events/create/event-details-step"
import AudienceStep from "@/components/events/create/audience-step"
import EmailTemplateStep from "@/components/events/create/email-template-step"
import ReviewStep from "@/components/events/create/review-step"
import type { AcceptedSuggestion, AudienceMember, ChannelConfig, CreateEventForm } from "@/components/events/create/types"
import { DEMO_CATEGORIES, DEMO_CONTACTS, countDemoRecipients } from "@/lib/sunrise-demo-data"
import { format } from "date-fns"
import { emailTemplates } from "@/components/email-templates"
import { wrapEmailHtmlForPreview } from "@/components/public/demo/sample-preview-html"

const steps = ["Event details", "Audience", "Template & timing", "Review"]

function defaultDatetimeLocal() {
  const d = new Date()
  d.setDate(d.getDate() + 14)
  d.setHours(17, 0, 0, 0)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Parse `datetime-local` as local wall time (avoids UTC shift from bare Date(string)). */
function formatDatetimeLocal(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value)
  if (!match) return value
  const [, y, m, d, hh, mm] = match
  const local = new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm))
  return format(local, "EEEE, MMMM do yyyy, h:mm a")
}

function buildDemoTemplate(title: string, description: string, eventDate: string, location: string) {
  const generic = emailTemplates.find((t) => t.key === "generic")
  return (
    generic?.template({
      eventTitle: title,
      eventDescription: description,
      eventDate: formatDatetimeLocal(eventDate),
      eventLocation: location,
      hostName: "Sunrise Team",
      customMessage: description,
    }) ?? ""
  )
}

function initialDemoForm(): CreateEventForm {
  const eventDate = defaultDatetimeLocal()
  const title = "Summer Garden Party"
  const description = "Bring a dish to share; casual attire, kids welcome."
  const location = "Community hall / map link in confirmation"

  return {
    title,
    description,
    eventDate,
    location,
    categoryId: "all",
    emailSubject: `You're invited: ${title}`,
    emailTemplate: buildDemoTemplate(title, description, eventDate, location),
    sendOption: "now",
    scheduledSendTime: "",
    channels: ["email"],
    templateKey: "generic",
    shortMessage: null,
  }
}

const DEMO_CONFIG: ChannelConfig = {
  tier: "pro",
  live: ["email"],
  hostName: "Sunrise Team",
  webhooks: { discord: false, slack: false },
}

function demoAudience(categoryId: string): AudienceMember[] {
  const contacts = categoryId === "all" ? DEMO_CONTACTS : DEMO_CONTACTS.filter((contact) => contact.categoryIds.includes(categoryId))
  return contacts.map((contact) => {
    const [first, ...rest] = contact.name.split(" ")
    return { id: contact.id, first_name: first, last_name: rest.join(" ") || null, email: contact.email }
  })
}

type Props = {
  compact?: boolean
  className?: string
}

export default function SunriseFlowDemo({ compact, className }: Props) {
  const [step, setStep] = useState(0)
  const [form, setForm] = useState<CreateEventForm>(initialDemoForm)
  const [accepted, setAccepted] = useState<AcceptedSuggestion | null>(null)

  const estimatedRecipients = useMemo(() => countDemoRecipients(form.categoryId), [form.categoryId])
  const audience = useMemo(() => demoAudience(form.categoryId), [form.categoryId])

  const updateForm = <K extends keyof CreateEventForm>(field: K, nextValue: CreateEventForm[K]) => {
    if (field === "categoryId") setAccepted(null)
    setForm((prev) => {
      const next = { ...prev, [field]: nextValue }
      if (field === "title" || field === "description" || field === "eventDate" || field === "location") {
        next.emailTemplate = buildDemoTemplate(
          next.title,
          next.description,
          next.eventDate,
          next.location,
        )
        if (field === "title") {
          next.emailSubject = `You're invited: ${String(nextValue)}`
        }
      }
      return next
    })
  }

  const validateStep = () => {
    if (step === 0 && (!form.title || !form.eventDate)) {
      toast({
        title: "Missing details",
        description: "Add an event title and date; same checks as the live builder.",
        variant: "destructive",
      })
      return false
    }
    if (step === 2 && (!form.emailSubject || !form.emailTemplate)) {
      toast({
        title: "Template required",
        description: "Choose a template preset and confirm subject line to mirror production.",
        variant: "destructive",
      })
      return false
    }
    return true
  }

  const finishDemo = () => {
    toast({
      title: "Demo complete",
      description: "Nothing was sent. Create a free account to run this flow for real.",
    })
  }

  return (
    <Card className={cn("border-border shadow-[var(--shadow-card)]", className)}>
      <CardHeader className="space-y-3 pb-2">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-[16px] font-[650] tracking-[-0.01em]">
              {compact ? "Try the event builder" : "Interactive event builder"}
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Step {step + 1} of {steps.length}: {steps[step]}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Sparkles className="h-4 w-4 shrink-0 text-primary" />
            <span>Demo: no emails sent</span>
          </div>
        </div>
        <div
          className="grid grid-cols-4 gap-[5px]"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={steps.length}
          aria-valuenow={step + 1}
          aria-label={`Step ${step + 1} of ${steps.length}: ${steps[step]}`}
        >
          {steps.map((label, index) => (
            <button
              key={label}
              type="button"
              aria-label={`Go to ${label}`}
              className="flex h-11 min-h-11 items-center"
              onClick={() => setStep(index)}
            >
              <span
                className={`demo-step-bar block h-[5px] w-full rounded-full ${index <= step ? "bg-primary" : "bg-border"}`}
              />
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent
        className={cn(
          "space-y-6",
          compact && "[&_textarea]:min-h-[160px] [&_textarea]:text-[11px]",
        )}
      >
        <div className="grid gap-6 lg:grid-cols-[1fr_minmax(0,340px)]">
          <div
            key={step}
            className="space-y-6 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-2 motion-safe:duration-400 motion-safe:ease-out"
          >
            {step === 0 ? <EventDetailsStep value={form} onChange={updateForm} accepted={accepted} onAccept={setAccepted} demo /> : null}
            {step === 1 ? (
              <AudienceStep
                categories={DEMO_CATEGORIES}
                estimatedRecipients={estimatedRecipients}
                value={form}
                onChange={updateForm}
              />
            ) : null}
            {step === 2 ? <EmailTemplateStep value={form} onChange={updateForm} audience={audience} config={DEMO_CONFIG} /> : null}
            {step === 3 ? <ReviewStep value={form} estimatedRecipients={estimatedRecipients} demo /> : null}
          </div>

          {step === 2 && form.emailTemplate ? (
            <div className="space-y-2 lg:sticky lg:top-24 lg:self-start motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-right-2 motion-safe:duration-400">
              <p className="text-sm font-medium text-foreground">Live HTML preview</p>
              <div className="relative mx-auto w-full max-w-[min(100%,420px)] overflow-hidden rounded-2xl border border-border bg-card shadow-inner motion-safe:transition-[box-shadow] motion-safe:duration-300">
                <iframe
                  title="Email preview"
                  className="block h-[clamp(220px,36svh,340px)] w-full max-h-[min(52svh,380px)] border-0 bg-transparent sm:h-[clamp(240px,34svh,360px)]"
                  srcDoc={wrapEmailHtmlForPreview(form.emailTemplate)}
                  sandbox="allow-same-origin"
                  scrolling="no"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Edit the HTML or pick another preset; preview updates from your template content.
              </p>
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Button variant="outline" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
            Back
          </Button>
          <div className="flex flex-wrap gap-2">
            {step < steps.length - 1 ? (
              <Button
                className="bg-primary text-primary-foreground hover:bg-[var(--color-primary-hover)]"
                onClick={() => validateStep() && setStep((s) => s + 1)}
              >
                Next
              </Button>
            ) : (
              <Button
                className="bg-primary text-primary-foreground hover:bg-[var(--color-primary-hover)]"
                onClick={finishDemo}
              >
                Finish demo
              </Button>
            )}
            {!compact ? (
              <Button type="button" variant="ghost" asChild>
                <Link href="/register">Sign up to send for real</Link>
              </Button>
            ) : null}
          </div>
        </div>

        {compact ? (
          <p className="text-center text-sm text-muted-foreground">
            Want every control in one place?{" "}
            <Link href="/playground" className="font-semibold text-primary underline underline-offset-2">
              Open the full playground
            </Link>
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}
