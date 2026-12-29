import { addDays, todayInMalaysia } from "./clash-logic"

export type BusyBlock = { start: number; end: number }

/** Collapses busy intervals into consecutive-day ranges in Malaysia time. */
export function busyDaysToRanges(blocks: BusyBlock[], from: string, to: string): { start: string; end: string }[] {
  const days = new Set<string>()
  for (const block of blocks) {
    if (!(block.end > block.start)) continue
    let day = todayInMalaysia(new Date(block.start))
    // End is exclusive, so an event finishing at midnight does not mark the next day.
    let last = todayInMalaysia(new Date(block.end - 1))
    if (day < from) day = from
    if (last > to) last = to
    for (; day <= last; day = addDays(day, 1)) days.add(day)
  }
  const ranges: { start: string; end: string }[] = []
  for (const day of Array.from(days).sort()) {
    const prev = ranges[ranges.length - 1]
    if (prev && addDays(prev.end, 1) === day) prev.end = day
    else ranges.push({ start: day, end: day })
  }
  return ranges
}
