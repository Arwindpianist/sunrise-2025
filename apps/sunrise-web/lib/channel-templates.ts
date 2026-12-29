import type { BrandId } from "@repo/shared-types"
import { getDiscordTemplateSet, getSlackTemplateSet, getTelegramTemplateSet } from "@/lib/template-registry"
import { describeEventTime } from "@/lib/short-templates"

export type ChannelEvent = {
  brand: BrandId
  templateKey?: string | null
  title: string
  description?: string | null
  location?: string | null
  date: string
  time: string
  hostName?: string | null
}

export const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

const pick = <T extends { key: string }>(set: readonly T[], key?: string | null): T =>
  set.find((t) => t.key === key) ?? set.find((t) => t.key === "generic") ?? set[set.length - 1]

function varsFor(e: ChannelEvent) {
  return {
    eventTitle: e.title,
    eventDescription: e.description || "",
    customMessage: e.description || "",
    eventDate: describeEventTime(e.date, e.time),
    eventLocation: e.location || (e.brand === "sunset" ? "To be confirmed" : "TBA"),
    hostName: e.hostName?.trim() || (e.brand === "sunset" ? "The Family" : "Your host"),
  }
}

/** Stored with a per-guest placeholder that dispatch fills in. */
export function buildTelegramTemplate(e: ChannelEvent): string {
  const vars = varsFor(e)
  const escaped = Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, escapeHtml(v)]))
  return pick(getTelegramTemplateSet(e.brand), e.templateKey).template({ ...escaped, firstName: "{{firstName}}" }).trim()
}

export function fillTelegramTemplate(template: string, e: ChannelEvent, firstName?: string | null, lastName?: string | null) {
  const vars: Record<string, string> = {
    ...varsFor(e),
    firstName: firstName?.trim() || "there",
    lastName: lastName || "",
  }
  return template.replace(/\{\{(\w+)\}\}/g, (whole, key: string) => (key in vars ? escapeHtml(vars[key]) : whole))
}

export function buildBroadcastPayload(channel: "discord" | "slack", e: ChannelEvent): Record<string, unknown> {
  const vars = varsFor(e)
  const payload =
    channel === "discord"
      ? pick(getDiscordTemplateSet(e.brand) as { key: string; template: (v: typeof vars) => object }[], e.templateKey).template(vars)
      : pick(getSlackTemplateSet(e.brand) as { key: string; template: (v: typeof vars & { firstName: string }) => object }[], e.templateKey).template({ ...vars, firstName: "everyone" })
  return payload as Record<string, unknown>
}

/** Flattens a Discord embed or Slack blocks into readable preview text. */
export function broadcastPreviewText(payload: any): string {
  const lines: string[] = [payload.content]
  for (const embed of payload.embeds ?? []) {
    lines.push(embed.title, embed.description, ...(embed.fields ?? []).map((f: any) => `${f.name}: ${f.value}`), embed.footer?.text)
  }
  for (const block of payload.blocks ?? []) {
    if (block.text?.text) lines.push(block.text.text)
    for (const f of [...(block.fields ?? []), ...(block.elements ?? [])]) if (typeof f.text === "string") lines.push(f.text)
  }
  const text = lines.filter(Boolean).join("\n\n") || payload.text || ""
  return text.replace(/\*{1,2}([^*\n]+)\*{1,2}/g, "$1")
}
