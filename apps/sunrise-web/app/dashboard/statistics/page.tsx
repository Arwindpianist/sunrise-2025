"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useBrand } from "@repo/ui/brand-provider"
import { useSupabase } from "@/components/providers/supabase-provider"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type BrandKey = "sunrise" | "sunset"
type ChannelKey = "email" | "telegram" | "discord" | "slack"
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

const CHANNELS: ChannelKey[] = ["email", "telegram", "discord", "slack"]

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
          className="bg-orange-500 transition-all"
          style={{ width: `${sunrisePct}%` }}
          title={`${sunriseLabel}: ${sunrise}`}
        />
        <div
          className="bg-primary transition-all"
          style={{ width: `${sunsetPct}%` }}
          title={`${sunsetLabel}: ${sunset}`}
        />
      </div>
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span>
          <span className="mr-1 inline-block h-2 w-2 rounded-full bg-orange-500" />
          {sunriseLabel}: {sunrise}
        </span>
        <span>
          <span className="mr-1 inline-block h-2 w-2 rounded-full bg-primary" />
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
    return (
      <div className="container mx-auto flex items-center justify-center px-4 py-16">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-foreground" />
      </div>
    )
  }

  return (
    <div className="container mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Statistics
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {isSunset
              ? "See how your shared wallet is used across Sunset memorial notices and Sunrise events."
              : "See how your shared wallet is used across Sunrise events and Sunset memorial notices."}
          </p>
        </div>
        <div className="flex gap-2">
          {([7, 30, 90] as RangeDays[]).map((days) => (
            <Button
              key={days}
              size="sm"
              variant={range === days ? "default" : "outline"}
              onClick={() => setRange(days)}
            >
              {days}d
            </Button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-foreground" />
        </div>
      ) : error ? (
        <p className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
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
                className="rounded-2xl border border-border/80 bg-card px-4 py-5"
              >
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {stat.label}
                </p>
                <p className="mt-2 text-3xl font-semibold tabular-nums text-foreground">
                  {stat.value}
                </p>
              </div>
            ))}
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
            <div className="overflow-x-auto rounded-2xl border border-border/80">
              <table className="w-full min-w-[32rem] text-left text-sm">
                <thead className="border-b border-border bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Channel</th>
                    <th className="px-4 py-3 font-medium">Sunrise msgs</th>
                    <th className="px-4 py-3 font-medium">Sunset msgs</th>
                    <th className="px-4 py-3 font-medium">Sunrise tokens</th>
                    <th className="px-4 py-3 font-medium">Sunset tokens</th>
                  </tr>
                </thead>
                <tbody>
                  {CHANNELS.map((channel) => (
                    <tr key={channel} className="border-b border-border/60 last:border-0">
                      <td className="px-4 py-3 capitalize text-foreground">{channel}</td>
                      <td className="px-4 py-3 tabular-nums text-muted-foreground">
                        {data.byBrandChannel.messages.sunrise[channel]}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-muted-foreground">
                        {data.byBrandChannel.messages.sunset[channel]}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-muted-foreground">
                        {Math.round(data.byBrandChannel.tokens.sunrise[channel])}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-muted-foreground">
                        {Math.round(data.byBrandChannel.tokens.sunset[channel])}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
                        isSunset ? "text-primary" : "text-orange-600",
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
