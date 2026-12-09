"use client"

import { useEffect, useState } from "react"
import { Bell, BellOff, Check } from "lucide-react"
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
import { cn } from "@/lib/utils"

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
    return (
      <button
        type="button"
        disabled={busy}
        onClick={() => void (enabled ? handleDisable() : handleEnable())}
        className={cn(
          "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-all duration-200",
          enabled
            ? isSunset
              ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
              : "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
            : isSunset
              ? "border-rose-500/30 bg-rose-500/10 text-foreground hover:bg-rose-500/15"
              : "border-amber-500/35 bg-amber-500/10 text-foreground hover:bg-amber-500/15",
          busy && "opacity-70",
        )}
      >
        {enabled ? (
          <>
            <Check className="size-3.5 shrink-0" />
            2:00 PM reminder active
          </>
        ) : (
          <>
            <Bell className="size-3.5 shrink-0" />
            Remind me at 2pm
          </>
        )}
      </button>
    )
  }

  return (
    <div className="flex flex-col gap-3">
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
            Turn off
          </Button>
        ) : (
          <Button size="sm" disabled={busy} onClick={() => void handleEnable()}>
            <Bell className="mr-2 h-4 w-4" />
            Turn on
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Status: {enabled ? "Enabled on this device" : "Disabled on this device"}
      </p>
    </div>
  )
}
