import type { Metadata } from "next"
import { getBrandRegistry } from "@repo/config"
import { buildBrandPageMetadata } from "@/lib/brand-page-metadata"
import { resolveEffectiveBrandId } from "@/lib/request-brand"

export async function generateMetadata(): Promise<Metadata> {
  const brand = await resolveEffectiveBrandId("sunrise")
  const reg = getBrandRegistry(brand)
  const description =
    brand === "sunset"
      ? `Compare subscription tiers, token packs, and bulk messaging rates for ${reg.displayName}.`
      : `Compare subscription tiers, token packs, and multi-channel token pricing for ${reg.displayName}.`

  return buildBrandPageMetadata({
    canonical: "/pricing",
    title: "Pricing",
    description,
  })
}

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children
}