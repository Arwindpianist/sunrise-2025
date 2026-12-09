"use client"

import { useEffect, useState } from "react"
import { useBrand } from "@repo/ui/brand-provider"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { toast } from "@/components/ui/use-toast"
import {
  disableCheckInReminder,
  enableCheckInReminder,
  isReminderEnabled,
  supportsNotificationTriggers,
} from "@/lib/check-in-reminder"
import { Bell, BellOff } from "lucide-react"

type CheckInReminderToggleProps = {
  /** Compact layout for check-in page prompt */
  compact?: boolean
}

export function CheckInReminderToggle({ compact = false }: CheckInReminderToggleProps) {
  const brand = useBrand()
  const isSunset = brand === "sunset"
  const appName = isSunset ? "Sunset" : "Sunrise"
  const [enabled, setEnabled] = useState(false)
  const [busy, setBusy] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    setEnabled(isReminderEnabled())
  }, [])

  if (!mounted) return null

  const handleEnable = async () => {
    setBusy(true)
    try {
      const result = await enableCheckInReminder({ appName, catchUpIfPast2pm: true })
      if (!result.ok) {
        toast({
          title: "Permission needed",
          description: isSunset
            ? "Allow notifications in your browser to receive a gentle afternoon reminder."
            : "Allow notifications so we can remind you around 2pm to check in.",
          variant: "destructive",
        })
        setEnabled(false)
        return
      }
      setEnabled(true)
      toast({
        title: "Reminder on",
        description:
          result.mode === "trigger"
            ? "We'll nudge you around 2pm local time each day."
            : "We'll nudge you around 2pm while this app is open, and when you return after 2pm.",
      })
    } finally {
      setBusy(false)
    }
  }

  const handleDisable = async () => {
    setBusy(true)
    try {
      await disableCheckInReminder()
      setEnabled(false)
      toast({
        title: "Reminder off",
        description: "Daily check-in reminders are disabled on this device.",
      })
    } finally {
      setBusy(false)
    }
  }

  if (compact) {
    if (enabled) return null
    return (
      <div className="rounded-xl border border-border/80 bg-muted/20 p-4">
        <p className="mb-3 text-sm text-muted-foreground">
          {isSunset
            ? "Get a quiet reminder around 2pm local time so you do not miss today's gift."
            : "Turn on a 2pm local reminder so you never miss free tokens."}
        </p>
        <Button size="sm" disabled={busy} onClick={() => void handleEnable()}>
          <Bell className="mr-2 h-4 w-4" />
          Remind me at 2pm
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Label className="text-base">Daily check-in reminder</Label>
          <p className="mt-1 text-sm text-muted-foreground">
            Around 2:00 PM on this device. Stored only in this browser — no server push.
            {!supportsNotificationTriggers() && (
              <>
                {" "}
                Exact closed-tab alarms need Chromium Notification Triggers; otherwise we remind
                when the app is open or when you return after 2pm.
              </>
            )}
          </p>
        </div>
        {enabled ? (
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => void handleDisable()}
          >
            <BellOff className="mr-2 h-4 w-4" />
            Off
          </Button>
        ) : (
          <Button size="sm" disabled={busy} onClick={() => void handleEnable()}>
            <Bell className="mr-2 h-4 w-4" />
            On
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Status: {enabled ? "Enabled on this device" : "Disabled"}
      </p>
    </div>
  )
}
