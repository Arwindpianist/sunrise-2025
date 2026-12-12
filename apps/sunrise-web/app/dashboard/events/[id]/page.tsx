"use client"

import { useEffect, useState, use } from "react"
import { useRouter } from "next/navigation"
import { useSupabase } from "@/components/providers/supabase-provider"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "@/components/ui/use-toast"
import { format, isValid } from "date-fns"
import { ArrowLeft, Send, Trash2, RotateCcw } from "lucide-react"
import EmailTemplatePreview from "@/components/email-template-preview"
import { dispatchEventChannels } from "@/lib/event-dispatch"
import { useBrand } from "@repo/ui/brand-provider"
import { PageHeader } from "@/components/ui/page-header"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { DetailSkeleton } from "@/components/ui/page-skeleton"
import { ErrorState } from "@/components/ui/error-state"
import { fetchSendChargePreview, formatSendConfirmCopy } from "@/lib/send-token-charge"

interface Event {
  id: string
  title: string
  description: string
  event_date: string
  location: string
  status: "draft" | "scheduled" | "sent" | "cancelled"
  email_subject: string
  email_template: string
  telegram_template: string | null
  discord_template: string | null
  slack_template: string | null
  send_email: boolean
  send_telegram: boolean
  send_discord: boolean
  send_slack: boolean
  scheduled_send_time: string | null
  created_at: string
  category?: string
}

const formatDate = (dateString: string | null, formatStr: string) => {
  if (!dateString) return "Not scheduled"
  const date = new Date(dateString)
  return isValid(date) ? format(date, formatStr) : "Invalid date"
}

