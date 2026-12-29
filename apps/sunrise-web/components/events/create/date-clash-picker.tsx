"use client"

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react"
import { CalendarCheck, Check, CheckCircle2, ChevronLeft, ChevronRight, Sparkles, TriangleAlert } from "lucide-react"
import { useBrand } from "@repo/ui/brand-provider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { addDays, diffDays, monthGridRange, todayInMalaysia, type ClashCategory, type ClashResponse } from "@/lib/clash-logic"
import { EVENT_CREATOR_COPY, longDate, monthLabel, shortDate } from "@/lib/event-creator-copy"
import { cn } from "@/lib/utils"
import type { AcceptedSuggestion } from "./types"
import { buildDemoClashResponse } from "@/lib/sunrise-demo-data"
import { buildSunsetDemoClashResponse } from "@/lib/sunset-demo-data"

const WEEK = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]
const DEBOUNCE_MS = 300
const VISIBLE_ROWS = 3
const FADE_MS = 320

const PILLS: Record<ClashCategory, { label: string; className: string }> = {
  busy: { label: "Busy", className: "bg-pill-busy text-pill-busy-foreground" },
  travel: { label: "Travel", className: "bg-pill-travel text-pill-travel-foreground" },
  event: { label: "Event", className: "bg-pill-event text-pill-event-foreground" },
  wedding: { label: "Wedding", className: "bg-pill-event text-pill-event-foreground" },
}

// Keep "Sat 13 Mar" on one line.
const nowrapDate = (day: string) => shortDate(day).replace(/ /g, "\u00a0")

const stagger = (i: number) => ({ "--stagger": i }) as CSSProperties
const isEventClash = (c: ClashCategory) => c === "event" || c === "wedding"

function shiftMonth(month: string, by: number) {
  const d = new Date(`${month}-01T00:00:00Z`)
  d.setUTCMonth(d.getUTCMonth() + by)
  return d.toISOString().slice(0, 7)
}

type Loaded = ClashResponse & { date: string; month: string; audience: string }

type Props = {
  title: string
  value: string
  audience: string
  accepted: AcceptedSuggestion | null
  error?: string
  onChange: (value: string) => void
  onAccept: (accepted: AcceptedSuggestion | null) => void
  demo?: boolean
}

