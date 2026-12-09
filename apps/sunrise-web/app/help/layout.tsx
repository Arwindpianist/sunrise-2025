import type { Metadata } from "next"
import { getBrandRegistry } from "@repo/config"
import { buildBrandPageMetadata } from "@/lib/brand-page-metadata"
import { resolveEffectiveBrandId } from "@/lib/request-brand"

export async function generateMetadata(): Promise<Metadata> {
  const brand = await resolveEffectiveBrandId("sunrise")
  const reg = getBrandRegistry(brand)

  return buildBrandPageMetadata({
    canonical: "/help",
    title: "Help center",
    description: `Guides and resources to get started with ${reg.displayName}, billing, tokens, and messaging.`,
  })
}

export default function HelpLayout({ children }: { children: React.ReactNode }) {
  return children
}