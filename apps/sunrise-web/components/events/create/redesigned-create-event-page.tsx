"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/use-toast"
import { useSupabase } from "@/components/providers/supabase-provider"
import EventDetailsStep from "./event-details-step"
import AudienceStep from "./audience-step"
import EmailTemplateStep from "./email-template-step"
import ReviewStep from "./review-step"
import type { AcceptedSuggestion, AudienceMember, ChannelConfig, ContactCategory, CreateEventForm } from "./types"
import { CHANNEL_LABELS } from "@/lib/channel-rates"
import { EVENT_CREATOR_COPY, shortDate } from "@/lib/event-creator-copy"
import { dispatchEventChannels } from "@/lib/event-dispatch"
import { useBrand } from "@repo/ui/brand-provider"
import { PageHeader } from "@/components/ui/page-header"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { ErrorState } from "@/components/ui/error-state"
import { FormSkeleton } from "@/components/ui/page-skeleton"
import {
  fetchAudienceChargePreview,
  formatSendConfirmCopy,
  type SendTokenCharge,
} from "@/lib/send-token-charge"

const sunriseSteps = ["Event details", "Audience", "Template & timing", "Review"]
const sunsetSteps = ["Memorial details", "Audience", "Template & timing", "Review"]

const defaultForm: CreateEventForm = {
  title: "",
  description: "",
  eventDate: "",
  location: "",
  categoryId: "all",
  emailSubject: "",
  emailTemplate: "",
  sendOption: "now",
  scheduledSendTime: "",
  channels: ["email"],
  templateKey: "",
  shortMessage: null,
}

