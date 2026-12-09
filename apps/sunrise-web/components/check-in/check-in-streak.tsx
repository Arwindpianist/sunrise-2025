"use client"

import { Check, Crown, Sparkles } from "lucide-react"
import { useBrand } from "@repo/ui/brand-provider"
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
  const isSunset = useBrand() === "sunset"

  return (
    <div className="relative">
      <div
        className={cn(
          "pointer-events-none absolute left-[6%] right-[6%] top-[42%] hidden h-0.5 sm:block",
          isSunset
            ? "bg-gradient-to-r from-rose-500/25 via-orange-400/30 to-indigo-500/35"
            : "bg-gradient-to-r from-amber-400/30 via-orange-400/35 to-amber-500/30",
        )}
        aria-hidden
      />
      <div className="-mx-1 flex snap-x snap-mandatory gap-2 overflow-x-auto px-1 pb-2 [mask-image:linear-gradient(to_right,black_85%,transparent)] sm:grid sm:grid-cols-7 sm:overflow-visible sm:pb-0 sm:[mask-image:none]">
        {rewardSchedule.map((reward, index) => {
          const day = index + 1
          const completed = checkedInToday
            ? day <= currentStreakDay
            : day < nextStreakDay
          const isNext = !checkedInToday && day === nextStreakDay
          const isMilestone = day === 7

          return (
            <div
              key={day}
              className={cn(
                "relative flex min-w-[4.25rem] flex-1 snap-start flex-col items-center rounded-2xl border px-2 py-3 text-center transition-all duration-200 sm:min-w-0",
                completed &&
                  (isSunset
                    ? "border-rose-500/35 bg-gradient-to-b from-rose-500/20 to-indigo-500/10 shadow-sm"
                    : "border-amber-500/40 bg-gradient-to-b from-amber-400/25 to-orange-500/10 shadow-sm"),
                isNext &&
                  (isSunset
                    ? "z-10 scale-[1.03] border-2 border-rose-500/70 bg-gradient-to-b from-rose-500/25 to-card shadow-[0_0_0_4px_rgba(244,63,94,0.12)]"
                    : "z-10 scale-[1.03] border-2 border-amber-500 bg-gradient-to-b from-amber-400/30 to-card shadow-[0_0_0_4px_rgba(245,158,11,0.15)]"),
                !completed &&
                  !isNext &&
                  (isSunset
                    ? "border-border/70 bg-card/80"
                    : "border-black/5 bg-white/90 dark:border-border/70 dark:bg-card/80"),
                isMilestone && !completed && !isNext && "ring-1 ring-amber-400/40",
              )}
            >
              {isNext ? (
                <span
                  className={cn(
                    "absolute -top-1 right-2 size-2 animate-pulse rounded-full",
                    isSunset ? "bg-rose-500" : "bg-amber-500",
                  )}
                  aria-hidden
                />
              ) : null}

              <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Day {day}
              </span>

              <div
                className={cn(
                  "mt-2 flex size-8 items-center justify-center rounded-full transition-all duration-200",
                  completed &&
                    (isSunset
                      ? "bg-gradient-to-br from-rose-500 to-orange-500 text-white"
                      : "bg-gradient-to-br from-amber-500 to-orange-500 text-white"),
                  isNext &&
                    (isSunset
                      ? "bg-rose-500/15 text-rose-600 dark:text-rose-300"
                      : "bg-amber-500/20 text-amber-700 dark:text-amber-300"),
                  !completed && !isNext && "bg-muted/60 text-muted-foreground",
                )}
              >
                {completed ? (
                  <Check className="size-4" strokeWidth={2.5} />
                ) : isMilestone ? (
                  <Crown className="size-4" />
                ) : isNext ? (
                  <Sparkles className="size-3.5" />
                ) : (
                  <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">
                    ·
                  </span>
                )}
              </div>

              <span
                className={cn(
                  "mt-2 text-xs font-semibold tabular-nums",
                  completed || isNext
                    ? isSunset
                      ? "text-rose-700 dark:text-rose-300"
                      : "text-amber-700 dark:text-amber-300"
                    : "text-muted-foreground",
                  isMilestone && !completed && "text-amber-700 dark:text-amber-300",
                )}
              >
                {completed ? "Done" : `+${reward}`}
              </span>

              {isMilestone ? (
                <span className="mt-1 text-[9px] font-medium uppercase tracking-wider text-amber-600/90 dark:text-amber-400/90">
                  Peak
                </span>
              ) : null}
            </div>
          )
        })}
      </div>
      <p className="mt-1 text-center text-[10px] text-muted-foreground sm:hidden">Swipe to see all 7 days</p>
    </div>
  )
}