export default function DateClashPicker({ title, value, audience, accepted, error, onChange, onAccept, demo = false }: Props) {
  const isSunset = useBrand() === "sunset"
  const copy = EVENT_CREATOR_COPY[isSunset ? "sunset" : "sunrise"]
  const today = todayInMalaysia()
  const [date = "", valueTime] = value ? value.split("T") : []
  const [draftTime, setDraftTime] = useState(isSunset ? "11:00" : "19:00")
  const time = valueTime?.slice(0, 5) || draftTime

  const [month, setMonth] = useState((date || today).slice(0, 7))
  const [data, setData] = useState<Loaded | null>(null)
  const [failed, setFailed] = useState(false)
  const [signedOut, setSignedOut] = useState(false)
  const [retry, setRetry] = useState(0)
  const [expandedFor, setExpandedFor] = useState<string | null>(null)
  const [leaving, setLeaving] = useState<Loaded | null>(null)
  const cache = useRef(new Map<string, Loaded>())
  const grid = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const key = `${date}|${month}|${audience}`
    setFailed(false)
    setSignedOut(false)
    const hit = cache.current.get(key)
    if (hit) {
      setData(hit)
      return
    }
    if (demo) {
      const sample = isSunset
        ? buildSunsetDemoClashResponse({ date, month, audience })
        : buildDemoClashResponse({ date, month, audience })
      const loaded: Loaded = { ...sample, date, month, audience }
      cache.current.set(key, loaded)
      setData(loaded)
      return
    }
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const query = new URLSearchParams({ month, audience })
        if (date) query.set("date", date)
        const res = await fetch(`/api/events/clashes?${query}`, { signal: controller.signal })
        // Signed-out visitors can still pick a date without a live clash check.
        if (res.status === 401) {
          if (!controller.signal.aborted) {
            setData(null)
            setSignedOut(true)
          }
          return
        }
        if (!res.ok) throw new Error()
        const loaded: Loaded = { ...(await res.json()), date, month, audience }
        cache.current.set(key, loaded)
        if (!controller.signal.aborted) setData(loaded)
      } catch {
        if (!controller.signal.aborted) setFailed(true)
      }
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [date, month, audience, retry, demo])

  useEffect(() => {
    if (!leaving) return
    const timer = setTimeout(() => setLeaving(null), FADE_MS)
    return () => clearTimeout(timer)
  }, [leaving])

  const scoped = data?.audience === audience ? data : null
  const forDate = date && scoped?.date === date ? scoped : null
  const dots = scoped?.month === month ? scoped.monthDots : {}
  const chosen = accepted && accepted.date === date && accepted.audience === audience ? accepted : null
  const suggestion = chosen
    ? chosen
    : forDate?.suggestion
      ? { ...forDate.suggestion, total: forDate.total, audience }
      : null

  const { from, to } = monthGridRange(month)
  const days = Array.from({ length: diffDays(to, from) + 1 }, (_, i) => addDays(from, i))
  const rows = days.length / 7
  const selectedIndex = days.indexOf(date)

  const select = (day: string) => {
    onAccept(null)
    setLeaving(null)
    onChange(`${day}T${time}`)
    setMonth(day.slice(0, 7))
  }

  const accept = () => {
    if (!forDate || !suggestion) return
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    setLeaving(reduced ? null : forDate)
    onAccept(suggestion)
    onChange(`${suggestion.date}T${time}`)
    setMonth(suggestion.date.slice(0, 7))
  }

  const focusDay = selectedIndex >= 0 ? date : days.includes(today) && today.startsWith(month) ? today : `${month}-01`
  const onGridKey = (event: KeyboardEvent) => {
    const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key]
    const current = (event.target as HTMLElement).dataset.day
    if (!offset || !current) return
    event.preventDefault()
    const next = addDays(current, offset)
    if (!days.includes(next)) return
    grid.current?.querySelector<HTMLButtonElement>(`[data-day="${next}"]`)?.focus()
  }

  const clashCard = chosen ? leaving : forDate && forDate.clashing.length > 0 ? forDate : null
  const expanded = clashCard && expandedFor === clashCard.date
  const SuggestionIcon = isSunset ? CalendarCheck : Sparkles
  let dotOrder = 0

  return (
    <section id="event-date" tabIndex={-1} aria-labelledby="date-heading" className="space-y-4 outline-none">
      <header>
        <h2 id="date-heading" className="text-xl font-semibold tracking-tight">
          {copy.dateHeading} <span className="text-destructive" aria-hidden>*</span>
        </h2>
        <p className={cn("truncate text-sm text-muted-foreground", !title.trim() && "hidden")}>{title}</p>
      </header>

      <div className="grid items-start gap-4 md:grid-cols-2 md:gap-6">
        <div className="space-y-4">
          <div className="rounded-xl border bg-card p-2 shadow-xs sm:p-4">
            <div className="mb-2 flex items-center justify-between gap-2 pl-2">
              <p className="font-semibold" aria-live="polite">{monthLabel(month)}</p>
              <div className="flex">
                <Button type="button" variant="ghost" size="icon" aria-label="Previous month" disabled={month <= today.slice(0, 7)} onClick={() => setMonth(shiftMonth(month, -1))}>
                  <ChevronLeft aria-hidden />
                </Button>
                <Button type="button" variant="ghost" size="icon" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}>
                  <ChevronRight aria-hidden />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-7 text-center text-xs font-medium text-muted-foreground" aria-hidden>
              {WEEK.map((d) => <span key={d} className="py-1">{d}</span>)}
            </div>

            <div ref={grid} className="relative" onKeyDown={onGridKey} role="group" aria-label={monthLabel(month)}>
              {selectedIndex >= 0 ? (
                <div
                  aria-hidden
                  className="pointer-events-none absolute left-0 top-0 p-0.5 transition-transform duration-motion-slow ease-motion"
                  style={{
                    width: `${100 / 7}%`,
                    height: `${100 / rows}%`,
                    transform: `translate(${(selectedIndex % 7) * 100}%, ${Math.floor(selectedIndex / 7) * 100}%)`,
                  }}
                >
                  <div className="size-full rounded-lg bg-primary shadow-sm" />
                </div>
              ) : null}

              <div className="grid grid-cols-7">
                {days.map((day) => {
                  const selected = day === date
                  const outside = !day.startsWith(month)
                  const past = day < today
                  const suggested = suggestion?.date === day
                  const dayDots = dots[day] ?? []
                  const hasDots = dayDots.length > 0 || suggested
                  const order = hasDots ? dotOrder++ : 0
                  const busy = dayDots.some((c) => c === "busy" || c === "travel")
                  const clash = dayDots.some((c) => c === "event" || c === "wedding")
                  const status = [
                    !past && !busy && !clash && copy.freeLabel,
                    busy && copy.busyLabel,
                    clash && "Event",
                    clash && copy.clashLabel,
                    suggested && copy.suggestionLabel,
                  ].filter(Boolean).join(", ")
                  return (
                    <button
                      key={day}
                      type="button"
                      data-day={day}
                      disabled={past}
                      tabIndex={day === focusDay ? 0 : -1}
                      aria-pressed={selected}
                      aria-current={day === today ? "date" : undefined}
                      aria-label={`${longDate(day)} ${day.slice(0, 4)}${status ? `, ${status}` : ""}`}
                      onClick={() => select(day)}
                      className={cn(
                        "relative flex aspect-square min-h-11 min-w-0 flex-col items-center justify-center rounded-lg text-sm font-medium outline-none transition-colors duration-motion-fast ease-motion focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/60",
                        selected ? "z-[1] bg-primary text-primary-foreground" : "hover:bg-accent",
                        !selected && (outside || past) && "text-muted-foreground/50",
                        !selected && day === today && "font-bold text-primary",
                      )}
                    >
                      <span className="-mt-1">{Number(day.slice(8))}</span>
                      <span className="absolute inset-x-0 bottom-1 sm:bottom-1.5 flex h-1.5 justify-center" aria-hidden>
                        {hasDots ? (
                          <span key={month} className={cn("clash-dots-in flex gap-0.5", outside && !selected && "[&>span]:opacity-50")} style={stagger(order)}>
                            {(suggested ? dayDots.slice(0, 2) : dayDots).map((c, i) => (
                              <span
                                key={i}
                                title={isEventClash(c) ? copy.clashLabel : copy.busyLabel}
                                className={cn(
                                  "size-1.5",
                                  isEventClash(c) ? "rounded-[1px] rotate-45" : "rounded-full",
                                  selected ? "bg-primary-foreground" : isEventClash(c) ? "bg-clash-dot-event" : "bg-clash-dot",
                                )}
                              />
                            ))}
                            {suggested ? <span title={copy.suggestionLabel} className={cn("size-1.5 rounded-full", selected ? "bg-primary-foreground" : "bg-suggest-dot")} /> : null}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 border-t px-2 pb-1 pt-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-clash-dot" aria-hidden />{copy.busyLabel}</span>
              <span className="flex items-center gap-1.5"><span className="size-2 rotate-45 rounded-[1px] bg-clash-dot-event" aria-hidden />{copy.clashLabel}</span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-suggest-dot" aria-hidden />{copy.suggestionLabel}</span>
              <span>{copy.freeLabel}: no dot</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <label htmlFor="event-time" className="text-sm font-medium">{copy.timeLabel}</label>
            <Input
              id="event-time"
              type="time"
              value={time}
              className="h-11 w-36"
              onChange={(e) => {
                if (!e.target.value) return
                setDraftTime(e.target.value)
                if (date) onChange(`${date}T${e.target.value}`)
              }}
            />
          </div>
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        </div>

        <div className={cn("flex flex-col gap-4", !date && !failed && "max-md:hidden")} aria-live="polite">
          {failed ? (
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              {copy.loadError}
              <Button type="button" variant="outline" size="sm" onClick={() => setRetry((n) => n + 1)}>Try again</Button>
            </div>
          ) : null}

          {date && !forDate && !failed && !chosen && !signedOut ? <p className="text-sm text-muted-foreground">{copy.checking}</p> : null}

          {clashCard ? (
            <div
              key={clashCard.date}
              data-testid="clash-card"
              aria-hidden={chosen ? true : undefined}
              className={cn(
                "rounded-[12px] border border-clash-border bg-card p-4 shadow-[var(--shadow-card)] transition-opacity duration-motion-slow ease-motion",
                chosen && "pointer-events-none opacity-0",
              )}
            >
              <h3 className="flex items-start gap-2 text-sm font-semibold">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-clash-icon" aria-hidden />
                {copy.clashHeadline(clashCard.clashing.length, clashCard.total, nowrapDate(clashCard.date))}
              </h3>
              <ul className="mt-4 space-y-3">
                {(expanded ? clashCard.clashing : clashCard.clashing.slice(0, VISIBLE_ROWS)).map((guest, i) => (
                  <li key={guest.contactId} className="clash-row-in flex items-center gap-3" style={stagger(Math.min(i, 8))}>
                    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold", PILLS[guest.category].className)} aria-hidden>
                      {guest.initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{guest.name}</p>
                      <p className="text-xs text-muted-foreground">{guest.reason}</p>
                    </div>
                    <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium", PILLS[guest.category].className)}>
                      {PILLS[guest.category].label}
                    </span>
                  </li>
                ))}
              </ul>
              {clashCard.clashing.length > VISIBLE_ROWS ? (
                <button
                  type="button"
                  aria-expanded={!!expanded}
                  onClick={() => setExpandedFor(expanded ? null : clashCard.date)}
                  className="mt-2 min-h-11 text-sm font-medium text-primary hover:underline md:min-h-8"
                >
                  {expanded ? "Show less" : `+${clashCard.clashing.length - VISIBLE_ROWS} more`}
                </button>
              ) : null}
            </div>
          ) : null}

          {suggestion ? (
            <div className="rounded-xl border border-suggest-border bg-suggest-bg p-4" data-testid="suggestion-card">
              <p className="flex items-center gap-1.5 text-sm font-medium text-suggest-fg">
                <SuggestionIcon className="size-4" aria-hidden />
                {copy.suggestionLabel}
              </p>
              <p className="mt-1 text-lg font-bold">{longDate(suggestion.date)}</p>
              <p className="text-sm text-muted-foreground">
                {suggestion.clashCount === 0 ? copy.suggestionNone(suggestion.total) : copy.suggestionFewest(suggestion.clashCount, suggestion.total)}
              </p>
              {chosen ? (
                <p className="clash-fade-in mt-3 flex min-h-10 items-center gap-2 text-sm font-medium text-suggest-fg">
                  <Check className="size-4" aria-hidden /> {copy.dateChosen}
                </p>
              ) : (
                <Button type="button" className="mt-3 w-full" onClick={accept}>{copy.useDate}</Button>
              )}
            </div>
          ) : null}

          {!chosen && forDate && forDate.clashing.length === 0 ? (
            <p className="clash-fade-in flex items-center gap-2 text-sm text-suggest-fg">
              <CheckCircle2 className="size-4 shrink-0" aria-hidden />
              {copy.noClashes}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  )
}
