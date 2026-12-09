import type { Metadata } from "next"
import { getBrandRegistry } from "@repo/config"
import { buildBrandPageMetadata } from "@/lib/brand-page-metadata"
import { resolveEffectiveBrandId } from "@/lib/request-brand"

export async function generateMetadata(): Promise<Metadata> {
  const brand = await resolveEffectiveBrandId("sunrise")
  const reg = getBrandRegistry(brand)
  return buildBrandPageMetadata({
    canonical: "/case-studies",
    title: "Case studies",
    description: `Real-world stories from organisers using ${reg.displayName}.`,
  })
}

export default function CaseStudiesLayout({ children }: { children: React.ReactNode }) {
  return children
}
