import { randomBytes } from "node:crypto"
import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { parseRanges, type AvailabilityState, type CalendarProvider } from "@/lib/availability"
import { confirmAvailability, findConsent, findPending, listDeclared, replaceDeclared, type Consent } from "@/lib/availability-server"
import { todayInMalaysia } from "@/lib/clash-logic"
import { authorizationUrl, availableProviders, calendarRedirectUri, disconnectCalendar, isAvailableProvider, OAUTH_COOKIE, withdrawConsent } from "@/lib/guest-calendar"
import { trustedOrigin } from "@/lib/trusted-origin"

export const dynamic = "force-dynamic"

type Ctx = { params: Promise<{ token: string }> }

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })

const organiserName = (name: string | null) => name?.trim() || "your organiser"

async function activeState(consent: Consent): Promise<AvailabilityState> {
  const [ranges, conns, days] = await Promise.all([
    listDeclared(consent.contact_id),
    db.query<{ provider: CalendarProvider; last_synced_at: Date | null; last_error: string | null }>(
      `select provider, last_synced_at, last_error from guest_calendar_connections where consent_id = $1 order by provider`,
      [consent.id],
    ),
    db.query<{ n: number }>(
      `select coalesce(sum(end_date - start_date + 1), 0)::int as n from contact_availability where contact_id = $1 and source = 'calendar'`,
      [consent.contact_id],
    ),
  ])
  return {
    state: "active",
    organiser: organiserName(consent.organiser),
    ranges,
    providers: availableProviders(),
    connections: conns.rows.map((c) => ({ provider: c.provider, lastSyncedAt: c.last_synced_at?.toISOString() ?? null, failed: Boolean(c.last_error) })),
    calendarDays: days.rows[0].n,
  }
}

export async function GET(_request: Request, { params }: Ctx) {
  const { token } = await params
  const consent = await findConsent(token)
  if (consent) return json(await activeState(consent))
  const pending = await findPending(token)
  if (pending) return json({ state: "pending", organiser: organiserName(pending.organiser), ranges: pending.ranges } satisfies AvailabilityState)
  return json({ state: "invalid" } satisfies AvailabilityState)
}

// Every change is a POST so link scanners opening the URL cannot grant consent.
export async function POST(request: Request, { params }: Ctx) {
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ error: "Unsupported request" }, 415)
  const { token } = await params
  const body = (await request.json().catch(() => ({}))) as { action?: string; ranges?: unknown; provider?: unknown }

  if (body.action === "confirm") {
    const manageToken = await confirmAvailability(token)
    return manageToken ? json({ manageToken }) : json({ state: "invalid" }, 410)
  }

  const consent = await findConsent(token)
  if (!consent) return json({ state: "invalid" }, 404)

  switch (body.action) {
    case "save": {
      const parsed = parseRanges(body.ranges, todayInMalaysia())
      if ("error" in parsed) return json(parsed, 400)
      await replaceDeclared(consent, parsed.ranges)
      return json(await activeState(consent))
    }
    case "withdraw":
      await withdrawConsent(consent.id)
      return json({ withdrawn: true })
    case "disconnect":
      if (body.provider !== "google" && body.provider !== "microsoft") return json({ error: "Unknown calendar" }, 400)
      await disconnectCalendar(consent.id, body.provider)
      return json(await activeState(consent))
    case "connect": {
      if (!isAvailableProvider(body.provider)) return json({ error: "This calendar is not available" }, 400)
      const origin = trustedOrigin(request, consent.brand_id)
      const state = randomBytes(24).toString("base64url")
      const res = json({ url: authorizationUrl(body.provider, calendarRedirectUri(origin, body.provider), state) })
      // CSRF binding: the callback must come back to the browser that started it.
      res.cookies.set(OAUTH_COOKIE, `${state}.${body.provider}.${token}`, {
        httpOnly: true,
        sameSite: "lax",
        secure: origin.startsWith("https://"),
        path: "/api/availability/calendar",
        maxAge: 600,
      })
      return res
    }
    default:
      return json({ error: "Unknown action" }, 400)
  }
}
