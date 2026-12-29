"use client"

import { ExternalLink, Moon } from "lucide-react"

import { cn } from "@/lib/utils"

const SUNSET_URL = process.env.NEXT_PUBLIC_SUNSET_URL ?? "https://sunset-2025.com"

type SunsetProductHintProps = {
  className?: string
}

/**
 * Shown in-app where users craft messages (e.g. event templates) that may be somber or sensitive.
 * Positions Sunset as a full product, not a theme toggle.
 */
export function SunsetProductHint({ className }: SunsetProductHintProps) {
  return (
    <div
      role="note"
      className={cn(
        "rounded-xl border border-border bg-brand-soft p-3 text-sm text-foreground sm:p-4",
        className
      )}
    >
      <div className="flex gap-3">
        <Moon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 space-y-1.5">
          <p className="font-medium leading-snug text-foreground">
            Memorial, condolence, or other sensitive communication?
          </p>
          <p className="leading-relaxed text-muted-foreground">
            <span className="font-semibold text-foreground">Sunset</span> is the companion product for thoughtful outreach: same account and
            platform as Sunrise, with an experience designed for difficult moments, not just a different color scheme.
          </p>
          <a
            href={SUNSET_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-semibold text-primary underline underline-offset-2 transition-colors hover:text-primary/80"
          >
            Open Sunset
            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </a>
        </div>
      </div>
    </div>
  )
}
