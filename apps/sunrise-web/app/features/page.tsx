import type { Metadata } from "next"
import FeaturesRedesign from "@/components/public/features-redesign"
import SunsetFeaturesRedesign from "@/components/public/sunset-features-redesign"
import { getBrandRegistry } from "@repo/config"
import { buildBrandPageMetadata } from "@/lib/brand-page-metadata"
import { resolveEffectiveBrandId } from "@/lib/request-brand"

export async function generateMetadata(): Promise<Metadata> {
  const brand = await resolveEffectiveBrandId("sunrise")
  const reg = getBrandRegistry(brand)
  const description =
    brand === "sunset"
      ? `Explore memorial templates, channels, and workflows built into ${reg.displayName}.`
      : `Explore event creation, audience tools, templates, and messaging features in ${reg.displayName}.`

  return buildBrandPageMetadata({
    canonical: "/features",
    title: "Features",
    description,
  })
}

export default async function FeaturesPage() {
  const brand = await resolveEffectiveBrandId("sunrise")
  return brand === "sunset" ? <SunsetFeaturesRedesign /> : <FeaturesRedesign />
}
