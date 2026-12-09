import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { getPeerBrandOrigin, isAllowedBrandOrigin, type BrandId } from "@repo/config"
import { authOptions } from "@/lib/auth"
import { createAuthHandoff, sanitizeNextPath } from "@/lib/auth-handoff"
import { resolveEffectiveBrandId } from "@/lib/request-brand"

export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    const userId = session?.user?.id
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    let nextPath = "/dashboard"
    try {
      const body = (await request.json()) as { next?: string }
      nextPath = sanitizeNextPath(body?.next)
    } catch {
      nextPath = "/dashboard"
    }

    const brand = (await resolveEffectiveBrandId("sunrise")) as BrandId
    const peerOrigin = getPeerBrandOrigin(brand)
    if (!isAllowedBrandOrigin(peerOrigin)) {
      return NextResponse.json({ error: "Peer origin is not allowlisted" }, { status: 400 })
    }

    const { code } = await createAuthHandoff({
      userId,
      targetOrigin: peerOrigin,
    })

    const url = new URL("/api/auth/cross-domain/consume", peerOrigin)
    url.searchParams.set("code", code)
    url.searchParams.set("next", nextPath)

    return NextResponse.json({ url: url.toString() })
  } catch (error) {
    console.error("[cross-domain/issue]", error)
    return NextResponse.json({ error: "Failed to issue handoff" }, { status: 500 })
  }
}
