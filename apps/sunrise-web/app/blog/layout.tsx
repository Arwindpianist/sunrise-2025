import type { Metadata } from "next"
import { getBrandRegistry } from "@repo/config"
import { buildBrandPageMetadata } from "@/lib/brand-page-metadata"
import { resolveEffectiveBrandId } from "@/lib/request-brand"

export async function generateMetadata(): Promise<Metadata> {
  const brand = await resolveEffectiveBrandId("sunrise")
  const reg = getBrandRegistry(brand)
  return buildBrandPageMetadata({
    canonical: "/blog",
    title: "Blog",
    description:
      brand === "sunset"
        ? `Guides and updates from ${reg.displayName} on memorial communication and remembrance.`
        : `Event planning tips and product guides from ${reg.displayName}.`,
  })
}

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return children
}
