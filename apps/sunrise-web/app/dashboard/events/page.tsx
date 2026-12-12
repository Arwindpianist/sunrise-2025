"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "@/components/ui/use-toast"
import { format, isValid } from "date-fns"
import { Plus, Send, Trash2, Eye, Calendar, MapPin, Tag, Clock, RotateCcw, Users } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { dispatchEventChannels } from "@/lib/event-dispatch"
import { useBrand } from "@repo/ui/brand-provider"
import { PageHeader } from "@/components/ui/page-header"
import { EmptyState } from "@/components/ui/empty-state"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { PageSkeleton } from "@/components/ui/page-skeleton"
import { ErrorState } from "@/components/ui/error-state"
import { estimateSendTokenCharge, formatSendConfirmCopy } from "@/lib/send-token-charge"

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
  scheduled_send_time: string
  created_at: string
  category?: string
  contact_count?: number
}

const formatDate = (dateString: string, formatStr: string) => {
  const date = new Date(dateString)
  return isValid(date) ? format(date, formatStr) : "Invalid date"
}

const getStatusColor = (status: string) => {
  switch (status) {
    case "draft":
      return "bg-muted text-foreground"
    case "scheduled":
      return "bg-sky-500/15 text-sky-600"
    case "sent":
      return "bg-emerald-500/15 text-emerald-600"
    case "cancelled":
      return "bg-destructive/15 text-destructive"
    default:
      return "bg-muted text-foreground"
  }
}

