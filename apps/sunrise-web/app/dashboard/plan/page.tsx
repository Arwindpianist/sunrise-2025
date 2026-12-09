"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { ArrowRight, Coins, ExternalLink } from "lucide-react"
import { useBrand } from "@repo/ui/brand-provider"
import { useSupabase } from "@/components/providers/supabase-provider"
import SubscriptionStatus from "@/components/subscription-status"
import { Button } from "@/components/ui/button"

export default function PlanPage() {
  const isSunset = useBrand() === "sunset"
  const router = useRouter()
  const { user } = useSupabase()

  useEffect(() => {
    if (!user) {
      router.push("/login")
    }
  }, [user, router])

  if (!user) {
    return (
      <div className="container mx-auto flex items-center justify-center px-4 py-16">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-foreground" />
      </div>
    )
  }

  return (
    <div className="container mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Your plan
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {isSunset
            ? "See your current tier, included tokens, and memorial messaging features. Upgrade anytime without changing your shared wallet."
            : "See your current tier, included tokens, and messaging features. Upgrade anytime without changing your shared wallet."}
        </p>
      </div>

      <SubscriptionStatus />

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-border/80 bg-card p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-foreground">
            <Coins className="h-4 w-4 text-primary" />
            Token wallet
          </div>
          <p className="mb-4 text-sm text-muted-foreground">
            Top up tokens, review purchases, and check remaining allowance for your tier.
          </p>
          <Button variant="secondary" size="sm" className="gap-2" asChild>
            <Link href="/dashboard/balance">
              Open balance
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>

        <div className="rounded-2xl border border-dashed border-border/80 bg-muted/20 p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-foreground">
            <ExternalLink className="h-4 w-4 text-primary" />
            Compare plans
          </div>
          <p className="mb-4 text-sm text-muted-foreground">
            Review monthly included tokens, top-up rates, and channel limits side by side.
          </p>
          <Button variant="outline" size="sm" className="gap-2" asChild>
            <Link href="/pricing">
              View pricing
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
