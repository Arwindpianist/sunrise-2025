import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import {
  coerceMarketingOptIn,
  loadMarketingConsent,
  toggleMarketingConsent,
} from "@/lib/marketing-consent"

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const consent = await loadMarketingConsent(db, session.user.id)
    return NextResponse.json(
      {
        marketing: consent.marketing_opt_in,
        marketingOptIn: consent.marketing_opt_in,
        marketingOptInAt: consent.marketing_opt_in_at,
        marketingOptInSource: consent.marketing_opt_in_source,
        lastUpdated: consent.marketing_opt_in_at,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    )
  } catch (error) {
    console.error("Error fetching consent settings:", error)
    return NextResponse.json({ error: "Failed to fetch consent settings" }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = (await request.json().catch(() => ({}))) as {
      marketing?: unknown
      consentType?: unknown
      value?: unknown
    }

    let nextValue: boolean | null = null
    if (typeof body.marketing === "boolean") {
      nextValue = body.marketing
    } else if (body.consentType === "marketing" && typeof body.value === "boolean") {
      nextValue = body.value
    }

    if (nextValue === null) {
      return NextResponse.json({ error: "Marketing consent must be true or false." }, { status: 400 })
    }

    const record = await toggleMarketingConsent(db, session.user.id, coerceMarketingOptIn(nextValue))
    return NextResponse.json({
      message: "Consent settings updated successfully",
      consent: {
        marketing: record.marketing_opt_in,
        marketingOptIn: record.marketing_opt_in,
        marketingOptInAt: record.marketing_opt_in_at,
        marketingOptInSource: record.marketing_opt_in_source,
        lastUpdated: record.marketing_opt_in_at,
      },
    })
  } catch (error) {
    console.error("Error updating consent settings:", error)
    return NextResponse.json({ error: "Failed to update consent settings" }, { status: 500 })
  }
}
