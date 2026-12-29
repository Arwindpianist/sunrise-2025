"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { ArrowRight, Coins, ExternalLink } from "lucide-react"
import { useBrand } from "@repo/ui/brand-provider"
import { useSupabase } from "@/components/providers/supabase-provider"
import SubscriptionStatus from "@/components/subscription-status"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/ui/page-header"
import { StatsSkeleton } from "@/components/ui/page-skeleton"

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
    return <StatsSkeleton />
  }

  return (
    <div className="container mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      <PageHeader
        title="Your plan"
        description={
          isSunset
            ? "See your current tier, included tokens, and memorial messaging features. Upgrade anytime without changing your shared wallet."
            : "See your current tier, included tokens, and messaging features. Upgrade anytime without changing your shared wallet."
        }
      />

      <SubscriptionStatus />

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <div className="rounded-[12px] border border-border bg-card p-4 shadow-[var(--shadow-card)]">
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

        <div className="rounded-[12px] border border-border bg-card p-4 shadow-[var(--shadow-card)]">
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
