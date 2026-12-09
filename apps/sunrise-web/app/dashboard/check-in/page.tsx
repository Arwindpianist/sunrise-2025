"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useSupabase } from "@/components/providers/supabase-provider"
import { useBrand } from "@repo/ui/brand-provider"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "@/components/ui/use-toast"
import { CheckInStreak } from "@/components/check-in/check-in-streak"
import { CheckInReminderToggle } from "@/components/check-in/check-in-reminder-toggle"
import { syncCheckInReminderOnVisit } from "@/lib/check-in-reminder"
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle,
  Coins,
  Flame,
  Gift,
} from "lucide-react"

type CheckInStatus = {
  today: string
  checkedInToday: boolean
  currentStreakDay: number
  nextStreakDay: number
  nextReward: number
  rewardSchedule: number[]
  tokensEarnedTotal: number
  latest: { checkInDate: string; streakDay: number; tokensAwarded: number } | null
  recent: Array<{ checkInDate: string; streakDay: number; tokensAwarded: number }>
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

  useEffect(() => {
    setMounted(true)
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

  const handleClaim = async () => {
    if (claiming || status?.checkedInToday) return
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
      toast({
        title: isSunset ? "Checked in" : "Nice! Checked in",
        description: `+${data.tokensAwarded} token${data.tokensAwarded === 1 ? "" : "s"} added to your wallet.`,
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

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-card/20 to-background">
      <div className="container mx-auto px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-6 sm:mb-8">
          <div className="mb-4 flex items-center gap-4">
            <Link href="/dashboard" className="w-full sm:w-auto">
              <Button
                variant="ghost"
                size="sm"
                className="w-full text-muted-foreground transition-colors hover:text-primary sm:w-auto"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Dashboard
              </Button>
            </Link>
          </div>
          <Card className="border border-border/80 bg-card shadow-lg">
            <CardContent className="pb-4 pt-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h1 className="mb-2 text-2xl font-bold text-foreground sm:text-3xl">
                    {isSunset ? "Daily check-in" : "Daily check-in"}
                  </h1>
                  <p className="text-sm text-muted-foreground sm:text-base">
                    {isSunset
                      ? `Visit ${appName} each day for a small token gift. Build a gentle 7-day streak for larger rewards.`
                      : `Check in every day to earn free tokens. Keep your streak for bigger rewards — up to +3 on day 7!`}
                  </p>
                </div>
                <CalendarCheck className="hidden h-8 w-8 text-primary sm:block" />
              </div>
            </CardContent>
          </Card>
        </div>

        {loading || !status ? (
          <div className="flex justify-center py-16">
            <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-foreground" />
          </div>
        ) : (
          <>
            <div className="mb-6 grid grid-cols-1 gap-4 sm:mb-8 sm:grid-cols-3 sm:gap-6">
              <Card className="border border-border/80 bg-card">
                <CardContent className="p-4 sm:p-6">
                  <div className="mb-2 flex items-center justify-between">
                    <Flame className="h-5 w-5 text-primary" />
                  </div>
                  <p className="text-2xl font-bold text-primary sm:text-3xl">
                    {status.checkedInToday
                      ? status.currentStreakDay
                      : status.nextStreakDay}
                    <span className="text-base font-medium text-muted-foreground">
                      /7
                    </span>
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {status.checkedInToday ? "Streak day today" : "Next streak day"}
                  </p>
                </CardContent>
              </Card>
              <Card className="border border-border/80 bg-card">
                <CardContent className="p-4 sm:p-6">
                  <div className="mb-2 flex items-center justify-between">
                    <Gift className="h-5 w-5 text-primary" />
                  </div>
                  <p className="text-2xl font-bold text-primary sm:text-3xl">
                    +{status.checkedInToday ? status.latest?.tokensAwarded ?? 0 : status.nextReward}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {status.checkedInToday ? "Claimed today" : "Ready to claim"}
                  </p>
                </CardContent>
              </Card>
              <Card className="border border-border/80 bg-card">
                <CardContent className="p-4 sm:p-6">
                  <div className="mb-2 flex items-center justify-between">
                    <Coins className="h-5 w-5 text-primary" />
                  </div>
                  <p className="text-2xl font-bold text-primary sm:text-3xl">
                    {status.tokensEarnedTotal}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">Tokens from check-ins</p>
                </CardContent>
              </Card>
            </div>

            <Card className="mb-6 border border-border/80 bg-card shadow-lg sm:mb-8">
              <CardHeader>
                <CardTitle className="text-foreground">7-day streak</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <CheckInStreak
                  currentStreakDay={status.currentStreakDay}
                  checkedInToday={status.checkedInToday}
                  nextStreakDay={status.nextStreakDay}
                  rewardSchedule={status.rewardSchedule}
                />
                {status.checkedInToday ? (
                  <div className="flex flex-col items-start gap-3 rounded-xl border border-border/80 bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2 text-sm text-foreground">
                      <CheckCircle className="h-5 w-5 text-green-600" />
                      {isSunset
                        ? "You have checked in for today. Come back tomorrow for the next gift."
                        : "You're all set for today. Come back tomorrow to keep the streak going!"}
                    </div>
                    <Button variant="outline" asChild>
                      <Link href="/dashboard/balance">View balance</Link>
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="lg"
                    className="w-full sm:w-auto"
                    disabled={claiming}
                    onClick={() => void handleClaim()}
                  >
                    {claiming
                      ? "Claiming…"
                      : `Claim +${status.nextReward} token${status.nextReward === 1 ? "" : "s"}`}
                  </Button>
                )}
                <p className="text-xs text-muted-foreground">
                  Check-in days use Malaysia time (MYT). Miss a day and your streak starts over at day 1.
                </p>
                <CheckInReminderToggle compact />
              </CardContent>
            </Card>

            {status.recent.length > 0 && (
              <Card className="border border-border/80 bg-card shadow-lg">
                <CardHeader>
                  <CardTitle className="text-foreground">Recent check-ins</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="divide-y divide-border">
                    {status.recent.map((row) => (
                      <li
                        key={row.checkInDate}
                        className="flex items-center justify-between py-3 text-sm"
                      >
                        <span className="text-muted-foreground">{row.checkInDate}</span>
                        <span className="font-medium text-foreground">
                          Day {row.streakDay} · +{row.tokensAwarded}
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  )
}
