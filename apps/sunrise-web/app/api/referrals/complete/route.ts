import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { completePendingReferralForEmail } from "@/lib/referrals"

export const dynamic = "force-dynamic"

export async function POST() {
  try {
    const session = await getServerSession(authOptions)
    const email = session?.user?.email
    if (!email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const result = await completePendingReferralForEmail(email)
    return NextResponse.json({
      success: true,
      completed: result.completed,
      message: result.completed
        ? "Referral completed and tokens awarded"
        : "No pending referral to complete",
    })
  } catch (error) {
    console.error("Error completing referral:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
