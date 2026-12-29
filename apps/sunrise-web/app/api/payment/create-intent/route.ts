import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import Stripe from "stripe"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { canPurchaseTokens } from "@/lib/token-limits"
import { findTopupPack, topupAmountSen, topupPriceMyr } from "@/lib/token-topup"
import {
  PREVIEW_PAYMENTS_DISABLED,
  getStripeSecretKey,
  previewPaymentsBlocked,
  stripeApiVersion,
} from "@/lib/stripe-env"
import type { SubscriptionTier } from "@/lib/subscription"

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    const userId = session?.user?.id
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (previewPaymentsBlocked()) {
      return NextResponse.json({ error: PREVIEW_PAYMENTS_DISABLED }, { status: 503 })
    }

    const stripeSecret = getStripeSecretKey()
    if (process.env.VERCEL_ENV === "preview" && (!stripeSecret || stripeSecret.startsWith("sk_live_"))) {
      return NextResponse.json({ error: PREVIEW_PAYMENTS_DISABLED }, { status: 503 })
    }
    if (!stripeSecret) {
      return NextResponse.json({ error: "Stripe is not configured" }, { status: 503 })
    }

    const stripe = new Stripe(stripeSecret, { apiVersion: stripeApiVersion() })

    const body = await request.json().catch(() => ({}))
    const pack = findTopupPack(typeof body?.packName === "string" ? body.packName : null)
    if (!pack) {
      return NextResponse.json({ error: "Unknown token pack" }, { status: 400 })
    }

    const subRes = await db.query<{ tier: string | null }>(
      `select tier from user_subscriptions
       where user_id = $1::uuid and status = 'active'
       order by created_at desc nulls last
       limit 1`,
      [userId],
    )
    const tier = (subRes.rows[0]?.tier || "free") as SubscriptionTier

    const balanceRes = await db.query<{ balance: number }>(
      `select balance from user_balances where user_id = $1::uuid limit 1`,
      [userId],
    )
    const balance = balanceRes.rows[0]?.balance ?? 0
    const validation = canPurchaseTokens(tier, balance, pack.tokens)
    if (!validation.canPurchase) {
      return NextResponse.json(
        { error: validation.reason, suggestedAmount: validation.suggestedAmount },
        { status: 400 },
      )
    }

    const amountSen = topupAmountSen(pack, tier)
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountSen,
      currency: "myr",
      metadata: {
        user_id: userId,
        pack_name: pack.name,
        purpose: "token_topup",
      },
      automatic_payment_methods: { enabled: true },
    })

    return NextResponse.json({
      clientSecret: paymentIntent.client_secret,
      amount: topupPriceMyr(pack, tier),
      credits: pack.tokens,
    })
  } catch (error) {
    console.error("Error creating payment intent:", error)
    return NextResponse.json({ error: "Failed to create payment intent" }, { status: 500 })
  }
}