export default function RedesignedCreateEventPage() {
  const router = useRouter()
  const { user } = useSupabase()
  const brand = useBrand()
  const isSunset = brand === "sunset"
  const [config, setConfig] = useState<ChannelConfig | null>(null)
  const [accepted, setAccepted] = useState<AcceptedSuggestion | null>(null)
  const creating = useRef(false)
  const steps = isSunset ? sunsetSteps : sunriseSteps
  const [step, setStep] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [categories, setCategories] = useState<ContactCategory[]>([])
  const [contacts, setContacts] = useState<AudienceMember[]>([])
  const [form, setForm] = useState<CreateEventForm>(defaultForm)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [confirmSend, setConfirmSend] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [contextLoading, setContextLoading] = useState(true)
  const [previewing, setPreviewing] = useState(false)
  const [sendCharge, setSendCharge] = useState<SendTokenCharge | null>(null)

  const loadData = async () => {
    setLoadError(null)
    setContextLoading(true)
    try {
      const [categoriesResponse, contactsResponse, configResponse] = await Promise.all([
        fetch("/api/contacts/categories", { cache: "no-store" }),
        fetch("/api/contacts", { cache: "no-store" }),
        fetch("/api/events/channel-config", { cache: "no-store" }),
      ])

      const categoriesPayload = await categoriesResponse.json()
      const contactsPayload = await contactsResponse.json()

      if (!categoriesResponse.ok || !contactsResponse.ok || !configResponse.ok) {
        throw new Error("Could not load contacts or categories")
      }

      setConfig(await configResponse.json())
      setCategories(Array.isArray(categoriesPayload) ? categoriesPayload : [])
      setContacts(Array.isArray(contactsPayload) ? contactsPayload : [])
    } catch (error) {
      console.error("Failed to load event form context:", error)
      setLoadError("Could not load contacts or categories.")
    } finally {
      setContextLoading(false)
    }
  }

  useEffect(() => {
    if (!user) {
      router.push("/login")
      return
    }

    void loadData()
  }, [router, user])

  // Mirrors getContactIdsForEventCategory on the server.
  const audience = useMemo(() => {
    if (form.categoryId === "all") return contacts
    const name = categories.find((c) => c.id === form.categoryId)?.name
    if (!name || name === "general") return contacts
    const assigned = contacts.filter((c) => (c.categories || []).some((category) => category.name === name))
    return assigned.length > 0 ? assigned : contacts.filter((c) => c.category === name)
  }, [contacts, categories, form.categoryId])
  const estimatedRecipients = audience.length

  const updateForm = <K extends keyof CreateEventForm>(field: K, nextValue: CreateEventForm[K]) => {
    if (field === "categoryId") setAccepted(null)
    setForm((prev) => ({ ...prev, [field]: nextValue }))
    setFieldErrors((prev) => {
      if (!prev[field as string]) return prev
      const next = { ...prev }
      delete next[field as string]
      return next
    })
  }

  const goTo = (next: number) => {
    setStep(next)
    window.scrollTo({ top: 0 })
  }

  const validateStep = () => {
    const nextErrors: Record<string, string> = {}
    const titleLabel = isSunset ? "notice title" : "event title"
    const dateLabel = isSunset ? "service date" : "event date"

    if (step === 0) {
      if (!form.title.trim()) nextErrors.title = `Please enter a ${titleLabel}.`
      if (!form.eventDate) nextErrors.eventDate = `Please choose a ${dateLabel} and time.`
    }

    if (step === 2) {
      if (form.channels.includes("email")) {
        if (!form.emailSubject.trim()) nextErrors.emailSubject = "Email subject is required."
        if (!form.emailTemplate.trim()) nextErrors.emailTemplate = "Email template is required."
      }
      if (config && !form.channels.some((c) => config.live.includes(c))) {
        nextErrors.channels = "The channels you picked are preview only. Add Email or another available channel."
      }
      for (const c of ["discord", "slack"] as const) {
        if (config && form.channels.includes(c) && !config.webhooks[c]) nextErrors.channels = `Add a ${CHANNEL_LABELS[c]} webhook in Settings or remove that channel.`
      }
      if (form.shortMessage !== null && !form.shortMessage.trim() && form.channels.some((c) => c === "sms" || c === "whatsapp")) {
        nextErrors.shortMessage = "Write a short message for SMS or WhatsApp."
      }
    }

    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      const firstId = Object.keys(nextErrors)[0]
      document.getElementById(firstId === "eventDate" ? "event-date" : firstId === "emailSubject" ? "email-subject" : firstId === "emailTemplate" ? "email-template" : firstId)?.focus()
      toast({
        title: "Missing details",
        description: Object.values(nextErrors)[0],
        variant: "destructive",
      })
      return false
    }
    return true
  }

  const createEvent = async () => {
    if (creating.current || !validateStep()) return
    if (form.sendOption === "now" && !confirmSend) {
      setPreviewing(true)
      try {
        const charge = await fetchAudienceChargePreview(form)
        setSendCharge(charge)
        setConfirmSend(true)
      } catch (error: any) {
        toast({
          title: "Could not preview this send",
          description: error.message || "Please try again.",
          variant: "destructive",
        })
      } finally {
        setPreviewing(false)
      }
      return
    }
    let created = false
    creating.current = true
    try {
      setIsSubmitting(true)
      const response = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })
      const payload = await response.json()
      if (!response.ok) {
        throw new Error(payload?.error || "Failed to create event")
      }
      created = true

      let summary = ""
      if (form.sendOption === "now") {
        summary = await dispatchEventChannels(payload.event.id, { expectedRound: 0 })
      }

      toast({
        title: isSunset ? "Memorial notice created" : "Event created",
        description:
          form.sendOption === "now"
            ? summary
            : isSunset
              ? "Memorial notice created successfully."
              : "Event created successfully.",
      })
      router.push("/dashboard/events")
    } catch (error: any) {
      if (created) {
        // The event exists, so retry from the list instead of creating a duplicate.
        toast({ title: "Saved, but sending didn't finish", description: error.message, variant: "destructive" })
        router.push("/dashboard/events")
        return
      }
      creating.current = false
      toast({
        title: isSunset ? "Could not create memorial notice" : "Could not create event",
        description: error.message || "Please try again.",
        variant: "destructive",
      })
    } finally {
      if (!created) setIsSubmitting(false)
      setConfirmSend(false)
    }
  }

  if (contextLoading || (!config && !loadError)) {
    return <FormSkeleton />
  }

  if (loadError) {
    return (
      <div className="container mx-auto max-w-4xl px-4 py-8">
        <ErrorState
          title="Could not load the create form"
          description={loadError}
          onRetry={() => void loadData()}
        />
      </div>
    )
  }

  return (
    <div className="container mx-auto max-w-4xl px-4 py-6 sm:py-8">
      <PageHeader
        title={isSunset ? "Create Memorial Notice" : "Create Event"}
        description={`Step ${step + 1} of ${steps.length}: ${steps[step]}`}
      />
      <div className="mb-4 grid grid-cols-4 gap-[5px]" aria-hidden>
        {steps.map((label, index) => (
          <span
            key={label}
            className={`h-[5px] rounded-full ${index <= step ? "bg-primary" : "bg-border"}`}
          />
        ))}
      </div>
      <Card className="max-sm:gap-4 max-sm:rounded-none max-sm:border-0 max-sm:bg-transparent max-sm:py-2 max-sm:shadow-none">
        <CardHeader className="max-sm:hidden">
          <CardTitle>{steps[step]}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6 max-sm:px-0">
          {step === 0 ? (
            <EventDetailsStep value={form} onChange={updateForm} errors={fieldErrors} accepted={accepted} onAccept={setAccepted} />
          ) : null}
          {step === 1 ? (
            <AudienceStep
              categories={categories}
              estimatedRecipients={estimatedRecipients}
              value={form}
              onChange={updateForm}
            />
          ) : null}
          {step === 2 && config ? (
            <EmailTemplateStep value={form} onChange={updateForm} errors={fieldErrors} audience={audience} config={config} />
          ) : null}
          {step === 3 ? <ReviewStep value={form} estimatedRecipients={estimatedRecipients} /> : null}

          <div className="flex items-center justify-between gap-3">
            <Button variant="outline" onClick={() => goTo(Math.max(0, step - 1))} disabled={step === 0 || isSubmitting}>
              Back
            </Button>
            {step < steps.length - 1 ? (
              <Button className="h-12 min-h-12 flex-1 whitespace-normal text-[15px] font-[650] sm:flex-none" onClick={() => validateStep() && goTo(step + 1)} disabled={isSubmitting}>
                {step === 0 && accepted
                  ? EVENT_CREATOR_COPY[brand].continueWith(shortDate(accepted.date))
                  : step === 2
                    ? "Review and send"
                    : "Next"}
              </Button>
            ) : (
              <Button className="h-12 min-h-12 flex-1 text-[15px] font-[650] sm:flex-none" onClick={createEvent} disabled={isSubmitting || previewing} loading={isSubmitting || previewing} variant="brand">
                {isSunset ? "Create Memorial Notice" : "Create Event"}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
      <ConfirmDialog
        open={confirmSend}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) setConfirmSend(false)
        }}
        title={isSunset ? "Create and send this notice?" : "Create and send this event?"}
        description={sendCharge ? formatSendConfirmCopy(sendCharge) : "Checking recipient counts…"}
        confirmLabel="Create and send"
        costly
        loading={isSubmitting}
        onConfirm={() => createEvent()}
      />
    </div>
  )
}

