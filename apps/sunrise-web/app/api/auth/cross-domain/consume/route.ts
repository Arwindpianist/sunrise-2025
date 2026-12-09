import { NextResponse } from "next/server"
import { encode } from "next-auth/jwt"
import { isAllowedBrandOrigin } from "@repo/config"
import {
  consumeAuthHandoff,
  nextAuthSessionCookieName,
  sanitizeNextPath,
} from "@/lib/auth-handoff"

export const dynamic = "force-dynamic"

function requestIsHttps(request: Request): boolean {
  const proto = request.headers.get("x-forwarded-proto")
  if (proto) return proto.split(",")[0]?.trim() === "https"
  return new URL(request.url).protocol === "https:"
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const code = url.searchParams.get("code")
  const nextPath = sanitizeNextPath(url.searchParams.get("next"))
  const fail = () => NextResponse.redirect(new URL("/login?error=handoff", url.origin))

  if (!code) return fail()

  // Consume must run on an allowlisted brand host (peer of the issuer).
  if (!isAllowedBrandOrigin(url.origin) && !url.hostname.includes("localhost") && url.hostname !== "127.0.0.1") {
    return fail()
  }

  try {
    const handoff = await consumeAuthHandoff(code)
    if (!handoff) return fail()

    const secret = process.env.NEXTAUTH_SECRET
    if (!secret) {
      console.error("[cross-domain/consume] NEXTAUTH_SECRET missing")
      return fail()
    }

    const secure = requestIsHttps(request)
    const maxAge = 30 * 24 * 60 * 60
    const token = await encode({
      token: {
        sub: handoff.userId,
        email: handoff.email,
        name: handoff.name ?? undefined,
      },
      secret,
      maxAge,
    })

    const response = NextResponse.redirect(new URL(nextPath, url.origin))
    response.cookies.set({
      name: nextAuthSessionCookieName(secure),
      value: token,
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure,
      maxAge,
    })
    return response
  } catch (error) {
    console.error("[cross-domain/consume]", error)
    return fail()
  }
}