export default function EventsPage() {
  const isSunset = useBrand() === "sunset"
  const router = useRouter()
  const [events, setEvents] = useState<Event[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [sendingEmails, setSendingEmails] = useState<string[]>([])
  const [sendingAgain, setSendingAgain] = useState<string[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [pendingAction, setPendingAction] = useState<
    | { type: "delete"; eventId: string; title: string }
    | { type: "send" | "sendAgain"; eventId: string; copy: string }
    | null
  >(null)
  const [confirmLoading, setConfirmLoading] = useState(false)

  useEffect(() => {
    fetchEvents()
  }, [])

  const fetchEvents = async () => {
    try {
      setLoadError(null)
      const res = await fetch("/api/events", { credentials: "include" })
      if (res.status === 401) {
        router.push("/login")
        return
      }
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}))
        throw new Error(payload?.error || "Failed to fetch events")
      }
      const data = await res.json()
      setEvents(Array.isArray(data) ? data : [])
    } catch (error: any) {
      console.error("Error fetching events:", error)
      setLoadError(error.message || "Failed to fetch events")
      toast({
        title: "Error",
        description: error.message || "Failed to fetch events",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const openSendConfirm = async (eventId: string, type: "send" | "sendAgain") => {
    try {
      const evRes = await fetch(`/api/events/${eventId}`, { credentials: "include" })
      if (!evRes.ok) {
        const payload = await evRes.json().catch(() => ({}))
        throw new Error(payload?.error || "Could not load event")
      }
      const event = await evRes.json()
      const emailRecipients = Number(event.contact_count ?? events.find((item) => item.id === eventId)?.contact_count ?? 0)
      const charge = estimateSendTokenCharge(
        {
          sendEmail: !!event.send_email,
          sendTelegram: !!event.send_telegram,
          sendDiscord: !!event.send_discord,
          sendSlack: !!event.send_slack,
        },
        {
          emailRecipients,
          telegramRecipients: event.send_telegram ? emailRecipients : 0,
        },
      )
      setPendingAction({ type, eventId, copy: formatSendConfirmCopy(charge) })
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Could not prepare send confirmation",
        variant: "destructive",
      })
    }
  }

  const dispatchEventSend = async (eventId: string) => {
    const evRes = await fetch(`/api/events/${eventId}`, { credentials: "include" })
    if (evRes.status === 401) {
      router.push("/login")
      throw new Error("Unauthorized")
    }
    if (!evRes.ok) {
      const payload = await evRes.json().catch(() => ({}))
      throw new Error(payload?.error || "Could not load event")
    }
    const event = await evRes.json()

    const prep = await fetch(`/api/events/${eventId}/prepare-dispatch`, {
      method: "POST",
      credentials: "include",
    })
    if (!prep.ok) {
      const payload = await prep.json().catch(() => ({}))
      throw new Error(payload?.error || "Could not prepare contacts for this event")
    }

    await dispatchEventChannels(eventId, {
      sendEmail: !!event.send_email,
      sendTelegram: !!event.send_telegram,
      sendDiscord: !!event.send_discord,
      sendSlack: !!event.send_slack,
    })
  }

  const handleSendMessages = async (eventId: string) => {
    try {
      setSendingEmails((prev) => [...prev, eventId])
      await dispatchEventSend(eventId)

      toast({
        title: "Success!",
        description: "Your messages are being sent.",
      })

      fetchEvents()
    } catch (error: any) {
      console.error("Error sending messages:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to send messages",
        variant: "destructive",
      })
    } finally {
      setSendingEmails((prev) => prev.filter((id) => id !== eventId))
    }
  }

  const handleSendAgain = async (eventId: string) => {
    try {
      setSendingAgain((prev) => [...prev, eventId])
      await dispatchEventSend(eventId)

      toast({
        title: "Success!",
        description: "Another send has been queued with a fresh audience list.",
      })

      fetchEvents()
    } catch (error: any) {
      console.error("Error sending event again:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to send event again",
        variant: "destructive",
      })
    } finally {
      setSendingAgain((prev) => prev.filter((id) => id !== eventId))
    }
  }

  const handleDeleteEvent = async (eventId: string) => {
    try {
      const res = await fetch(`/api/events/${eventId}`, {
        method: "DELETE",
        credentials: "include",
      })
      if (res.status === 401) {
        router.push("/login")
        return
      }
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}))
        throw new Error(payload?.error || "Failed to delete")
      }

      toast({
        title: "Success!",
        description: "Event has been deleted.",
      })

      fetchEvents()
    } catch (error: any) {
      console.error("Error deleting event:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to delete event",
        variant: "destructive",
      })
    }
  }

  const handleCreateEvent = () => {
    router.push("/dashboard/events/create")
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-card/20 to-background">
      <div className="container mx-auto px-4 py-6">
        {/* Header */}
        <PageHeader
          title={isSunset ? "Memorial Notices" : "Events"}
          description={isSunset ? "Manage your memorial notices and messages" : "Manage your events and email campaigns"}
        >
          <Button onClick={handleCreateEvent} variant="brand" className="w-full sm:w-auto">
            <Plus className="mr-2 h-4 w-4" />
            <span className="hidden md:inline">{isSunset ? "Create Memorial Notice" : "Create Event"}</span>
            <span className="md:hidden">{isSunset ? "Create Notice" : "Create Event"}</span>
          </Button>
        </PageHeader>

        {/* Content */}
        {isLoading ? (
          <PageSkeleton />
        ) : loadError ? (
          <ErrorState
            title={isSunset ? "Could not load memorial notices" : "Could not load events"}
            description={loadError}
            onRetry={() => {
              setIsLoading(true)
              void fetchEvents()
            }}
          />
        ) : events.length === 0 ? (
          <EmptyState
            icon={<Calendar />}
            title={isSunset ? "No memorial notices yet" : "No events yet"}
            description={isSunset ? "Create your first memorial notice to start sending messages." : "Create your first event to start sending invitations."}
            action={
              <Button onClick={handleCreateEvent} variant="brand">
                <Plus className="h-4 w-4 mr-2" />
                {isSunset ? "Create Your First Memorial Notice" : "Create Your First Event"}
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 md:gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <Card key={event.id} className="border border-border/80 bg-card transition-shadow hover:shadow-md">
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start">
                    <div className="flex-1 min-w-0">
                      <CardTitle className="truncate text-lg font-semibold text-foreground">
                        {event.title}
                      </CardTitle>
                      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium mt-2 ${getStatusColor(event.status)}`}>
                        {event.status}
                      </span>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                          <span className="sr-only">Open menu</span>
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                          </svg>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => router.push(`/dashboard/events/${event.id}`)}>
                          <Eye className="h-4 w-4 mr-2" />
                          View Details
                        </DropdownMenuItem>
                        {event.status === "draft" && (
                          <DropdownMenuItem 
                            onClick={() => void openSendConfirm(event.id, "send")}
                            disabled={sendingEmails.includes(event.id)}
                          >
                            <Send className="h-4 w-4 mr-2" />
                            {sendingEmails.includes(event.id) ? "Sending..." : "Send Messages"}
                          </DropdownMenuItem>
                        )}
                        {event.status === "sent" && (
                          <DropdownMenuItem 
                            onClick={() => void openSendConfirm(event.id, "sendAgain")}
                            disabled={sendingAgain.includes(event.id)}
                          >
                            <RotateCcw className="h-4 w-4 mr-2" />
                            {sendingAgain.includes(event.id) ? "Sending..." : "Send Again"}
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem 
                          onClick={() => setPendingAction({ type: "delete", eventId: event.id, title: event.title })}
                          className="text-red-600"
                          disabled={sendingEmails.includes(event.id)}
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="space-y-3">
                    {event.description && (
                      <p className="line-clamp-2 text-sm text-muted-foreground">
                        {event.description}
                      </p>
                    )}
                    
                    <div className="space-y-2">
                      <div className="flex items-center text-sm text-muted-foreground">
                        <Clock className="h-4 w-4 mr-2 flex-shrink-0" />
                        <span>Created: {formatDate(event.created_at, "MMM d, yyyy")}</span>
                      </div>
                      
                      {event.location && (
                        <div className="flex items-center text-sm text-muted-foreground">
                          <MapPin className="h-4 w-4 mr-2 flex-shrink-0" />
                          <span className="truncate">{event.location}</span>
                        </div>
                      )}
                      
                      <div className="flex items-center text-sm text-muted-foreground">
                        <Tag className="h-4 w-4 mr-2 flex-shrink-0" />
                        <span className="capitalize">{event.category ? event.category : "All Contacts"}</span>
                      </div>
                      
                      {/* Communication Methods */}
                      <div className="flex gap-1">
                        {event.send_email && (
                          <span className="inline-flex items-center rounded bg-sky-500/15 px-1.5 py-0.5 text-xs font-medium text-sky-700 dark:text-sky-300">
                            📧
                          </span>
                        )}
                        {event.send_telegram && (
                          <span className="inline-flex items-center rounded bg-emerald-500/15 px-1.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                            📱
                          </span>
                        )}
                        {event.send_discord && (
                          <span className="inline-flex items-center rounded bg-violet-500/15 px-1.5 py-0.5 text-xs font-medium text-violet-700 dark:text-violet-300">
                            🎮
                          </span>
                        )}
                        {event.send_slack && (
                          <span className="inline-flex items-center rounded bg-primary/15 px-1.5 py-0.5 text-xs font-medium text-primary">
                            💬
                          </span>
                        )}
                      </div>
                      
                      {event.status === "draft" && (
                        <div className="flex items-center text-sm text-primary">
                          <Users className="h-4 w-4 mr-2 flex-shrink-0" />
                          <span>
                            {event.send_discord && !event.send_slack
                              ? "Ready to send 1 Discord message" 
                              : event.send_slack && !event.send_discord
                              ? "Ready to send 1 Slack message"
                              : event.send_discord && event.send_slack
                              ? "Ready to send 1 Discord message and 1 Slack message"
                              : `Ready to send to ${event.contact_count || 0} contacts`
                            }
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="border-t border-border pt-3">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => router.push(`/dashboard/events/${event.id}`)}
                      >
                        <Eye className="mr-2 h-4 w-4" />
                        View Details
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
        <ConfirmDialog
          open={pendingAction !== null}
          onOpenChange={(open) => {
            if (!open && !confirmLoading) setPendingAction(null)
          }}
          title={
            pendingAction?.type === "delete"
              ? isSunset
                ? "Delete this memorial notice?"
                : "Delete this event?"
              : pendingAction?.type === "sendAgain"
                ? "Send again?"
                : "Send messages?"
          }
          description={
            pendingAction?.type === "delete"
              ? `${isSunset ? "This memorial notice" : "This event"} “${pendingAction.title}” will be deleted. This cannot be undone.`
              : pendingAction && "copy" in pendingAction
                ? pendingAction.copy
                : ""
          }
          confirmLabel={pendingAction?.type === "delete" ? "Delete" : "Send"}
          destructive={pendingAction?.type === "delete"}
          loading={confirmLoading}
          onConfirm={async () => {
            if (!pendingAction) return
            setConfirmLoading(true)
            try {
              if (pendingAction.type === "delete") {
                await handleDeleteEvent(pendingAction.eventId)
              } else if (pendingAction.type === "sendAgain") {
                await handleSendAgain(pendingAction.eventId)
              } else {
                await handleSendMessages(pendingAction.eventId)
              }
              setPendingAction(null)
            } finally {
              setConfirmLoading(false)
            }
          }}
        />
      </div>
    </div>
  )
} 