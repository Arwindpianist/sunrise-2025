"use client"

import { useId, useState } from "react"
import { CalendarOff, Mail, Plus, Send, Trash2 } from "lucide-react"
import { useBrand } from "@repo/ui/brand-provider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  AVAILABILITY_CONSENT_TEXT,
  AWAY_CATEGORIES,
  MAX_NOTE,
  MAX_RANGES,
  parseRanges,
  type AwayRange,
  type ConfirmVia,
  type OptInPayload,
  type OptInResult,
} from "@/lib/availability"
import { todayInMalaysia } from "@/lib/clash-logic"
import { EVENT_CREATOR_COPY } from "@/lib/event-creator-copy"
import { cn } from "@/lib/utils"

export const emptyRange = (): AwayRange => ({ start: "", end: "", category: "busy", note: "" })

const choice = (active: boolean) =>
  cn(
    "flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors duration-motion-fast ease-motion outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
    active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-accent",
  )

export function RangeEditor({ ranges, onChange }: { ranges: AwayRange[]; onChange: (next: AwayRange[]) => void }) {
  const uid = useId()
  const today = todayInMalaysia()
  const update = (index: number, patch: Partial<AwayRange>) =>
    onChange(ranges.map((r, i) => (i === index ? { ...r, ...patch } : r)))

  return (
    <div className="space-y-4">
      {ranges.map((range, i) => {
        const id = `${uid}-${i}`
        return (
          <fieldset key={i} className="clash-row-in space-y-3 rounded-xl bg-muted/60 p-3">
            <legend className="sr-only">Dates {i + 1}</legend>
            <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor={`${id}-start`}>From</Label>
                <Input
                  id={`${id}-start`}
                  type="date"
                  min={today}
                  value={range.start}
                  className="h-11 bg-background"
                  onChange={(e) => update(i, { start: e.target.value, end: range.end && range.end < e.target.value ? "" : range.end })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`${id}-end`}>
                  Until <span className="font-normal text-muted-foreground">(if more than one day)</span>
                </Label>
                <Input
                  id={`${id}-end`}
                  type="date"
                  min={range.start || today}
                  value={range.end === range.start ? "" : range.end}
                  className="h-11 bg-background"
                  onChange={(e) => update(i, { end: e.target.value })}
                />
              </div>
            </div>
            <div role="radiogroup" aria-label="Reason" className="flex gap-2">
              {AWAY_CATEGORIES.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  role="radio"
                  aria-checked={range.category === c.value}
                  className={choice(range.category === c.value)}
                  onClick={() => update(i, { category: c.value })}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                aria-label="Private note"
                value={range.note ?? ""}
                maxLength={MAX_NOTE}
                placeholder="Private note (optional)"
                className="h-11 bg-background"
                onChange={(e) => update(i, { note: e.target.value })}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-11"
                aria-label={`Remove dates ${i + 1}`}
                onClick={() => onChange(ranges.filter((_, index) => index !== i))}
              >
                <Trash2 aria-hidden />
              </Button>
            </div>
          </fieldset>
        )
      })}
      {ranges.length > 0 ? (
        <p className="text-xs text-muted-foreground">Notes are only for you. Organisers see the category and a general reason.</p>
      ) : null}
      <Button
        type="button"
        variant="outline"
        disabled={ranges.length >= MAX_RANGES}
        onClick={() => onChange([...ranges, emptyRange()])}
      >
        <Plus aria-hidden /> Add dates
      </Button>
    </div>
  )
}

export type OptInDraft = { enabled: boolean; consent: boolean; ranges: AwayRange[]; confirmVia: ConfirmVia }

export const initialOptIn = (confirmVia: ConfirmVia = "email"): OptInDraft => ({
  enabled: false,
  consent: false,
  ranges: [],
  confirmVia,
})

export function draftToPayload(draft: OptInDraft): { payload?: OptInPayload; error?: string } {
  if (!draft.enabled) return {}
  if (!draft.consent) return { error: "Please tick the consent box to share your availability, or hide that section." }
  const filled = draft.ranges.filter((r) => r.start || r.end || r.note)
  const parsed = parseRanges(filled, todayInMalaysia())
  if ("error" in parsed) return { error: parsed.error }
  return { payload: { consent: true, ranges: parsed.ranges, confirmVia: draft.confirmVia } }
}

export function AvailabilityStep({
  value,
  onChange,
  allowTelegram = false,
  className,
}: {
  value: OptInDraft
  onChange: (next: OptInDraft) => void
  allowTelegram?: boolean
  className?: string
}) {
  const copy = EVENT_CREATOR_COPY[useBrand()]
  const [open, setOpen] = useState(value.enabled)
  const set = (patch: Partial<OptInDraft>) => onChange({ ...value, ...patch })

  const toggle = () => {
    const next = !open
    setOpen(next)
    set({ enabled: next, ranges: next && value.ranges.length === 0 ? [emptyRange()] : value.ranges })
  }

  return (
    <section className={cn("rounded-2xl border border-border bg-card/70 p-4", className)}>
      <button type="button" aria-expanded={open} onClick={toggle} className="flex w-full items-center justify-between gap-3 text-left text-base font-medium text-foreground">
        <span className="flex items-center gap-2">
          <CalendarOff className="size-5 shrink-0 text-primary" aria-hidden />
          <span>
            {copy.awayHeading} <span className="font-normal text-muted-foreground">(optional)</span>
          </span>
        </span>
        <span className="text-sm font-normal text-primary">{open ? "Hide" : "Add"}</span>
      </button>

      {open ? (
        <div className="clash-fade-in mt-4 space-y-4">
          <p className="text-sm text-muted-foreground">
            {copy.awayIntro} You can also connect a calendar after confirming.
          </p>
          <RangeEditor ranges={value.ranges} onChange={(ranges) => set({ ranges })} />

          {allowTelegram ? (
            <div className="space-y-2">
              <p className="text-sm font-medium" id="confirm-via-label">Confirm using</p>
              <div role="radiogroup" aria-labelledby="confirm-via-label" className="flex gap-2">
                <button type="button" role="radio" aria-checked={value.confirmVia === "telegram"} className={choice(value.confirmVia === "telegram")} onClick={() => set({ confirmVia: "telegram" })}>
                  <Send className="size-4" aria-hidden /> Telegram
                </button>
                <button type="button" role="radio" aria-checked={value.confirmVia === "email"} className={choice(value.confirmVia === "email")} onClick={() => set({ confirmVia: "email" })}>
                  <Mail className="size-4" aria-hidden /> Email
                </button>
              </div>
              {value.confirmVia === "telegram" ? (
                <p className="text-xs text-muted-foreground">
                  The Sunrise Telegram bot (@sunrisemy_2025_bot) will send you a confirm button. If you haven&apos;t started a chat with the bot, we&apos;ll email you instead.
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">We&apos;ll email you a link to confirm before anything is shared.</p>
          )}

          <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-primary/5 p-3 text-sm leading-relaxed">
            <input
              type="checkbox"
              checked={value.consent}
              onChange={(e) => set({ consent: e.target.checked })}
              className="mt-0.5 size-5 shrink-0 accent-primary"
            />
            <span>
              {AVAILABILITY_CONSENT_TEXT}{" "}
              <a href="/privacy" target="_blank" rel="noreferrer" className="font-medium text-primary underline underline-offset-2">
                Privacy policy
              </a>
            </span>
          </label>
        </div>
      ) : null}
    </section>
  )
}

export function OptInNotice({ result }: { result?: OptInResult | null }) {
  if (!result) return null
  return (
    <p role="status" className="my-6 rounded-xl bg-muted p-4 text-sm leading-relaxed text-foreground">
      {result.status === "failed"
        ? `Availability not shared. ${result.error}`
        : result.via === "telegram"
          ? "One more step: open the Sunrise Telegram bot and tap Confirm to share your availability."
          : "One more step: check your email and confirm to share your availability."}
    </p>
  )
}
