import { createHash, timingSafeEqual } from "node:crypto"
import { appendFile } from "node:fs/promises"

/**
 * Local testing only: with DEV_OUTBOX_FILE set under `next dev`, messages from
 * the availability and dispatch flows are written to that file instead of sent.
 */
export function isDevOutbox(): boolean {
  return process.env.NODE_ENV === "development" && Boolean(process.env.DEV_OUTBOX_FILE)
}

export async function writeDevOutbox(entry: Record<string, unknown>): Promise<true> {
  await appendFile(process.env.DEV_OUTBOX_FILE!, JSON.stringify(entry) + "\n")
  return true
}

const sha = (value: string) => createHash("sha256").update(value).digest()

export function secretMatches(expected: string | undefined, received: string | null | undefined): boolean {
  if (!expected || !received) return false
  return timingSafeEqual(sha(expected), sha(received))
}

export async function telegramApi<T = unknown>(method: string, payload: Record<string, unknown>): Promise<T> {
  if (isDevOutbox()) {
    await writeDevOutbox({ telegram: method, ...payload })
    return { message_id: 1 } as T
  }
  const token = process.env.TELEGRAM_BOT_TOKEN
  if (!token) throw new Error("Telegram is not configured")
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10_000),
  })
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; result?: T; description?: string }
  if (!res.ok || !data.ok) throw new Error(data.description || `Telegram error ${res.status}`)
  return data.result as T
}
