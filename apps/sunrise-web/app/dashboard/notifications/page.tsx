"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { toast } from "@/components/ui/use-toast"
import { useSupabase } from "@/components/providers/supabase-provider"
import NotificationPermission from "@/components/notification-permission"
import {
  Bell,
  AlertTriangle,
  CheckCircle,
  Clock,
  MapPin,
  User,
  Trash2,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { PageHeader } from "@/components/ui/page-header"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorState } from "@/components/ui/error-state"
import { ListSkeleton } from "@/components/ui/page-skeleton"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"

interface Notification {
  id: string
  type: string
  title: string
  message: string
  data: any
  is_read: boolean
  priority: string
  created_at: string
  read_at: string | null
}

export default function NotificationsPage() {
  const router = useRouter()
  const { user } = useSupabase()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [markingAll, setMarkingAll] = useState(false)
  const [markingId, setMarkingId] = useState<string | null>(null)
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!user) {
      router.push("/login")
      return
    }
    void fetchNotifications()
  }, [user, router])

  const fetchNotifications = async () => {
    try {
      setLoadError(null)
      const res = await fetch("/api/notifications", { credentials: "include" })
      if (res.status === 401) {
        router.push("/login")
        return
      }
      if (!res.ok) {
        throw new Error("Failed to load notifications")
      }
      const payload = await res.json()
      setNotifications(payload.notifications || [])
    } catch (error) {
      console.error("Error fetching notifications:", error)
      setLoadError("Failed to load notifications")
      toast({
        title: "Error",
        description: "Failed to load notifications",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const markAsRead = async (notificationId: string) => {
    try {
      setMarkingId(notificationId)
      const res = await fetch(`/api/notifications/${notificationId}`, {
        method: "PATCH",
        credentials: "include",
      })
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}))
        throw new Error(payload.error || "Failed to mark notification as read")
      }

      setNotifications((prev) =>
        prev.map((notification) =>
          notification.id === notificationId
            ? { ...notification, is_read: true, read_at: new Date().toISOString() }
            : notification,
        ),
      )
    } catch (error: any) {
      console.error("Error marking notification as read:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to mark notification as read",
        variant: "destructive",
      })
    } finally {
      setMarkingId(null)
    }
  }

  const deleteNotification = async (notificationId: string) => {
    try {
      const res = await fetch(`/api/notifications/${notificationId}`, {
        method: "DELETE",
        credentials: "include",
      })
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}))
        throw new Error(payload.error || "Failed to delete notification")
      }

      setNotifications((prev) => prev.filter((notification) => notification.id !== notificationId))
    } catch (error: any) {
      console.error("Error deleting notification:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to delete notification",
        variant: "destructive",
      })
    }
  }

  const markAllAsRead = async () => {
    setMarkingAll(true)
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        credentials: "include",
      })
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}))
        throw new Error(payload.error || "Failed to mark all notifications as read")
      }

      setNotifications((prev) =>
        prev.map((notification) => ({
          ...notification,
          is_read: true,
          read_at: notification.read_at || new Date().toISOString(),
        })),
      )

      toast({
        title: "Success",
        description: "All notifications marked as read",
      })
    } catch (error: any) {
      console.error("Error marking all notifications as read:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to mark all notifications as read",
        variant: "destructive",
      })
    } finally {
      setMarkingAll(false)
    }
  }

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "sos_alert":
        return <AlertTriangle className="h-5 w-5 text-red-500" />
      default:
        return <Bell className="h-5 w-5 text-primary" />
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "urgent":
        return "bg-destructive/15 text-destructive"
      case "high":
        return "bg-amber-500/15 text-amber-600"
      case "normal":
        return "bg-primary/15 text-primary"
      case "low":
        return "bg-muted text-muted-foreground"
      default:
        return "bg-muted text-muted-foreground"
    }
  }

  if (isLoading) {
    return <ListSkeleton />
  }

  if (loadError) {
    return (
      <div className="container mx-auto px-4 py-8">
        <ErrorState
          title="Could not load notifications"
          description={loadError}
          onRetry={() => {
            setIsLoading(true)
            void fetchNotifications()
          }}
        />
      </div>
    )
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 px-4 py-6 sm:space-y-6 sm:py-8">
      <div>
        <PageHeader title="Notifications" description="Stay updated with important alerts and messages." />
      </div>

      <NotificationPermission />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="text-xs sm:text-sm">
            {unreadCount} unread
          </Badge>
          <Badge variant="outline" className="text-xs sm:text-sm">
            {notifications.length} total
          </Badge>
        </div>
        {unreadCount > 0 && (
          <Button
            onClick={() => void markAllAsRead()}
            variant="outline"
            size="sm"
            className="w-full sm:w-auto"
            loading={markingAll}
          >
            Mark all as read
          </Button>
        )}
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          icon={<Bell />}
          title="No notifications yet"
          description="You will see important alerts and messages here."
          action={
            <Button variant="brand" onClick={() => router.push("/dashboard/events")}>
              Open events
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((notification) => (
            <Card
              key={notification.id}
              className={cn(
                "overflow-hidden transition-colors",
                !notification.is_read && "border-l-4 border-l-primary bg-primary/5",
              )}
            >
              <CardContent className="p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 shrink-0">
                    {getNotificationIcon(notification.type)}
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="space-y-1.5">
                      <h3 className="text-base font-semibold leading-snug text-foreground">
                        {notification.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="secondary"
                          className={cn("text-[11px]", getPriorityColor(notification.priority))}
                        >
                          {notification.priority}
                        </Badge>
                        {!notification.is_read && (
                          <Badge
                            variant="default"
                            className="bg-primary text-[11px] text-primary-foreground"
                          >
                            New
                          </Badge>
                        )}
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {notification.message}
                    </p>

                    {notification.type === "sos_alert" && notification.data && (
                      <div className="rounded-lg border border-destructive/35 bg-destructive/10 p-3">
                        <div className="space-y-2 text-sm">
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4 text-red-600" />
                            <span className="font-medium text-red-800">
                              {notification.data.user_name}
                            </span>
                          </div>
                          {notification.data.location && (
                            <div className="flex items-center gap-2">
                              <MapPin className="h-4 w-4 text-red-600" />
                              <span className="text-red-700">{notification.data.location}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4 text-red-600" />
                            <span className="text-red-700">
                              {new Date(notification.data.triggered_at).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>{new Date(notification.created_at).toLocaleString()}</span>
                      {notification.read_at && (
                        <span className="flex items-center gap-1">
                          <CheckCircle className="h-3 w-3" />
                          Read {new Date(notification.read_at).toLocaleString()}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      {!notification.is_read && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1 sm:flex-none"
                          loading={markingId === notification.id}
                          disabled={markingId === notification.id}
                          onClick={() => void markAsRead(notification.id)}
                        >
                          Mark as read
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                          onClick={() => setPendingDeleteId(notification.id)}
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        aria-label="Delete notification"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <ConfirmDialog
        open={pendingDeleteId !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setPendingDeleteId(null)
        }}
        title="Delete this notification?"
        description="This notification will be removed from your list."
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={async () => {
          if (!pendingDeleteId) return
          setDeleting(true)
          try {
            await deleteNotification(pendingDeleteId)
            setPendingDeleteId(null)
          } finally {
            setDeleting(false)
          }
        }}
      />
    </div>
  )
}
