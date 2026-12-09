"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useSupabase } from "@/components/providers/supabase-provider"
import { useBrand } from "@repo/ui/brand-provider"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/use-toast"
import { CheckInStreak } from "@/components/check-in/check-in-streak"
import { CheckInReminderToggle } from "@/components/check-in/check-in-reminder-toggle"
import { syncCheckInReminderOnVisit } from "@/lib/check-in-reminder"
import { CHECK_IN_TIMEZONE } from "@/lib/check-in"
import { cn } from "@/lib/utils"
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  Coins,
  Flame,
  Gift,
  Loader2,
  Lock,
  Sparkles,
} from "lucide-react"

type CheckInStatus = {
  today: string
  eligible?: boolean
  locked?: boolean
  tier?: string
  checkedInToday: boolean
  currentStreakDay: number
  nextStreakDay: number
  nextReward: number
  rewardSchedule: number[]
  tokensEarnedTotal: number
  latest: { checkInDate: string; streakDay: number; tokensAwarded: number } | null
  recent: Array<{ checkInDate: string; streakDay: number; tokensAwarded: number }>
}

function msUntilNextMytMidnight(now = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CHECK_IN_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now)

  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? "0")

  const y = get("year")
  const m = get("month")
  const d = get("day")
  const h = get("hour")
  const min = get("minute")
  const s = get("second")

  const msIntoDay = ((h * 60 + min) * 60 + s) * 1000
  const dayMs = 24 * 60 * 60 * 1000
  return dayMs - msIntoDay
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
}

