"use client"

import { cn } from "@/lib/utils"
import { CHECK_IN_REWARDS } from "@/lib/check-in"

type CheckInStreakProps = {
  /** 1–7 when highlighting progress; 0 means none claimed today */
  currentStreakDay: number
  checkedInToday: boolean
  nextStreakDay: number
  rewardSchedule?: readonly number[]
}

export function CheckInStreak({
  currentStreakDay,
  checkedInToday,
  nextStreakDay,
  rewardSchedule = CHECK_IN_REWARDS,
}: CheckInStreakProps) {
  return (
    <div className="grid grid-cols-7 gap-2">
      {rewardSchedule.map((reward, index) => {
        const day = index + 1
        const completed = checkedInToday
          ? day <= currentStreakDay
          : day < nextStreakDay
        const isNext = !checkedInToday && day === nextStreakDay
        return (
          <div
            key={day}
            className={cn(
              "flex flex-col items-center rounded-xl border px-1 py-3 text-center transition-colors",
              completed && "border-primary/40 bg-primary/10",
              isNext && "border-primary bg-primary/15 shadow-sm",
              !completed && !isNext && "border-border/80 bg-card",
            )}
          >
            <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              D{day}
            </span>
            <span
              className={cn(
                "mt-1 text-sm font-semibold",
                completed || isNext ? "text-primary" : "text-muted-foreground",
              )}
            >
              +{reward}
            </span>
          </div>
        )
      })}
    </div>
  )
}
