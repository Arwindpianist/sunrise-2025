import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { createPendingReferral, completePendingReferralForEmail, referredUserExists } from "@/lib/referrals"

export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    const userId = session?.user?.id
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { referrerId, email } = await request.json()
    if (!referrerId || !email) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }
    if (referrerId !== userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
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
    console.error("Error creating referral:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    const userId = session?.user?.id
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const referrals = await db.query(
      `select * from referrals where referrer_id = $1::uuid order by created_at desc`,
      [userId],
    )
    return NextResponse.json({ referrals: referrals.rows })
  } catch (error) {
    console.error("Error fetching referrals:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
