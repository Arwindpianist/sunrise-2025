import { diffDays, isIsoDate, addDays, type AvailabilityCategory } from "./clash-logic"

export type AwayRange = {
  start: string
  end: string
  category: AvailabilityCategory
  note?: string
}

export const AWAY_CATEGORIES: { value: AvailabilityCategory; label: string }[] = [
  { value: "busy", label: "Busy" },
  { value: "travel", label: "Travel" },
  { value: "event", label: "Event" },
]

export const MAX_RANGES = 20
export const MAX_NOTE = 140

export const AVAILABILITY_CONSENT_TEXT =
  "I consent under the Personal Data Protection Act 2010 (Malaysia) to Sunrise Sunset Services processing my availability. " +
  "This organiser will see only the dates I am unavailable and a general category (Busy, Travel, Event or Wedding), " +
  "including days I have been invited to other Sunrise or Sunset events. My notes and event details stay private. " +
  "I can withdraw at any time and my availability will be deleted."

export type ConfirmVia = "email" | "telegram"

export type OptInPayload = { consent: true; ranges: AwayRange[]; confirmVia: ConfirmVia }

export type OptInResult = { status: "sent"; via: ConfirmVia } | { status: "failed"; error: string }

export type CalendarProvider = "google" | "microsoft"

export const CALENDAR_LABELS: Record<CalendarProvider, string> = {
  google: "Google Calendar",
  microsoft: "Microsoft Outlook",
}

export type AvailabilityState =
  | { state: "invalid" }
  | { state: "pending"; organiser: string; ranges: AwayRange[] }
  | {
      state: "active"
      organiser: string
      ranges: AwayRange[]
      connections: { provider: CalendarProvider; lastSyncedAt: string | null; failed: boolean }[]
      providers: CalendarProvider[]
      calendarDays: number
    }

export function parseRanges(input: unknown, today: string): { ranges: AwayRange[] } | { error: string } {
  if (input === undefined || input === null) return { ranges: [] }
  if (!Array.isArray(input)) return { error: "Dates are invalid." }
  if (input.length > MAX_RANGES) return { error: `Add up to ${MAX_RANGES} date ranges.` }
  const ranges: AwayRange[] = []
  for (const raw of input as Partial<AwayRange>[]) {
    const start = raw?.start
    const end = raw?.end || start
    if (!isIsoDate(start) || !isIsoDate(end)) return { error: "Choose a valid date for each entry." }
    if (end < start) return { error: "An end date is before its start date." }
    if (diffDays(end, start) > 365 || start > addDays(today, 730)) return { error: "Choose dates within the next two years." }
    if (!AWAY_CATEGORIES.some((c) => c.value === raw.category)) return { error: "Choose Busy, Travel or Event." }
    const note = typeof raw.note === "string" ? raw.note.trim().slice(0, MAX_NOTE) : ""
    ranges.push({ start, end, category: raw.category as AvailabilityCategory, ...(note ? { note } : {}) })
  }
  return { ranges }
}
