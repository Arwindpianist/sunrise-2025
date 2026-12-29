"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useBrand } from "@repo/ui/brand-provider"
import { useSupabase } from "@/components/providers/supabase-provider"
import { PageHeader } from "@/components/ui/page-header"
import { ErrorState } from "@/components/ui/error-state"
import { StatsSkeleton } from "@/components/ui/page-skeleton"
import { cn } from "@/lib/utils"
import { ALL_CHANNELS, CHANNEL_LABELS, type SendChannel } from "@/lib/channel-rates"

type BrandKey = "sunrise" | "sunset"
type ChannelKey = SendChannel
type RangeDays = 7 | 30 | 90

type StatsPayload = {
  rangeDays: number
  totals: { tokensBurned: number; messagesSent: number; eventsCreated: number }
  byBrand: {
    events: Record<BrandKey, number>
    tokens: Record<BrandKey, number>
    messages: Record<BrandKey, number>
  }
  byBrandChannel: {
    tokens: Record<BrandKey, Record<ChannelKey, number>>
    messages: Record<BrandKey, Record<ChannelKey, number>>
  }
  messagesOverTime: Array<{ date: string; messages: number }>
  recentActivity: Array<{
    id: string
    at: string
    brand: BrandKey | null
    channel: string | null
    tokens: number
    description: string
    eventTitle: string | null
  }>
  attributionNote: string
}

const CHANNELS: ChannelKey[] = ALL_CHANNELS

function MixBar({
  sunrise,
  sunset,
  sunriseLabel = "Sunrise",
  sunsetLabel = "Sunset",
}: {
  sunrise: number
  sunset: number
  sunriseLabel?: string
  sunsetLabel?: string
}) {
  const total = sunrise + sunset
  const sunrisePct = total > 0 ? (sunrise / total) * 100 : 0
  const sunsetPct = total > 0 ? (sunset / total) * 100 : 0

  return (
    <div className="space-y-2">
      <div className="flex h-3 overflow-hidden rounded-full bg-muted">
        <div
          className="bg-primary transition-all"
          style={{ width: `${sunrisePct}%` }}
          title={`${sunriseLabel}: ${sunrise}`}
        />
        <div
          className="bg-foreground/70 transition-all"
          style={{ width: `${sunsetPct}%` }}
          title={`${sunsetLabel}: ${sunset}`}
        />
      </div>
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span>
          <span className="mr-1 inline-block h-2 w-2 rounded-full bg-primary" />
          {sunriseLabel}: {sunrise}
        </span>
        <span>
          <span className="mr-1 inline-block h-2 w-2 rounded-full bg-foreground/70" />
          {sunsetLabel}: {sunset}
        </span>
      </div>
    </div>
  )
}

