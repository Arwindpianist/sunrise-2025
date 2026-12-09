import type { Metadata } from "next"
import { getBrandRegistry } from "@repo/config"
import { buildBrandPageMetadata } from "@/lib/brand-page-metadata"
import { resolveEffectiveBrandId } from "@/lib/request-brand"

export async function generateMetadata(): Promise<Metadata> {
  const brand = await resolveEffectiveBrandId("sunrise")
  const reg = getBrandRegistry(brand)
  return buildBrandPageMetadata({
    canonical: "/resources",
    title: "Resources",
    description: `Helpful resources and guides from ${reg.displayName}.`,
  })
}

export default function ResourcesLayout({ children }: { children: React.ReactNode }) {
  return children
}
