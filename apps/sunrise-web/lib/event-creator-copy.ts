import type { BrandId } from "@repo/shared-types"

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

// Hand-rolled so server and browser always agree (Intl renders "Sept" in some locales).
function parts(day: string) {
  const d = new Date(`${day}T00:00:00Z`)
  return { weekday: WEEKDAYS[d.getUTCDay()], date: d.getUTCDate(), month: MONTHS[d.getUTCMonth()], year: d.getUTCFullYear() }
}

/** "Sat 20 Mar" */
export function shortDate(day: string) {
  const p = parts(day)
  return `${p.weekday.slice(0, 3)} ${p.date} ${p.month.slice(0, 3)}`
}

/** "Saturday, 20 March" */
export function longDate(day: string) {
  const p = parts(day)
  return `${p.weekday}, ${p.date} ${p.month}`
}

/** "March 2027" */
export function monthLabel(month: string) {
  const p = parts(`${month}-01`)
  return `${p.month} ${p.year}`
}

/** "19:00" -> "7:00 PM" */
export function clockTime(time: string) {
  const [h, m] = time.split(":").map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return ""
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`
}

export const guestCount = (n: number) => `${n} ${n === 1 ? "guest" : "guests"}`

type Copy = {
  dateHeading: string
  commitmentsLegend: string
  suggestionLabel: string
  freeLabel: string
  busyLabel: string
  clashLabel: string
  clashHeadline: (count: number, total: number, day: string) => string
  noClashes: string
  suggestionNone: (total: number) => string
  suggestionFewest: (count: number, total: number) => string
  useDate: string
  dateChosen: string
  continueWith: (day: string) => string
  checking: string
  loadError: string
  timeLabel: string
  previewHeading: string
  awayHeading: string
  awayIntro: string
}

export const EVENT_CREATOR_COPY: Record<BrandId, Copy> = {
  sunrise: {
    dateHeading: "Choose a date",
    commitmentsLegend: "Guest commitments",
    suggestionLabel: "Suggested date",
    freeLabel: "Free",
    busyLabel: "Busy",
    clashLabel: "Clash",
    clashHeadline: (c, t, d) => `${c} of ${guestCount(t)} may have a clash on ${d}`,
    noClashes: "No known clashes for your guests",
    suggestionNone: (t) => `No clashes for your ${guestCount(t)}`,
    suggestionFewest: (c, t) => `Fewest clashes (${c} of ${t})`,
    useDate: "Use this date",
    dateChosen: "Date selected",
    continueWith: (d) => `Continue with ${d}`,
    checking: "Checking guest availability…",
    loadError: "We couldn't check guest availability. You can still pick a date.",
    timeLabel: "Start time",
    previewHeading: "Message preview",
    awayHeading: "Let organisers know when you're away",
    awayIntro: "Share dates you're unavailable so your host can pick a better day.",
  },
  sunset: {
    dateHeading: "Choose a service date",
    commitmentsLegend: "Guest commitments",
    suggestionLabel: "Suggested date",
    freeLabel: "Free",
    busyLabel: "Busy",
    clashLabel: "Clash",
    clashHeadline: (c, t, d) => `${c} of ${guestCount(t)} may be unable to attend on ${d}`,
    noClashes: "No known conflicts for your guests",
    suggestionNone: (t) => `No known conflicts for your ${guestCount(t)}`,
    suggestionFewest: (c, t) => `Fewest guests unavailable (${c} of ${t})`,
    useDate: "Use this date",
    dateChosen: "Date selected",
    continueWith: (d) => `Continue with ${d}`,
    checking: "Checking guest availability…",
    loadError: "We couldn't check guest availability. You can still choose a date.",
    timeLabel: "Service time",
    previewHeading: "Message preview",
    awayHeading: "Let organisers know when you're away",
    awayIntro: "Share dates you are unavailable so those organising can take this into account.",
  },
}