export default function EventDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const brand = useBrand()
  const { supabase } = useSupabase()
  const [event, setEvent] = useState<Event | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [isSendingAgain, setIsSendingAgain] = useState(false)
  const [pendingAction, setPendingAction] = useState<"delete" | "send" | "sendAgain" | null>(null)
  const [confirmCopy, setConfirmCopy] = useState("")
  const [confirmLoading, setConfirmLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    fetchEvent()
  }, [id])

  const fetchEvent = async () => {
    try {
      setLoadError(null)
      if (!id || id === "new" || id === "create") {
        router.replace("/dashboard/events/create")
        return
      }

      const res = await fetch(`/api/events/${id}`, { credentials: "include" })
      if (res.status === 401) {
        router.push("/login")
        return
      }
      if (res.status === 404) {
        router.replace("/dashboard/events")
        return
      }
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}))
        throw new Error(payload?.error || "Failed to fetch event")
      }
      const data = await res.json()

      if (!data) {
        throw new Error("Event not found")
      }

      // Debug log to see raw date values
      console.log("Raw event dates:", {
        event_date: data.event_date,
        scheduled_send_time: data.scheduled_send_time,
        created_at: data.created_at
      })

      setEvent(data)
    } catch (error: any) {
      console.error("Error fetching event:", error)
      setLoadError(error.message || "Failed to fetch event")
      toast({
        title: "Error",
        description: error.message || "Failed to fetch event",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleSendMessages = async () => {
    try {
      setIsSending(true)

      const { data: { session } } = await supabase.auth.getSession()

      if (!session) {
        throw new Error("Not authenticated")
      }

      // Get contacts for the event based on the event's category
      let contactsQuery = supabase
        .from("contacts")
        .select("*")
        .eq("user_id", session.user.id)

      // Filter by category if event has a category (no category means "all")
      // Note: "general" category means "all contacts", so don't filter
      if (event && event.category && event.category !== "general") {
        contactsQuery = contactsQuery.eq("category", event.category)
      }

      const { data: contacts, error: contactsError } = await contactsQuery

      console.log("Event category:", event?.category)
      console.log("Found contacts:", contacts?.length || 0)
      console.log("Contact categories:", contacts?.map(c => c.category))

      if (contactsError) {
        throw contactsError
      }

      // Check if event contacts already exist
      const { data: existingEventContacts, error: existingError } = await supabase
        .from("event_contacts")
        .select("contact_id")
        .eq("event_id", id)

      if (existingError) {
        throw existingError
      }

      // Only create event contacts if they don't already exist
      if (!existingEventContacts || existingEventContacts.length === 0) {
        const eventContacts = contacts.map((contact) => ({
          event_id: id,
          contact_id: contact.id,
          status: "pending",
        }))

        const { error: eventContactsError } = await supabase
          .from("event_contacts")
          .insert(eventContacts)

        if (eventContactsError) {
          throw eventContactsError
        }
      } else {
        console.log(`Event contacts already exist for event ${id}`)
      }

      await dispatchEventChannels(id, {
        sendEmail: event?.send_email,
        sendTelegram: event?.send_telegram,
        sendDiscord: event?.send_discord,
        sendSlack: event?.send_slack,
      })

      const messageTypes = []
      if (event?.send_email) messageTypes.push("emails")
      if (event?.send_telegram) messageTypes.push("Telegram messages")
      if (event?.send_discord) messageTypes.push("Discord message")
      if (event?.send_slack) messageTypes.push("Slack message")

      toast({
        title: "Success!",
        description: `${messageTypes.join(" and ")} have been sent successfully.`,
      })

      fetchEvent()
    } catch (error: any) {
      console.error("Error sending messages:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to send messages",
        variant: "destructive",
      })
    } finally {
      setIsSending(false)
    }
  }

  const handleSendAgain = async () => {
    try {
      setIsSendingAgain(true)

      const { data: { session } } = await supabase.auth.getSession()

      if (!session) {
        throw new Error("Not authenticated")
      }

      if (!event) {
        throw new Error("Event not found")
      }

      // Check user balance
      const { data: balanceData, error: balanceError } = await supabase
        .from("user_balances")
        .select("balance")
        .eq("user_id", session.user.id)
        .single()

      if (balanceError && balanceError.code !== 'PGRST116') {
        throw balanceError
      }

      const currentBalance = balanceData?.balance || 0
      const charge = await fetchSendChargePreview(id, "sendAgain")
      const totalCost = charge.tokens

      if (currentBalance < totalCost) {
        toast({
          title: "Insufficient Balance",
          description: `You need up to ${totalCost} tokens to send this event again. Current balance: ${currentBalance} tokens.`,
          variant: "destructive",
        })
        return
      }

      // Create a new event with the same details but new ID
      const { data: newEvent, error: createError } = await supabase
        .from("events")
        .insert({
          user_id: session.user.id,
          title: event.title,
          description: event.description,
          event_date: event.event_date,
          location: event.location,
          category: event.category,
          email_subject: event.email_subject,
          email_template: event.email_template,
          telegram_template: event.telegram_template,
          discord_template: event.discord_template,
          slack_template: event.slack_template,
          send_email: event.send_email,
          send_telegram: event.send_telegram,
          send_discord: event.send_discord,
          send_slack: event.send_slack,
          status: "draft",
          scheduled_send_time: null,
          brand_id: brand === "sunset" ? "sunset" : "sunrise",
        })
        .select()
        .single()

      if (createError) {
        throw createError
      }

      // Get contacts for the new event
      let getContactsQuery = supabase
        .from("contacts")
        .select("*")
        .eq("user_id", session.user.id)

      // Note: "general" category means "all contacts", so don't filter
      if (event.category && event.category !== "general") {
        // Try to use the new multiple categories system first
        const { data: categoryContacts, error: categoryError } = await supabase
          .from('contact_category_assignments')
          .select(`
            contact_id,
            contact_categories!inner (
              name
            )
          `)
          .eq('contact_categories.name', event.category)
          .eq('contacts.user_id', session.user.id)

        if (!categoryError && categoryContacts && categoryContacts.length > 0) {
          // Use the new system - filter by contact IDs
          const contactIds = categoryContacts.map((cca: any) => cca.contact_id)
          getContactsQuery = getContactsQuery.in('id', contactIds)
        } else {
          // Fallback to old single category system
          getContactsQuery = getContactsQuery.eq("category", event.category)
        }
      }

      const { data: contacts, error: contactsError } = await getContactsQuery

      if (contactsError) {
        throw contactsError
      }

      // Create event contacts for the new event
      const eventContacts = contacts.map((contact) => ({
        event_id: newEvent.id,
        contact_id: contact.id,
        status: "pending",
      }))

      const { error: eventContactsError } = await supabase
        .from("event_contacts")
        .insert(eventContacts)

      if (eventContactsError) {
        throw eventContactsError
      }

      await dispatchEventChannels(newEvent.id, {
        sendEmail: event.send_email,
        sendTelegram: event.send_telegram,
        sendDiscord: event.send_discord,
        sendSlack: event.send_slack,
      })

      // Token debit is recorded server-side in each send route via recordUsage.

      const messageTypes = []
      if (event.send_email) messageTypes.push("emails")
      if (event.send_telegram) messageTypes.push("Telegram messages")
      if (event.send_discord) messageTypes.push("Discord")
      if (event.send_slack) messageTypes.push("Slack")

      toast({
        title: "Success!",
        description: `Event sent again successfully! ${messageTypes.join(" and ")} have been sent (about ${totalCost} credits).`,
      })

      router.push("/dashboard/events")
    } catch (error: any) {
      console.error("Error sending event again:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to send event again",
        variant: "destructive",
      })
    } finally {
      setIsSendingAgain(false)
    }
  }

  const handleDeleteEvent = async () => {
    try {
      const { error } = await supabase
        .from("events")
        .delete()
        .eq("id", id)

      if (error) {
        throw error
      }

      toast({
        title: "Success!",
        description: "Event has been deleted.",
      })

      router.push("/dashboard/events")
    } catch (error: any) {
      console.error("Error deleting event:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to delete event",
        variant: "destructive",
      })
    }
  }

  const openSendConfirm = async (type: "send" | "sendAgain") => {
    if (!event) return
    try {
      const charge = await fetchSendChargePreview(id, type === "sendAgain" ? "sendAgain" : "existing")
      setConfirmCopy(formatSendConfirmCopy(charge))
      setPendingAction(type)
    } catch (error: any) {
      if (error.message === "Unauthorized") {
        router.push("/login")
        return
      }
      toast({
        title: "Error",
        description: error.message || "Could not prepare send confirmation",
        variant: "destructive",
      })
    }
  }

  if (isLoading) {
    return <DetailSkeleton />
  }

  if (loadError) {
    return (
      <div className="container mx-auto px-4 py-8">
        <ErrorState
          title={brand === "sunset" ? "Could not load this notice" : "Could not load this event"}
          description={loadError}
          onRetry={() => {
            setIsLoading(true)
            void fetchEvent()
          }}
        />
      </div>
    )
  }

  if (!event) {
    return (
      <div className="container mx-auto px-4 py-8">
        <ErrorState
          title={brand === "sunset" ? "This memorial notice could not be found." : "This event could not be found."}
          description="Go back to the list and try again."
          onRetry={() => router.push("/dashboard/events")}
          retryLabel="Back to list"
        />
      </div>
    )
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <PageHeader
        title={event.title}
        description={brand === "sunset" ? "Memorial notice details and send options" : "Event details and send options"}
      >
        <Button variant="outline" onClick={() => router.back()}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back
        </Button>
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle className="flex justify-between items-start">
            <span>Event Details</span>
            <span className="text-sm font-normal text-muted-foreground">
              {event.status}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            <div>
              <h2 className="font-medium mb-2">Description</h2>
              <p className="text-muted-foreground">{event.description}</p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <h2 className="font-medium mb-2">Event Date</h2>
                <p className="text-muted-foreground">
                  {formatDate(event.event_date, "PPP p")}
                </p>
              </div>

              <div>
                <h2 className="font-medium mb-2">Location</h2>
                <p className="text-muted-foreground">{event.location}</p>
              </div>

              <div>
                <h2 className="font-medium mb-2">Scheduled Send Time</h2>
                <p className="text-muted-foreground">
                  {formatDate(event.scheduled_send_time, "PPP p")}
                </p>
              </div>

              <div>
                <h2 className="font-medium mb-2">Created At</h2>
                <p className="text-muted-foreground">
                  {formatDate(event.created_at, "PPP p")}
                </p>
              </div>
            </div>

            {/* Communication Methods */}
            <div>
              <h2 className="font-medium mb-2">Communication Methods</h2>
              <div className="flex gap-2">
                {event.send_email && (
                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                    📧 Email
                  </span>
                )}
                {event.send_telegram && (
                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    📱 Telegram
                  </span>
                )}
                {event.send_discord && (
                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                    🎮 Discord
                  </span>
                )}
                {event.send_slack && (
                  <span className="inline-flex items-center rounded-full bg-primary/15 px-2 py-1 text-xs font-medium text-primary">
                    💬 Slack
                  </span>
                )}
              </div>
            </div>

            {/* Email Section - Only show if email is enabled */}
            {event.send_email && (
              <>
                <div>
                  <h2 className="font-medium mb-2">Email Subject</h2>
                  <p className="text-muted-foreground">{event.email_subject}</p>
                </div>

                <div>
                  <EmailTemplatePreview 
                    htmlContent={event.email_template}
                    subject={event.email_subject}
                    title="Email Template"
                  />
                </div>
              </>
            )}

            {/* Telegram Section - Only show if Telegram is enabled */}
            {event.send_telegram && (
              <div>
                <h2 className="font-medium mb-2">Telegram Template</h2>
                <div className="rounded-lg border border-border bg-muted/40 p-4">
                  <pre className="whitespace-pre-wrap text-sm font-mono">{event.telegram_template || "No template set"}</pre>
                </div>
              </div>
            )}

            {/* Discord Section - Only show if Discord is enabled */}
            {event.send_discord && (
              <div>
                <h2 className="font-medium mb-2">Discord Template</h2>
                <div className="rounded-lg border border-border bg-muted/40 p-4">
                  <pre className="whitespace-pre-wrap text-sm font-mono">{event.discord_template || "No template set"}</pre>
                </div>
              </div>
            )}

            {/* Slack Section - Only show if Slack is enabled */}
            {event.send_slack && (
              <div>
                <h2 className="font-medium mb-2">Slack Template</h2>
                <div className="rounded-lg border border-border bg-muted/40 p-4">
                  <pre className="whitespace-pre-wrap text-sm font-mono">{event.slack_template || "No template set"}</pre>
                </div>
              </div>
            )}

            <div className="flex justify-end space-x-4 pt-4">
              {event.status === "draft" && (
                <Button
                  variant="outline"
                  onClick={() => void openSendConfirm("send")}
                  disabled={isSending}
                  loading={isSending}
                >
                  <Send className="mr-2 h-4 w-4" />
                  {isSending ? "Sending..." : "Send Messages"}
                </Button>
              )}
              {event.status === "sent" && (
                <Button
                  variant="outline"
                  onClick={() => void openSendConfirm("sendAgain")}
                  disabled={isSendingAgain}
                  loading={isSendingAgain}
                >
                  <RotateCcw className="mr-2 h-4 w-4" />
                  {isSendingAgain ? "Sending..." : "Send Again"}
                </Button>
              )}
              <Button
                variant="destructive"
                onClick={() => setPendingAction("delete")}
                disabled={isSending || isSendingAgain}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete Event
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
      <ConfirmDialog
        open={pendingAction !== null}
        onOpenChange={(open) => {
          if (!open && !confirmLoading) setPendingAction(null)
        }}
        title={
          pendingAction === "delete"
            ? brand === "sunset"
              ? "Delete this memorial notice?"
              : "Delete this event?"
            : pendingAction === "sendAgain"
              ? "Send again?"
              : "Send messages?"
        }
        description={
          pendingAction === "delete"
            ? `${brand === "sunset" ? "This memorial notice" : "This event"} will be deleted. This cannot be undone.`
            : confirmCopy
        }
        confirmLabel={pendingAction === "delete" ? "Delete" : "Send"}
        destructive={pendingAction === "delete"}
        costly={pendingAction === "send" || pendingAction === "sendAgain"}
        loading={confirmLoading}
        onConfirm={async () => {
          if (!pendingAction) return
          setConfirmLoading(true)
          try {
            if (pendingAction === "delete") await handleDeleteEvent()
            if (pendingAction === "send") await handleSendMessages()
            if (pendingAction === "sendAgain") await handleSendAgain()
            setPendingAction(null)
          } finally {
            setConfirmLoading(false)
          }
        }}
      />
    </div>
  )
} 