export default function StatisticsPage() {
  const isSunset = useBrand() === "sunset"
  const router = useRouter()
  const { user } = useSupabase()
  const [range, setRange] = useState<RangeDays>(30)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<StatsPayload | null>(null)

  const load = useCallback(async (days: RangeDays) => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/dashboard/statistics?range=${days}`, {
        credentials: "include",
      })
      if (res.status === 401) {
        router.push("/login")
        return
      }
      if (!res.ok) {
        throw new Error("Failed to load statistics")
      }
      const payload = (await res.json()) as StatsPayload
      setData(payload)
    } catch (err) {
      console.error(err)
      setError("Could not load statistics. Try again in a moment.")
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    if (!user) {
      router.push("/login")
      return
    }
    void load(range)
  }, [user, range, load, router])

  if (!user) {
    return <StatsSkeleton />
  }

  return (
    <div className="container mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader
          className="mb-0"
          title="Statistics"
          description={
            isSunset
              ? "See how your shared wallet is used across Sunset memorial notices and Sunrise events."
              : "See how your shared wallet is used across Sunrise events and Sunset memorial notices."
          }
        />
        <div className="flex rounded-[10px] bg-brand-soft p-1" role="tablist" aria-label="Date range">
          {([7, 30, 90] as RangeDays[]).map((days) => (
            <button
              key={days}
              type="button"
              role="tab"
              aria-selected={range === days}
              className={cn(
                "min-h-9 flex-1 rounded-[7px] px-3 text-sm font-semibold",
                range === days ? "bg-card text-primary shadow-xs" : "text-muted-foreground",
              )}
              onClick={() => setRange(days)}
            >
              {days}d
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <StatsSkeleton />
      ) : error ? (
        <ErrorState
          title="Could not load statistics"
          description={error}
          onRetry={() => {
            void load(range)
          }}
        />
      ) : data ? (
        <div className="space-y-10">
          <section className="grid gap-4 sm:grid-cols-3">
            {[
              { label: "Tokens burned", value: Math.round(data.totals.tokensBurned) },
              { label: "Messages sent", value: data.totals.messagesSent },
              {
                label: isSunset ? "Notices & events" : "Events & notices",
                value: data.totals.eventsCreated,
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-[12px] border border-border bg-card px-4 py-4 shadow-[var(--shadow-card)]"
              >
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {stat.label}
                </p>
                <p className="mt-2 text-[27px] font-[750] tracking-[-0.03em] tabular-nums text-foreground">
                  {stat.value}
                </p>
              </div>
            ))}
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-semibold tracking-tight">Messages over time</h2>
            <div className="rounded-[12px] border border-border bg-card p-4 shadow-[var(--shadow-card)]">
              {(() => {
                const series = data.messagesOverTime ?? []
                const max = Math.max(1, ...series.map((point) => point.messages))
                return (
                  <div className="flex h-40 items-end gap-1" role="img" aria-label="Messages sent over time">
                    {series.map((point) => (
                      <div key={point.date} className="flex min-w-0 flex-1 flex-col items-center justify-end">
                        <div
                          className="w-full rounded-t bg-primary"
                          style={{ height: `${Math.max(4, (point.messages / max) * 100)}%` }}
                          title={`${point.date}: ${point.messages}`}
                        />
                      </div>
                    ))}
                  </div>
                )
              })()}
              <p className="mt-3 text-xs text-muted-foreground">
                Daily sent messages across channels for the selected range.
              </p>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-semibold tracking-tight">Brand mix</h2>
            <div className="space-y-6 rounded-2xl border border-border/80 bg-card/60 p-4 sm:p-5">
              <div>
                <p className="mb-2 text-sm font-medium text-foreground">Tokens</p>
                <MixBar sunrise={data.byBrand.tokens.sunrise} sunset={data.byBrand.tokens.sunset} />
              </div>
              <div>
                <p className="mb-2 text-sm font-medium text-foreground">Messages</p>
                <MixBar
                  sunrise={data.byBrand.messages.sunrise}
                  sunset={data.byBrand.messages.sunset}
                />
              </div>
              <div>
                <p className="mb-2 text-sm font-medium text-foreground">
                  {isSunset ? "Notices / events created" : "Events / notices created"}
                </p>
                <MixBar sunrise={data.byBrand.events.sunrise} sunset={data.byBrand.events.sunset} />
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-semibold tracking-tight">By channel</h2>
            <div className="space-y-2">
              {CHANNELS.map((channel) => (
                <div key={channel} className="rounded-[12px] border border-border bg-card px-4 py-3 shadow-[var(--shadow-card)]">
                  <p className="text-sm font-semibold text-foreground">{CHANNEL_LABELS[channel]}</p>
                  <dl className="mt-2 grid grid-cols-2 gap-2 text-[13.5px]">
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">Sunrise msgs</dt>
                      <dd className="font-semibold tabular-nums">{data.byBrandChannel.messages.sunrise[channel]}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">Sunset msgs</dt>
                      <dd className="font-semibold tabular-nums">{data.byBrandChannel.messages.sunset[channel]}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">Sunrise tokens</dt>
                      <dd className="font-semibold tabular-nums">{Math.round(data.byBrandChannel.tokens.sunrise[channel])}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">Sunset tokens</dt>
                      <dd className="font-semibold tabular-nums">{Math.round(data.byBrandChannel.tokens.sunset[channel])}</dd>
                    </div>
                  </dl>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-semibold tracking-tight">Recent activity</h2>
            {data.recentActivity.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border/80 px-4 py-8 text-center text-sm text-muted-foreground">
                No attributed usage in this range yet. New sends will show brand and channel here.
              </p>
            ) : (
              <ul className="divide-y divide-border rounded-2xl border border-border/80">
                {data.recentActivity.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {item.eventTitle || item.description}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(item.at).toLocaleString()}
                        {item.channel ? ` · ${item.channel}` : ""}
                        {item.brand ? ` · ${item.brand}` : " · unattributed"}
                      </p>
                    </div>
                    <p
                      className={cn(
                        "shrink-0 text-sm tabular-nums font-medium",
                        isSunset ? "text-primary" : "text-primary",
                      )}
                    >
                      −{item.tokens} tok
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <p className="text-xs leading-relaxed text-muted-foreground">{data.attributionNote}</p>
        </div>
      ) : null}
    </div>
  )
}
