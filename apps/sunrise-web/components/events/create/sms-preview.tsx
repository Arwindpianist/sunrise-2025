import { User } from "lucide-react"
import { initialsOf } from "@/lib/clash-logic"
import { measureSms } from "@/lib/sms-segments"
import { cn } from "@/lib/utils"

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`

function highlightedSms(text: string) {
  const parts = text.split(/(\{\{?[a-z_]+\}\}?)/g)
  return parts.map((part, index) =>
    /^\{/.test(part) ? (
      <span key={index} className="rounded bg-brand-soft-strong px-1 font-semibold text-primary">
        {part}
      </span>
    ) : (
      <span key={index}>{part}</span>
    ),
  )
}

export default function SmsPreview({
  text,
  organiser,
  recipients,
}: {
  text: string
  organiser: string
  recipients?: number
}) {
  const { segments, characters, encoding } = measureSms(text)
  const limit = encoding === "UCS-2" ? 70 : 160
  const used = Math.min(characters, limit)
  const pct = Math.min(100, Math.round((used / limit) * 100))
  return (
    <div className="mx-auto w-full max-w-md space-y-3" data-testid="sms-preview">
      <div className="overflow-hidden rounded-[12px] border border-border bg-card">
        <div className="flex flex-col items-center gap-1 border-b bg-muted/50 px-4 py-4 text-center">
          <span className="mb-1 flex size-11 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-primary" aria-hidden>
            {organiser.trim() ? initialsOf(organiser) : <User className="size-5" />}
          </span>
          <p className="text-sm font-semibold">Messages</p>
          <p className="text-xs text-muted-foreground">Text message · SMS</p>
        </div>
        <div className="flex min-h-52 flex-col items-center gap-4 p-4 pb-8">
          <span className="rounded-full bg-muted px-3 py-0.5 text-xs font-medium text-muted-foreground">Today</span>
          <p className="max-w-[85%] self-start whitespace-pre-wrap break-words rounded-2xl rounded-bl-sm bg-sms-bubble px-4 py-2.5 text-sm leading-relaxed text-sms-bubble-foreground">
            {text ? highlightedSms(text) : "Your message will appear here."}
          </p>
        </div>
      </div>
      <div className="space-y-2 rounded-[12px] border border-border bg-card p-3">
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="font-medium tabular-nums">
            {characters} / {limit} characters
          </span>
          <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", segments > 1 ? "bg-pill-busy text-pill-busy-foreground" : "bg-suggest-bg text-suggest-fg")}>
            {plural(segments, "SMS")}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-brand-soft-strong">
          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
        {encoding === "UCS-2" ? (
          <p className="text-xs text-muted-foreground">Emoji or special characters reduce each message to about 70 characters.</p>
        ) : null}
      </div>
      <dl className="space-y-2 rounded-[12px] border border-border bg-card p-3 text-[13.5px]">
        <div className="flex justify-between gap-2.5">
          <dt className="text-muted-foreground">Recipients</dt>
          <dd className="font-semibold">{recipients ?? "—"}</dd>
        </div>
        <div className="flex justify-between gap-2.5 border-t border-border pt-2">
          <dt className="text-muted-foreground">Personalisation</dt>
          <dd className="text-right font-semibold">Each recipient&apos;s first name</dd>
        </div>
      </dl>
    </div>
  )
}
