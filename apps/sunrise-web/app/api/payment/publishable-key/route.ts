import { NextResponse } from "next/server"
import { PREVIEW_PAYMENTS_DISABLED, getStripePublishableKey, previewPaymentsBlocked } from "@/lib/stripe-env"

export const dynamic = "force-dynamic"

export async function GET() {
  if (previewPaymentsBlocked()) {
    return NextResponse.json({ error: PREVIEW_PAYMENTS_DISABLED }, { status: 503 })
  }
  const publishableKey = getStripePublishableKey()
  if (!publishableKey) {
    return NextResponse.json({ error: "Stripe is not configured" }, { status: 503 })
  }
  return NextResponse.json({ publishableKey })
}
