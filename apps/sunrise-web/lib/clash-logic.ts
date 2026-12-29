export type AvailabilityCategory = "busy" | "travel" | "event"
export type ClashCategory = AvailabilityCategory | "wedding"
export type AvailabilitySource = "sunrise_event" | "self_declared" | "calendar"

export type Commitment = {
  contactId: string
  start: string
  end: string
  category: ClashCategory
  source: AvailabilitySource
}

export type ClashGuest = { id: string; firstName: string | null; lastName: string | null }

export type ClashEntry = {
  contactId: string
  name: string
  initials: string
  category: ClashCategory
  reason: string
}

export type ClashResponse = {
  total: number
  clashing: ClashEntry[]
  monthDots: Record<string, ClashCategory[]>
  suggestion: { date: string; clashCount: number } | null
}

export const SUGGESTION_WINDOW_DAYS = 21
export const MAX_DOTS = 3

const DAY_MS = 86_400_000

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

const toMs = (day: string) => Date.parse(`${day}T00:00:00Z`)
const fromMs = (ms: number) => new Date(ms).toISOString().slice(0, 10)

export function addDays(day: string, amount: number): string {
  return fromMs(toMs(day) + amount * DAY_MS)
}

export function diffDays(a: string, b: string): number {
  return Math.round((toMs(a) - toMs(b)) / DAY_MS)
}

export function weekdayOf(day: string): number {
  return new Date(toMs(day)).getUTCDay()
}

export function todayInMalaysia(now = new Date()): string {
  return new Date(now.getTime() + 8 * 3_600_000).toISOString().slice(0, 10)
}

/** First and last day of the Sunday-first grid shown for a YYYY-MM month. */
export function monthGridRange(month: string): { from: string; to: string } {
  const first = `${month}-01`
  const next = new Date(toMs(first))
  next.setUTCMonth(next.getUTCMonth() + 1)
  const last = fromMs(next.getTime() - DAY_MS)
  return { from: addDays(first, -weekdayOf(first)), to: addDays(last, 6 - weekdayOf(last)) }
}

export function queryRange(date: string, month: string): { from: string; to: string } {
  const grid = monthGridRange(month)
  const lo = addDays(date, -SUGGESTION_WINDOW_DAYS)
  const hi = addDays(date, SUGGESTION_WINDOW_DAYS)
  return { from: grid.from < lo ? grid.from : lo, to: grid.to > hi ? grid.to : hi }
}

/** Fixed wording only. Guest notes and other organisers' details never reach this output. */
export function genericReason(category: ClashCategory, source: AvailabilitySource): string {
  if (category === "wedding") return "Another wedding"
  if (category === "event") return "Another event"
  if (category === "travel") return "Travelling"
  return source === "calendar" ? "Busy · Calendar commitment" : "Busy · Personal commitment"
}

const PRIORITY: Record<ClashCategory, number> = { wedding: 0, event: 1, travel: 2, busy: 3 }

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  const first = Array.from(parts[0])[0]
  const last = parts.length > 1 ? Array.from(parts[parts.length - 1])[0] : ""
  return (first + last).toUpperCase()
}

function indexByDay(commitments: Commitment[], from: string, to: string) {
  const byDay = new Map<string, Map<string, Commitment>>()
  for (const item of commitments) {
    let day = item.start < from ? from : item.start
    const end = item.end > to ? to : item.end
    while (day <= end) {
      let guests = byDay.get(day)
      if (!guests) byDay.set(day, (guests = new Map()))
      const existing = guests.get(item.contactId)
      if (!existing || PRIORITY[item.category] < PRIORITY[existing.category]) guests.set(item.contactId, item)
      day = addDays(day, 1)
    }
  }
  return byDay
}

/**
 * Prefer the nearest clash-free date on the same weekday within ±21 days.
 * Otherwise pick the fewest clashes, breaking ties by same weekday, distance, then later date.
 */
export function suggestDate(
  date: string,
  today: string,
  countOn: (day: string) => number,
): { date: string; clashCount: number } | null {
  let best: { date: string; clashCount: number; offset: number; sameWeekday: boolean } | null = null
  const rank = (c: NonNullable<typeof best>) => [
    c.sameWeekday && c.clashCount === 0 ? 0 : 1,
    c.clashCount,
    c.sameWeekday ? 0 : 1,
    Math.abs(c.offset),
    c.offset > 0 ? 0 : 1,
  ]
  for (let offset = -SUGGESTION_WINDOW_DAYS; offset <= SUGGESTION_WINDOW_DAYS; offset++) {
    if (offset === 0) continue
    const candidateDate = addDays(date, offset)
    if (candidateDate < today) continue
    const candidate = {
      date: candidateDate,
      clashCount: countOn(candidateDate),
      offset,
      sameWeekday: offset % 7 === 0,
    }
    if (!best) {
      best = candidate
      continue
    }
    const a = rank(candidate)
    const b = rank(best)
    const i = a.findIndex((value, index) => value !== b[index])
    if (i >= 0 && a[i] < b[i]) best = candidate
  }
  return best ? { date: best.date, clashCount: best.clashCount } : null
}

export function buildClashResponse(input: {
  date: string
  month: string
  today: string
  guests: ClashGuest[]
  commitments: Commitment[]
}): ClashResponse {
  const guests = new Map(input.guests.map((g) => [g.id, g]))
  const known = input.commitments.filter((c) => guests.has(c.contactId))
  const range = queryRange(input.date, input.month)
  const byDay = indexByDay(known, range.from, range.to)

  const grid = monthGridRange(input.month)
  const monthDots: Record<string, ClashCategory[]> = {}
  for (const [day, entries] of byDay) {
    if (day < grid.from || day > grid.to) continue
    monthDots[day] = Array.from(entries.values())
      .map((c) => c.category)
      .sort((a, b) => PRIORITY[a] - PRIORITY[b])
      .slice(0, MAX_DOTS)
  }

  const clashing: ClashEntry[] = Array.from(byDay.get(input.date)?.values() ?? []).map((c) => {
    const guest = guests.get(c.contactId)!
    const name = [guest.firstName, guest.lastName].filter(Boolean).join(" ").trim() || "Guest"
    return {
      contactId: c.contactId,
      name,
      initials: initialsOf(name),
      category: c.category,
      reason: genericReason(c.category, c.source),
    }
  })
  clashing.sort((a, b) => a.name.localeCompare(b.name))

  return {
    total: guests.size,
    clashing,
    monthDots,
    suggestion: clashing.length > 0 ? suggestDate(input.date, input.today, (d) => byDay.get(d)?.size ?? 0) : null,
  }
}
