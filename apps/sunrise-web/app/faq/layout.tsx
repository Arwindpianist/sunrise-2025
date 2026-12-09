import type { Metadata } from "next"
import { getBrandRegistry } from "@repo/config"
import { buildBrandPageMetadata } from "@/lib/brand-page-metadata"
import { resolveEffectiveBrandId } from "@/lib/request-brand"

export async function generateMetadata(): Promise<Metadata> {
  const brand = await resolveEffectiveBrandId("sunrise")
  const reg = getBrandRegistry(brand)

  return buildBrandPageMetadata({
    canonical: "/faq",
    title: "FAQ",
    description: `Answers to common questions about ${reg.displayName} plans, tokens, messaging, and account setup.`,
  })
}

export default function FaqLayout({ children }: { children: React.ReactNode }) {
  return children
}