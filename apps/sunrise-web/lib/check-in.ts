/** Reward tokens by streak day (1–7). Day 7 then cycles back to day 1. */
export const CHECK_IN_REWARDS = [1, 1, 2, 2, 2, 3, 3] as const

export const CHECK_IN_TIMEZONE = "Asia/Kuala_Lumpur"

export type CheckInRow = {
  id: string
  user_id: string
  check_in_date: string
  streak_day: number
  tokens_awarded: number
  created_at: string
}

export function rewardForStreakDay(streakDay: number): number {
  const idx = Math.min(Math.max(streakDay, 1), 7) - 1
  return CHECK_IN_REWARDS[idx]
}

/** YYYY-MM-DD in Asia/Kuala_Lumpur for an instant (defaults to now). */
export function mytDateString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CHECK_IN_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)
}

/** Add calendar days to a YYYY-MM-DD string (UTC noon anchor avoids DST edge cases). */
export function addDaysToDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
  dt.setUTCDate(dt.getUTCDate() + days)
  return dt.toISOString().slice(0, 10)
}

export function yesterdayMyt(today: string = mytDateString()): string {
  return addDaysToDateString(today, -1)
}

/**
 * Derive next streak day from the most recent check-in vs today (MYT).
 * Returns streakDay 0 when already checked in today (caller should treat as claimed).
 */
export function nextStreakDay(
  last: Pick<CheckInRow, "check_in_date" | "streak_day"> | null,
  today: string = mytDateString(),
): { streakDay: number; alreadyCheckedIn: boolean } {
  if (!last) {
    return { streakDay: 1, alreadyCheckedIn: false }
  }

  const lastDate =
    typeof last.check_in_date === "string"
      ? last.check_in_date.slice(0, 10)
      : String(last.check_in_date).slice(0, 10)

  if (lastDate === today) {
    return { streakDay: last.streak_day, alreadyCheckedIn: true }
  }

  if (lastDate === yesterdayMyt(today)) {
    return { streakDay: (last.streak_day % 7) + 1, alreadyCheckedIn: false }
  }

  return { streakDay: 1, alreadyCheckedIn: false }
}
