"use client"

export const REMINDER_ENABLED_KEY = "dailyCheckInReminderEnabled"
export const REMINDER_SHOWN_DATE_KEY = "dailyCheckInReminderShownLocalDate"
export const REMINDER_HOUR_LOCAL = 14
export const CHECK_IN_NOTIFICATION_TAG = "daily-check-in"

function localDateKey(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

/** Next 14:00 in the device local timezone (ms since epoch). If already past today 14:00, returns tomorrow 14:00. */
export function nextLocal2pmTimestamp(now: Date = new Date()): number {
  const target = new Date(now)
  target.setHours(REMINDER_HOUR_LOCAL, 0, 0, 0)
  if (now.getTime() >= target.getTime()) {
    target.setDate(target.getDate() + 1)
  }
  return target.getTime()
}

export function isReminderEnabled(): boolean {
  if (typeof window === "undefined") return false
  return window.localStorage.getItem(REMINDER_ENABLED_KEY) === "true"
}

export function setReminderEnabled(enabled: boolean) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(REMINDER_ENABLED_KEY, enabled ? "true" : "false")
}

export function wasRemindedToday(): boolean {
  if (typeof window === "undefined") return false
  return window.localStorage.getItem(REMINDER_SHOWN_DATE_KEY) === localDateKey()
}

export function markRemindedToday() {
  if (typeof window === "undefined") return
  window.localStorage.setItem(REMINDER_SHOWN_DATE_KEY, localDateKey())
}

export function supportsNotificationTriggers(): boolean {
  try {
    return (
      typeof window !== "undefined" &&
      "Notification" in window &&
      typeof (globalThis as { TimestampTrigger?: unknown }).TimestampTrigger !== "undefined"
    )
  } catch {
    return false
  }
}

export async function ensureServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration()
    if (existing) return existing
    return await navigator.serviceWorker.register("/sw.js")
  } catch (error) {
    console.error("Service worker registration failed:", error)
    return null
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "denied"
  }
  if (Notification.permission === "granted") return "granted"
  if (Notification.permission === "denied") return "denied"
  return Notification.requestPermission()
}

type ScheduleOptions = {
  appName?: string
  /** When true and past 2pm with no reminder yet, show catch-up immediately. */
  catchUpIfPast2pm?: boolean
}

async function showLocalCheckInNotification(appName: string) {
  if (wasRemindedToday()) return
  if (typeof window === "undefined" || Notification.permission !== "granted") return

  const title = `${appName} daily check-in`
  const options: NotificationOptions = {
    body: "Your free tokens are waiting. Check in now to keep your streak.",
    tag: CHECK_IN_NOTIFICATION_TAG,
    ...({ renotify: true } as NotificationOptions),
    data: { type: "daily_check_in", url: "/dashboard/check-in" },
    icon: "/favicon.svg",
  }

  const reg = await ensureServiceWorker()
  if (reg) {
    await reg.showNotification(title, options)
  } else {
    new Notification(title, options)
  }
  markRemindedToday()
}

/**
 * Enable and schedule the ~2pm local reminder.
 * Prefers Chromium Notification Triggers; otherwise relies on open-app catch-up + timer while open.
 */
export async function enableCheckInReminder(options: ScheduleOptions = {}): Promise<{
  ok: boolean
  mode: "trigger" | "fallback" | "denied" | "unsupported"
}> {
  const appName = options.appName ?? "Sunrise"
  const permission = await requestNotificationPermission()
  if (permission !== "granted") {
    setReminderEnabled(false)
    return { ok: false, mode: "denied" }
  }

  setReminderEnabled(true)
  const reg = await ensureServiceWorker()
  const when = nextLocal2pmTimestamp()

  if (reg && supportsNotificationTriggers()) {
    try {
      // Cancel any prior scheduled reminder via SW
      reg.active?.postMessage({ type: "cancel-check-in-reminder" })
      await navigator.serviceWorker.ready
      const sw = reg.active ?? (await navigator.serviceWorker.ready).active
      sw?.postMessage({
        type: "schedule-check-in-reminder",
        when,
        title: `${appName} daily check-in`,
        body: "Your free tokens are waiting. Check in now to keep your streak.",
        appName,
      })
      return { ok: true, mode: "trigger" }
    } catch (error) {
      console.warn("Notification Triggers schedule failed, using fallback:", error)
    }
  }

  if (options.catchUpIfPast2pm !== false) {
    const now = new Date()
    const twoPm = new Date(now)
    twoPm.setHours(REMINDER_HOUR_LOCAL, 0, 0, 0)
    if (now.getTime() >= twoPm.getTime() && !wasRemindedToday()) {
      await showLocalCheckInNotification(appName)
    }
  }

  // While the tab stays open, fire once at/after next 2pm
  scheduleOpenTabFallback(appName)

  return { ok: true, mode: "fallback" }
}

export async function disableCheckInReminder() {
  setReminderEnabled(false)
  const reg = await ensureServiceWorker()
  reg?.active?.postMessage({ type: "cancel-check-in-reminder" })
  if (openTabTimer != null) {
    window.clearTimeout(openTabTimer)
    openTabTimer = null
  }
}

let openTabTimer: ReturnType<typeof setTimeout> | null = null

function scheduleOpenTabFallback(appName: string) {
  if (typeof window === "undefined") return
  if (openTabTimer != null) {
    window.clearTimeout(openTabTimer)
    openTabTimer = null
  }
  const delay = Math.max(0, nextLocal2pmTimestamp() - Date.now())
  openTabTimer = setTimeout(() => {
    void (async () => {
      if (!isReminderEnabled()) return
      await showLocalCheckInNotification(appName)
      // Reschedule for the following day while tab remains open
      scheduleOpenTabFallback(appName)
    })()
  }, Math.min(delay, 2_147_000_000)) // clamp for setTimeout 32-bit max
}

/** Call on dashboard/check-in mount when reminder is enabled (catch-up + re-arm). */
export async function syncCheckInReminderOnVisit(appName: string) {
  if (!isReminderEnabled()) return
  if (Notification.permission !== "granted") return

  const now = new Date()
  const twoPm = new Date(now)
  twoPm.setHours(REMINDER_HOUR_LOCAL, 0, 0, 0)

  if (now.getTime() >= twoPm.getTime() && !wasRemindedToday()) {
    await showLocalCheckInNotification(appName)
  }

  await enableCheckInReminder({ appName, catchUpIfPast2pm: false })
}
