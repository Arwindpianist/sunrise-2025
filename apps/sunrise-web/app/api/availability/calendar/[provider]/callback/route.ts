import { NextResponse, type NextRequest } from "next/server"
import { findConsent, isTokenShaped } from "@/lib/availability-server"
import { calendarRedirectUri, connectCalendar, isAvailableProvider, OAUTH_COOKIE } from "@/lib/guest-calendar"
import { secretMatches } from "@/lib/outbound"
import { trustedOrigin } from "@/lib/trusted-origin"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params
  const query = request.nextUrl.searchParams
  const [state, cookieProvider, token] = (request.cookies.get(OAUTH_COOKIE)?.value || "").split(".")

  if (!isAvailableProvider(provider) || cookieProvider !== provider || !isTokenShaped(token) || !secretMatches(state, query.get("state"))) {
    return NextResponse.redirect(new URL("/availability/expired", request.url))
  }
  const consent = await findConsent(token)
  if (!consent) return NextResponse.redirect(new URL("/availability/expired", request.url))

  const origin = trustedOrigin(request, consent.brand_id)
  let outcome = "cancelled"
  const code = query.get("code")
  if (code) {
    try {
      outcome = (await connectCalendar(consent.id, provider, code, calendarRedirectUri(origin, provider))) ? "connected" : "pending"
    } catch (error) {
      console.error("Calendar connect failed:", (error as Error).message)
      outcome = "error"
    }
  }
  const res = NextResponse.redirect(`${origin}/availability/${token}?calendar=${outcome}`)
  res.cookies.set(OAUTH_COOKIE, "", { path: "/api/availability/calendar", maxAge: 0 })
  return res
}
