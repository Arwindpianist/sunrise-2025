"use client"

import { useEffect, useState } from "react"
import { useBrand } from "@repo/ui/brand-provider"
import { format } from "date-fns"
import { Button } from "@/components/ui/button"
import { SKIP_REASONS, type ChannelLine } from "@/lib/channel-cost"
import { CHANNEL_LABELS, isBroadcastChannel } from "@/lib/channel-rates"
import { channelRate } from "@/lib/channel-rates"
import { fetchAudienceChargePreview, type SendTokenCharge } from "@/lib/send-token-charge"
import { cn } from "@/lib/utils"
import { CHANNEL_ICONS } from "./channel-icons"
import type { CreateEventForm } from "./types"

type Props = {
  value: CreateEventForm
  estimatedRecipients: number
  /** Public demo: price the draft locally and do not call the signed-in preview API. */
  demo?: boolean
}

function demoCharge(value: CreateEventForm, recipients: number): SendTokenCharge {
  const lines = value.channels.map((channel) => {
    const rate = channelRate(channel)
    const units = channel === "discord" || channel === "slack" ? 1 : recipients
    return {
      channel,
      recipients: channel === "discord" || channel === "slack" ? 1 : recipients,
      units,
      rate,
      tokens: channel === "email" ? units * rate : 0,
      previewOnly: channel !== "email",
      skipped: [],
    }
  })
  const tokens = lines.reduce((sum, line) => sum + line.tokens, 0)
  return {
    recipients,
    tokens,
    breakdown: { email: 0, whatsapp: 0, telegram: 0, sms: 0, discord: 0, slack: 0, ...Object.fromEntries(lines.map((line) => [line.channel, line.tokens])) },
    channels: { lines, tokens, recipients },
  }
}

const count = (n: number, word: string) => `${n.toLocaleString("en-MY")} ${word}${n === 1 ? "" : "s"}`

function lineDetail(line: ChannelLine) {
  const rate = count(line.rate, "token")
  if (isBroadcastChannel(line.channel)) return `1 post × ${rate}`
  if (line.channel === "sms" && line.units !== line.recipients) {
    return `${count(line.recipients, "recipient")}, ${count(line.units, "segment")} × ${rate}`
  }
  return `${count(line.recipients, "recipient")} × ${rate}${line.channel === "sms" ? " per segment" : ""}`
}

function ChannelRow({ line }: { line: ChannelLine }) {
  const [open, setOpen] = useState(false)
  const Icon = CHANNEL_ICONS[line.channel]
  const shown = open ? line.skipped : line.skipped.slice(0, 5)
  return (
    <li className="py-3">
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-medium">{CHANNEL_LABELS[line.channel]}</p>
          <p className="text-muted-foreground">{lineDetail(line)}</p>
        </div>
        <p className={cn("shrink-0 text-right font-semibold tabular-nums", line.previewOnly && "font-medium text-muted-foreground")}>
          {line.previewOnly ? "Preview only" : count(line.tokens, "token")}
        </p>
      </div>
      {line.skipped.length > 0 ? (
        <div className="ml-7 mt-2 rounded-lg bg-pill-busy px-3 py-2 text-pill-busy-foreground">
          <p className="font-medium">{count(line.skipped.length, "guest")} will be skipped ({SKIP_REASONS[line.channel]})</p>
          <p className="mt-0.5">{shown.map((g) => g.name).join(", ")}</p>
          {line.skipped.length > 5 ? (
            <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="font-medium underline underline-offset-2">
              {open ? "Show fewer" : `+${line.skipped.length - 5} more`}
            </button>
          ) : null}
        </div>
      ) : null}
    </li>
  )
}

export default function ReviewStep({ value, estimatedRecipients, demo = false }: Props) {
  const isSunset = useBrand() === "sunset"
  const [charge, setCharge] = useState<SendTokenCharge | null>(demo ? demoCharge(value, estimatedRecipients) : null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (demo) {
      setFailed(false)
      setCharge(demoCharge(value, estimatedRecipients))
      return
    }
    let cancelled = false
    setFailed(false)
    fetchAudienceChargePreview(value)
      .then((c) => !cancelled && setCharge(c))
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [value, attempt, demo, estimatedRecipients])

  const rows: [string, string][] = [
    ["Title", value.title || "-"],
    [isSunset ? "Service date" : "Event date", value.eventDate ? format(new Date(value.eventDate), "EEE d MMM yyyy, h:mm a") : "-"],
    ["Location", value.location || "-"],
    ["Recipients", String(estimatedRecipients)],
    ["Send mode", value.sendOption === "now" ? "Immediate" : value.scheduledSendTime ? `Scheduled for ${format(new Date(value.scheduledSendTime), "EEE d MMM yyyy, h:mm a")}` : "Scheduled"],
  ]

  return (
    <div className="space-y-3 text-sm">
      <h2 className="text-xl font-semibold tracking-tight">Review before creating</h2>
      <dl className="divide-y divide-border rounded-[12px] border border-border bg-card shadow-[var(--shadow-card)]">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-start justify-between gap-2.5 px-4 py-3 text-[13.5px]">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="max-w-[60%] break-words text-right font-semibold">{v}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="cost-heading" className="rounded-[12px] border border-border bg-card px-4 py-3 shadow-[var(--shadow-card)]">
        <h3 id="cost-heading" className="text-base font-semibold">Token cost</h3>
        {failed ? (
          <div className="mt-2 flex flex-wrap items-center gap-3 text-muted-foreground">
            We couldn&apos;t load the cost breakdown.
            <Button variant="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>Try again</Button>
          </div>
        ) : !charge ? (
          <p className="mt-2 text-muted-foreground">Calculating cost…</p>
        ) : (
          <div className="clash-fade-in">
            <ul className="divide-y">
              {charge.channels?.lines.map((line) => <ChannelRow key={line.channel} line={line} />)}
            </ul>
            <div className="flex justify-between rounded-lg bg-muted px-3 py-3 text-base font-semibold">
              <span>Total</span>
              <span className="tabular-nums">{count(charge.tokens, "token")}</span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Tokens are charged only for successful sends.</p>
          </div>
        )}
      </section>
    </div>
  )
}
