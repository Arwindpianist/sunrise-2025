import { NextResponse } from "next/server"
import {
  completePendingReferralForEmail,
  createPendingReferral,
  referredUserExists,
} from "@/lib/referrals"

export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  try {
    const { referrerId, email } = await request.json()
    if (!referrerId || !email) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    const referral = await createPendingReferral(referrerId, email)
    if (!referral) {
      return NextResponse.json({ error: "Referral already exists" }, { status: 400 })
    }

    if (await referredUserExists(email)) {
      await completePendingReferralForEmail(email)
    }

    return NextResponse.json({ success: true, referral })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error"
    const status = message === "Invalid referrer" || message === "You cannot refer yourself" ? 400 : 500
    console.error("Error in referral creation:", error)
    return NextResponse.json({ error: message }, { status })
  }
}
