import { CHANNEL_LABELS, type SendChannel } from "@/lib/channel-rates"

type Options = {
  /** Required for an explicit resend; pass the round seen in the preview. */
  resend?: boolean
  expectedRound?: number
  refresh?: boolean
}

type Result = {
  round: number
  sent: number
  failed: number
  alreadySent: number
  remaining: number
  results: { channel: SendChannel; sent: number; failed: number; error?: string }[]
}

/** Sends every channel saved on the event. Returns a short summary or throws if nothing went out. */
export async function dispatchEventChannels(eventId: string, options: Options = {}): Promise<string> {
  let opts = options
  let sent = 0
  const problems = new Set<string>()
  let result: Result

  // Large sends stop at a time limit; continue the same round until done.
  for (;;) {
    const response = await fetch(`/api/events/${eventId}/dispatch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(opts),
    })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(payload?.error || "Failed to send messages")
    result = payload
    sent += result.sent
    for (const r of result.results) {
      if (!r.error) continue
      problems.add(r.failed > 0 ? `${CHANNEL_LABELS[r.channel]}: ${r.failed} failed (${r.error})` : r.error)
    }
    if (result.remaining === 0 || result.sent === 0) break
    opts = { expectedRound: result.round }
  }

  const issues = Array.from(problems).join(" ")
  if (sent === 0 && issues) throw new Error(issues)
  if (sent === 0) return result.alreadySent > 0 ? "Everyone on this event has already been sent this message." : "No recipients could be reached on the chosen channels."
  return `${sent} ${sent === 1 ? "message" : "messages"} sent.${issues ? ` ${issues}` : ""}`
}
