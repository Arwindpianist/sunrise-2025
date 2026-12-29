"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { CalendarDays, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { toast } from "@/components/ui/use-toast"
import { RangeEditor } from "@/components/availability/availability-step"
import { AVAILABILITY_CONSENT_TEXT, CALENDAR_LABELS, type AvailabilityState, type AwayRange } from "@/lib/availability"
import { shortDate } from "@/lib/event-creator-copy"

const OUTCOMES: Record<string, string> = {
  connected: "Your calendar is connected.",
  pending: "Your calendar is connected. We'll try syncing it again soon.",
  cancelled: "Calendar connection was cancelled.",
  error: "We couldn't connect that calendar. Please try again.",
}

export function AvailabilityManager({ token, calendarOutcome }: { token: string; calendarOutcome?: string }) {
  const router = useRouter()
  const [data, setData] = useState<AvailabilityState | { state: "withdrawn" } | { state: "error" } | null>(null)
  const [ranges, setRanges] = useState<AwayRange[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [confirmWithdraw, setConfirmWithdraw] = useState(false)

  const apply = useCallback((next: AvailabilityState) => {
    setData(next)
    if ("ranges" in next) setRanges(next.ranges)
  }, [])

  useEffect(() => {
    fetch(`/api/availability/${encodeURIComponent(token)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then(apply)
      .catch(() => setData({ state: "error" }))
  }, [token, apply])

  const act = async (action: string, extra: Record<string, unknown> = {}, done?: string) => {
    setBusy(action + (extra.provider ?? ""))
    try {
      const res = await fetch(`/api/availability/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      })
      const body = await res.json()
      if (body.state === "invalid") return setData(body)
      if (!res.ok) throw new Error(body.error || "Please try again.")
      if (body.manageToken) return router.replace(`/availability/${body.manageToken}`)
      if (body.url) return window.location.assign(body.url)
      if (body.withdrawn) {
        setConfirmWithdraw(false)
        return setData({ state: "withdrawn" })
      }
      apply(body)
      if (done) toast({ title: done })
    } catch (error) {
      toast({ title: "Something went wrong", description: (error as Error).message, variant: "destructive" })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary/10 via-background to-background px-4 py-10">
      <div className="mx-auto max-w-xl space-y-8">
        {!data ? <p className="text-center text-muted-foreground">Loading your availability…</p> : null}

        {data?.state === "error" ? <Message title="We couldn't load this page" text="Please refresh and try again." /> : null}
        {data?.state === "invalid" ? (
          <Message title="This link is no longer valid" text="It may have expired, been replaced by a newer link, or your consent was withdrawn." />
        ) : null}
        {data?.state === "withdrawn" ? (
          <Message title="Consent withdrawn" text="Your availability and any calendar connection have been deleted." />
        ) : null}

        {data?.state === "pending" ? (
          <div className="clash-row-in space-y-6">
            <header className="space-y-2">
              <ShieldCheck className="size-8 text-primary" aria-hidden />
              <h1 className="text-2xl font-bold">Share your availability with {data.organiser}?</h1>
              <p className="text-muted-foreground">Nothing is shared until you confirm.</p>
            </header>
            {data.ranges.length > 0 ? (
              <ul className="divide-y rounded-xl bg-muted/60 px-4">
                {data.ranges.map((r, i) => (
                  <li key={i} className="py-3">
                    <p className="font-medium">
                      {shortDate(r.start)} {r.start.slice(0, 4)}
                      {r.end !== r.start ? ` to ${shortDate(r.end)} ${r.end.slice(0, 4)}` : ""}
                    </p>
                    <p className="text-sm capitalize text-muted-foreground">{r.category}</p>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="rounded-xl bg-primary/5 p-4 text-sm leading-relaxed">{AVAILABILITY_CONSENT_TEXT}</p>
            <Button size="lg" className="w-full" loading={busy === "confirm"} onClick={() => act("confirm")}>
              Confirm and share
            </Button>
            <p className="text-center text-sm text-muted-foreground">Didn&apos;t ask for this? Just close this page.</p>
          </div>
        ) : null}

        {data?.state === "active" ? (
          <>
            <header className="space-y-2">
              <ShieldCheck className="size-8 text-primary" aria-hidden />
              <h1 className="text-2xl font-bold">Your availability</h1>
              <p className="text-muted-foreground">
                {data.organiser} can see when you&apos;re away and a general category. Keep this private link to make changes later.
              </p>
            </header>
            {calendarOutcome && OUTCOMES[calendarOutcome] ? (
              <p role="status" className="rounded-xl bg-muted p-3 text-sm">{OUTCOMES[calendarOutcome]}</p>
            ) : null}

            <section className="space-y-4">
              <h2 className="text-lg font-semibold">Dates you&apos;re away</h2>
              <RangeEditor ranges={ranges} onChange={setRanges} />
              <Button className="w-full" loading={busy === "save"} disabled={!!busy && busy !== "save"} onClick={() => act("save", { ranges: ranges.filter((r) => r.start || r.end || r.note) }, "Dates saved")}>
                Save dates
              </Button>
            </section>

            {data.providers.length > 0 || data.connections.length > 0 ? (
              <section className="space-y-4 border-t pt-8">
                <div>
                  <h2 className="text-lg font-semibold">Connect a calendar</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    We read free/busy times only and store the days you&apos;re busy, never event details. Busy days refresh daily.
                    {data.connections.length > 0 ? ` Currently ${data.calendarDays} busy ${data.calendarDays === 1 ? "day" : "days"}.` : ""}
                  </p>
                </div>
                {Array.from(new Set([...data.providers, ...data.connections.map((c) => c.provider)])).map((provider) => {
                  const conn = data.connections.find((c) => c.provider === provider)
                  const key = (conn ? "disconnect" : "connect") + provider
                  return (
                    <div key={provider} className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <CalendarDays className="size-5 text-primary" aria-hidden />
                        <div>
                          <p className="font-medium">{CALENDAR_LABELS[provider]}</p>
                          {conn ? (
                            <p className="text-sm text-muted-foreground">
                              {conn.failed ? "Last sync failed. Try reconnecting." : conn.lastSyncedAt ? `Synced ${new Date(conn.lastSyncedAt).toLocaleDateString()}` : "Connected"}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <Button variant="outline" loading={busy === key} disabled={!!busy && busy !== key} onClick={() => (conn ? act("disconnect", { provider }, "Calendar disconnected") : act("connect", { provider }))}>
                        {conn ? "Disconnect" : "Connect"}
                      </Button>
                    </div>
                  )
                })}
              </section>
            ) : null}

            <section className="space-y-3 border-t pt-8">
              <h2 className="text-lg font-semibold">Withdraw consent</h2>
              <p className="text-sm text-muted-foreground">Stop sharing and delete all your availability data.</p>
              <Button variant="outline" className="text-destructive" onClick={() => setConfirmWithdraw(true)}>
                Withdraw and delete
              </Button>
              <ConfirmDialog
                open={confirmWithdraw}
                onOpenChange={setConfirmWithdraw}
                title="Withdraw consent?"
                description="Your dates and calendar connections will be deleted. This can't be undone."
                confirmLabel="Withdraw and delete"
                destructive
                loading={busy === "withdraw"}
                onConfirm={() => act("withdraw")}
              />
            </section>
          </>
        ) : null}
      </div>
    </div>
  )
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="clash-fade-in space-y-2 py-12 text-center">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="text-muted-foreground">{text}</p>
    </div>
  )
}
