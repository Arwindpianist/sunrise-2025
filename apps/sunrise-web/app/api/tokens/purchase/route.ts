import { NextResponse } from "next/server"

export async function POST() {
  return NextResponse.json(
    { error: "Token purchases are credited only after a verified Stripe payment." },
    { status: 410 },
  )
}
