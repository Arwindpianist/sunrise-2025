"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/use-toast"
import { useSupabase } from "@/components/providers/supabase-provider"
import EventDetailsStep from "./event-details-step"
import AudienceStep from "./audience-step"
import EmailTemplateStep from "./email-template-step"
import ReviewStep from "./review-step"
import type { ContactCategory, CreateEventForm } from "./types"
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
}

type Contact = {
  id: string
  categories?: Array<{ id: string; name: string }>
}

export default function RedesignedCreateEventPage() {
  const router = useRouter()
  const { user } = useSupabase()
  const isSunset = useBrand() === "sunset"
  const steps = isSunset ? sunsetSteps : sunriseSteps
  const [step, setStep] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [categories, setCategories] = useState<ContactCategory[]>([])
  const [contacts, setContacts] = useState<Contact[]>([])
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
      const [categoriesResponse, contactsResponse] = await Promise.all([
        fetch("/api/contacts/categories", { cache: "no-store" }),
        fetch("/api/contacts", { cache: "no-store" }),
      ])

      const categoriesPayload = await categoriesResponse.json()
      const contactsPayload = await contactsResponse.json()

      if (!categoriesResponse.ok || !contactsResponse.ok) {
        throw new Error("Could not load contacts or categories")
      }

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

  const estimatedRecipients = useMemo(() => {
    if (form.categoryId === "all") return contacts.length
    return contacts.filter((contact) =>
      (contact.categories || []).some((category) => category.id === form.categoryId),
    ).length
  }, [contacts, form.categoryId])

  const updateForm = <K extends keyof CreateEventForm>(field: K, nextValue: CreateEventForm[K]) => {
    setForm((prev) => ({ ...prev, [field]: nextValue }))
    setFieldErrors((prev) => {
      if (!prev[field as string]) return prev
      const next = { ...prev }
      delete next[field as string]
      return next
    })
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
      if (!form.emailSubject.trim()) nextErrors.emailSubject = "Email subject is required."
      if (!form.emailTemplate.trim()) nextErrors.emailTemplate = "Email template is required."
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
    if (!validateStep()) return
    if (form.sendOption === "now" && !confirmSend) {
      setPreviewing(true)
      try {
        const charge = await fetchAudienceChargePreview(form.categoryId)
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

      if (form.sendOption === "now") {
        await dispatchEventChannels(payload.event.id, { sendEmail: true })
      }

      toast({
        title: isSunset ? "Memorial notice created" : "Event created",
        description:
          form.sendOption === "now"
            ? isSunset
              ? "Memorial notice created and sending started."
              : "Event created and sending started."
            : isSunset
              ? "Memorial notice created successfully."
              : "Event created successfully.",
      })
      router.push("/dashboard/events")
    } catch (error: any) {
      toast({
        title: isSunset ? "Could not create memorial notice" : "Could not create event",
        description: error.message || "Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
      setConfirmSend(false)
    }
  }

  if (contextLoading) {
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
    <div className="container mx-auto max-w-4xl px-4 py-8">
      <PageHeader
        title={isSunset ? "Create Memorial Notice" : "Create Event"}
        description={`Step ${step + 1} of ${steps.length}: ${steps[step]}`}
      />
      <Card>
        <CardHeader>
          <CardTitle>{steps[step]}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {step === 0 ? (
            <EventDetailsStep value={form} onChange={updateForm} errors={fieldErrors} />
          ) : null}
          {step === 1 ? (
            <AudienceStep
              categories={categories}
              estimatedRecipients={estimatedRecipients}
              value={form}
              onChange={updateForm}
            />
          ) : null}
          {step === 2 ? (
            <EmailTemplateStep value={form} onChange={updateForm} errors={fieldErrors} />
          ) : null}
          {step === 3 ? <ReviewStep value={form} estimatedRecipients={estimatedRecipients} /> : null}

          <div className="flex items-center justify-between">
            <Button variant="outline" onClick={() => setStep((prev) => Math.max(0, prev - 1))} disabled={step === 0 || isSubmitting}>
              Back
            </Button>
            {step < steps.length - 1 ? (
              <Button onClick={() => validateStep() && setStep((prev) => prev + 1)} disabled={isSubmitting}>
                Next
              </Button>
            ) : (
              <Button onClick={createEvent} disabled={isSubmitting || previewing} loading={isSubmitting || previewing} variant="brand">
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