export default function CheckInPage() {
  const brand = useBrand()
  const isSunset = brand === "sunset"
  const appName = isSunset ? "Sunset" : "Sunrise"
  const router = useRouter()
  const { user } = useSupabase()
  const [mounted, setMounted] = useState(false)
  const [status, setStatus] = useState<CheckInStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [claiming, setClaiming] = useState(false)
  const [burst, setBurst] = useState<{ id: number; amount: number } | null>(null)
  const [countdownMs, setCountdownMs] = useState(0)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    const tick = () => setCountdownMs(msUntilNextMytMidnight())
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [])

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/check-in", { credentials: "include" })
      if (res.status === 401) {
        router.push("/login")
        return
      }
      if (!res.ok) {
        throw new Error("Failed to load check-in")
      }
      const data = (await res.json()) as CheckInStatus
      setStatus(data)
    } catch (error) {
      console.error(error)
      toast({
        title: "Could not load check-in",
        description: "Please try again in a moment.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    if (!user) {
      router.push("/login")
      return
    }
    void fetchStatus()
    void syncCheckInReminderOnVisit(appName)
  }, [user, router, fetchStatus, appName])

  const streakProgress = useMemo(() => {
    if (!status) return 0
    const day = status.checkedInToday ? status.currentStreakDay : Math.max(0, status.nextStreakDay - 1)
    return Math.min(7, Math.max(0, day)) / 7
  }, [status])

  const handleClaim = async () => {
    if (claiming || status?.checkedInToday || status?.locked) return
    setClaiming(true)
    try {
      const res = await fetch("/api/check-in", {
        method: "POST",
        credentials: "include",
      })
      const data = await res.json()
      if (res.status === 401) {
        router.push("/login")
        return
      }
      if (res.status === 403) {
        setStatus(data)
        toast({
          title: "Paid plan required",
          description: isSunset
            ? "Daily check-in rewards are included with Basic and above."
            : "Upgrade to Basic or higher to claim daily check-in tokens.",
          variant: "destructive",
        })
        return
      }
      if (res.status === 409) {
        setStatus(data)
        toast({
          title: "Already checked in",
          description: isSunset
            ? "You have already claimed today's tokens. Come back tomorrow."
            : "You already claimed today's reward. See you tomorrow!",
        })
        return
      }
      if (!res.ok) {
        throw new Error(data.error || "Check-in failed")
      }
      setStatus(data)
      const awarded = Number(data.tokensAwarded) || status?.nextReward || 1
      setBurst({ id: Date.now(), amount: awarded })
      window.setTimeout(() => setBurst(null), 1400)
      toast({
        title: isSunset ? "Checked in" : "Nice! Checked in",
        description: `+${awarded} token${awarded === 1 ? "" : "s"} added to your wallet.`,
      })
    } catch (error) {
      console.error(error)
      toast({
        title: "Check-in failed",
        description: "Please try again.",
        variant: "destructive",
      })
    } finally {
      setClaiming(false)
    }
  }

  if (!mounted || !user) return null

  const claimLabel = status
    ? `Claim +${status.nextReward} token${status.nextReward === 1 ? "" : "s"}`
    : "Claim reward"
  const isLocked = Boolean(status?.locked)

  return (
    <div
      className={cn(
        "relative min-h-screen",
        isSunset
          ? "bg-[radial-gradient(ellipse_at_top,_rgba(244,63,94,0.08),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(79,70,229,0.08),_transparent_50%),var(--background)]"
          : "bg-[radial-gradient(ellipse_at_top,_rgba(251,146,60,0.12),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(245,158,11,0.08),_transparent_50%),var(--background)]",
      )}
    >
      <div className="container mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-5">
          <Link href="/dashboard" className="inline-flex">
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Dashboard
            </Button>
          </Link>
        </div>

        {loading || !status ? (
          <div className="flex justify-center py-20">
            <div
              className={cn(
                "size-8 animate-spin rounded-full border-2 border-transparent border-t-current",
                isSunset ? "text-rose-500" : "text-amber-500",
              )}
            />
          </div>
        ) : (
          <div className="flex flex-col gap-6 sm:gap-8">
            {/* Hero */}
            <section
              className={cn(
                "relative overflow-hidden rounded-3xl border p-5 shadow-sm sm:p-7",
                isSunset
                  ? "border-rose-500/20 bg-gradient-to-br from-rose-500/15 via-card to-indigo-500/10"
                  : "border-amber-500/25 bg-gradient-to-br from-amber-400/20 via-orange-50/80 to-card dark:from-amber-500/15 dark:via-card dark:to-orange-500/10",
              )}
            >
              <div
                className={cn(
                  "pointer-events-none absolute -right-8 -top-10 size-40 rounded-full blur-3xl",
                  isSunset ? "bg-rose-400/20" : "bg-amber-400/25",
                )}
                aria-hidden
              />
              <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
                        isSunset
                          ? "border-rose-500/30 bg-rose-500/15 text-rose-800 dark:text-rose-200"
                          : "border-amber-500/35 bg-amber-500/15 text-amber-900 dark:text-amber-200",
                      )}
                    >
                      <Flame className="size-3.5" />
                      {status.checkedInToday
                        ? `Day ${status.currentStreakDay} streak`
                        : `Day ${status.nextStreakDay} ready`}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-background/60 px-2.5 py-1 text-xs text-muted-foreground backdrop-blur">
                      <CalendarCheck className="size-3.5" />
                      MYT calendar day
                    </span>
                  </div>
                  <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                    Daily check-in
                  </h1>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                    {isSunset
                      ? `Visit ${appName} each day for a small token gift. Build a gentle 7-day streak for larger rewards.`
                      : `Check in every day to earn free tokens. Keep your streak for bigger rewards — up to +3 on day 7!`}
                  </p>
                </div>

                <div className="relative w-full shrink-0 lg:w-auto lg:min-w-[16rem]">
                  {isLocked ? (
                    <div
                      className={cn(
                        "rounded-2xl border px-4 py-4",
                        isSunset
                          ? "border-rose-500/30 bg-rose-500/10"
                          : "border-amber-500/35 bg-amber-500/10",
                      )}
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <Lock className="size-5" />
                        Locked on Free
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Daily check-in rewards unlock on Basic and above.
                      </p>
                      <Button size="sm" className="mt-3 w-full" asChild>
                        <Link href="/dashboard/plan">Upgrade plan</Link>
                      </Button>
                    </div>
                  ) : status.checkedInToday ? (
                    <div
                      className={cn(
                        "rounded-2xl border px-4 py-4",
                        isSunset
                          ? "border-emerald-500/30 bg-emerald-500/10"
                          : "border-emerald-500/35 bg-emerald-500/10",
                      )}
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400" />
                        Claimed for today
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Next reset in{" "}
                        <span className="font-semibold tabular-nums text-foreground">
                          {formatCountdown(countdownMs)}
                        </span>{" "}
                        (MYT midnight)
                      </p>
                      <Button variant="outline" size="sm" className="mt-3 w-full" asChild>
                        <Link href="/dashboard/balance">View balance</Link>
                      </Button>
                    </div>
                  ) : (
                    <Button
                      size="lg"
                      disabled={claiming}
                      onClick={() => void handleClaim()}
                      className={cn(
                        "relative w-full overflow-hidden text-base font-semibold shadow-md transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]",
                        isSunset
                          ? "bg-gradient-to-r from-rose-500 to-orange-500 text-white hover:from-rose-600 hover:to-orange-600"
                          : "bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:from-amber-600 hover:to-orange-600",
                        !claiming &&
                          (isSunset
                            ? "animate-[pulse_2.4s_ease-in-out_infinite] shadow-rose-500/25"
                            : "animate-[pulse_2.4s_ease-in-out_infinite] shadow-amber-500/30"),
                      )}
                    >
                      {claiming ? (
                        <>
                          <Loader2 className="mr-2 size-4 animate-spin" />
                          Claiming…
                        </>
                      ) : (
                        <>
                          <Sparkles className="mr-2 size-4" />
                          {claimLabel}
                        </>
                      )}
                    </Button>
                  )}

                  {burst ? (
                    <div
                      key={burst.id}
                      className={cn(
                        "pointer-events-none absolute inset-x-0 -top-2 flex justify-center",
                        "animate-in fade-in slide-in-from-bottom-2 duration-300",
                      )}
                    >
                      <span
                        className={cn(
                          "rounded-full px-3 py-1 text-sm font-bold tabular-nums text-white shadow-lg",
                          isSunset
                            ? "bg-gradient-to-r from-rose-500 to-orange-500"
                            : "bg-gradient-to-r from-amber-500 to-orange-500",
                        )}
                      >
                        +{burst.amount} Token{burst.amount === 1 ? "" : "s"}
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>
            </section>

            {/* KPI row */}
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
              <div
                className={cn(
                  "rounded-2xl border bg-card/90 p-4 shadow-sm transition-all duration-200 sm:p-5",
                  isSunset ? "border-rose-500/15" : "border-black/5 dark:border-border/70",
                )}
              >
                <div className="mb-3 flex items-center justify-between">
                  <div
                    className={cn(
                      "flex size-10 items-center justify-center rounded-xl",
                      isSunset ? "bg-rose-500/15 text-rose-600" : "bg-amber-500/15 text-amber-600",
                    )}
                  >
                    <Flame className="size-5" />
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">Streak</span>
                </div>
                <p className="text-3xl font-bold tabular-nums tracking-tight text-foreground">
                  {status.checkedInToday ? status.currentStreakDay : status.nextStreakDay}
                  <span className="text-base font-medium text-muted-foreground">/7</span>
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {status.checkedInToday ? "Streak day today" : "Next streak day"}
                </p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-300",
                      isSunset
                        ? "bg-gradient-to-r from-rose-500 to-orange-500"
                        : "bg-gradient-to-r from-amber-500 to-orange-500",
                    )}
                    style={{ width: `${streakProgress * 100}%` }}
                  />
                </div>
              </div>

              <div
                className={cn(
                  "rounded-2xl border bg-card/90 p-4 shadow-sm transition-all duration-200 sm:p-5",
                  isSunset ? "border-rose-500/15" : "border-black/5 dark:border-border/70",
                )}
              >
                <div className="mb-3 flex items-center justify-between">
                  <div
                    className={cn(
                      "flex size-10 items-center justify-center rounded-xl",
                      isSunset
                        ? "bg-indigo-500/15 text-indigo-600"
                        : "bg-orange-500/15 text-orange-600",
                    )}
                  >
                    <Gift className="size-5" />
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                      isLocked
                        ? "bg-muted text-muted-foreground"
                        : status.checkedInToday
                          ? "bg-muted text-muted-foreground"
                          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                    )}
                  >
                    {isLocked ? "Locked" : status.checkedInToday ? "Claimed" : "Available now"}
                  </span>
                </div>
                <p className="text-3xl font-bold tabular-nums tracking-tight text-foreground">
                  +
                  {status.checkedInToday
                    ? status.latest?.tokensAwarded ?? 0
                    : status.nextReward}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {status.checkedInToday ? "Claimed today" : "Ready to claim"}
                </p>
              </div>

              <div
                className={cn(
                  "rounded-2xl border bg-card/90 p-4 shadow-sm transition-all duration-200 sm:p-5",
                  isSunset ? "border-rose-500/15" : "border-black/5 dark:border-border/70",
                )}
              >
                <div className="mb-3 flex items-center justify-between">
                  <div
                    className={cn(
                      "flex size-10 items-center justify-center rounded-xl",
                      isSunset
                        ? "bg-orange-500/15 text-orange-600"
                        : "bg-amber-500/15 text-amber-700",
                    )}
                  >
                    <Coins className="size-5" />
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">Lifetime</span>
                </div>
                <p className="text-3xl font-bold tabular-nums tracking-tight text-foreground">
                  {status.tokensEarnedTotal}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">Tokens from check-ins</p>
              </div>
            </section>

            {/* Streak centerpiece */}
            <section
              className={cn(
                "rounded-3xl border bg-card/95 p-5 shadow-sm sm:p-6",
                isSunset ? "border-rose-500/15" : "border-black/5 dark:border-border/70",
              )}
            >
              <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-foreground">
                    7-day streak
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Complete consecutive MYT days. Miss one and you restart at day 1.
                  </p>
                </div>
                {!isLocked && !status.checkedInToday ? (
                  <Button
                    size="sm"
                    disabled={claiming}
                    onClick={() => void handleClaim()}
                    className={cn(
                      "mt-2 hidden sm:inline-flex",
                      isSunset
                        ? "bg-gradient-to-r from-rose-500 to-orange-500 text-white hover:from-rose-600 hover:to-orange-600"
                        : "bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:from-amber-600 hover:to-orange-600",
                    )}
                  >
                    {claiming ? (
                      <>
                        <Loader2 className="mr-2 size-3.5 animate-spin" />
                        Claiming…
                      </>
                    ) : (
                      claimLabel
                    )}
                  </Button>
                ) : null}
              </div>

              <div className={cn(isLocked && "pointer-events-none opacity-55")}>
                <CheckInStreak
                  currentStreakDay={status.currentStreakDay}
                  checkedInToday={status.checkedInToday}
                  nextStreakDay={status.nextStreakDay}
                  rewardSchedule={status.rewardSchedule}
                />
              </div>

              {isLocked ? (
                <div
                  className={cn(
                    "mt-5 flex flex-col gap-3 rounded-2xl border px-4 py-4 sm:flex-row sm:items-center sm:justify-between",
                    isSunset
                      ? "border-rose-500/30 bg-rose-500/10"
                      : "border-amber-500/35 bg-amber-500/10",
                  )}
                >
                  <div className="flex items-start gap-2 text-sm text-foreground">
                    <Lock className="mt-0.5 size-4 shrink-0" />
                    <p>
                      Free plans can browse the streak, but claiming daily tokens requires Basic or
                      higher.
                    </p>
                  </div>
                  <Button size="sm" className="shrink-0" asChild>
                    <Link href="/dashboard/plan">View plans</Link>
                  </Button>
                </div>
              ) : !status.checkedInToday ? (
                <Button
                  size="lg"
                  disabled={claiming}
                  onClick={() => void handleClaim()}
                  className={cn(
                    "mt-5 w-full sm:hidden",
                    isSunset
                      ? "bg-gradient-to-r from-rose-500 to-orange-500 text-white"
                      : "bg-gradient-to-r from-amber-500 to-orange-500 text-white",
                  )}
                >
                  {claiming ? "Claiming…" : claimLabel}
                </Button>
              ) : null}

              <div
                className={cn(
                  "mt-5 flex flex-col gap-3 rounded-2xl border px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4",
                  isSunset
                    ? "border-indigo-500/20 bg-indigo-500/5"
                    : "border-amber-500/20 bg-amber-500/5",
                )}
              >
                <p className="text-xs leading-relaxed text-muted-foreground sm:max-w-md">
                  Check-in days use Malaysia time (MYT). Next day starts in{" "}
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatCountdown(countdownMs)}
                  </span>
                  .
                </p>
                <CheckInReminderToggle compact />
              </div>
            </section>

            {/* Recent */}
            {status.recent.length > 0 ? (
              <section
                className={cn(
                  "rounded-3xl border bg-card/95 p-5 shadow-sm sm:p-6",
                  isSunset ? "border-rose-500/15" : "border-black/5 dark:border-border/70",
                )}
              >
                <h2 className="mb-4 text-lg font-semibold tracking-tight text-foreground">
                  Recent check-ins
                </h2>
                <ul className="divide-y divide-border/70">
                  {status.recent.map((row) => (
                    <li
                      key={row.checkInDate}
                      className="flex items-center justify-between py-3 text-sm"
                    >
                      <span className="tabular-nums text-muted-foreground">{row.checkInDate}</span>
                      <span className="font-medium tabular-nums text-foreground">
                        Day {row.streakDay} · +{row.tokensAwarded}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        )}
      </div>
    </div>
  )
}
