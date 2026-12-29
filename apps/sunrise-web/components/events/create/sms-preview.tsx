import { User } from "lucide-react"
import { initialsOf } from "@/lib/clash-logic"
import { measureSms } from "@/lib/sms-segments"
import { cn } from "@/lib/utils"

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`

export default function SmsPreview({ text, organiser }: { text: string; organiser: string }) {
  const { segments, characters, encoding } = measureSms(text)
  return (
    <div className="mx-auto w-full max-w-md space-y-3" data-testid="sms-preview">
      <div className="overflow-hidden rounded-[24px] border bg-card">
        <div className="flex flex-col items-center gap-1 border-b bg-muted/50 px-4 py-4 text-center">
          <span className="mb-1 flex size-11 items-center justify-center rounded-full bg-primary/15 text-sm font-semibold text-primary" aria-hidden>
            {organiser.trim() ? initialsOf(organiser) : <User className="size-5" />}
          </span>
          <p className="text-sm font-semibold">Messages</p>
          <p className="text-xs text-muted-foreground">Text message · SMS</p>
        </div>
        <div className="flex min-h-52 flex-col items-center gap-4 p-4 pb-8">
          <span className="rounded-full bg-muted px-3 py-0.5 text-xs font-medium text-muted-foreground">Today</span>
          <p className="max-w-[85%] self-start whitespace-pre-wrap break-words rounded-2xl rounded-bl-sm bg-sms-bubble px-4 py-2.5 text-sm leading-relaxed text-sms-bubble-foreground">
            {text || "Your message will appear here."}
          </p>
        </div>
      </div>
      <div
        aria-live="polite"
        className={cn(
          "flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 rounded-xl border px-4 py-3 text-sm transition-colors duration-motion ease-motion",
          segments > 1 ? "border-clash-border bg-pill-busy text-pill-busy-foreground" : "bg-muted/50",
        )}
      >
        <span className="font-medium">SMS length</span>
        <span className={segments > 1 ? undefined : "text-muted-foreground"}>
          {plural(segments, "message")} · {plural(characters, "character")}
        </span>
        {encoding === "UCS-2" ? (
          <span className="basis-full text-xs">Emoji or special characters reduce each message to about 70 characters.</span>
        ) : null}
      </div>
    </div>
  )
}
