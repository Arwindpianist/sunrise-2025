import type { Metadata } from "next"
import { getBrandRegistry } from "@repo/config"
import { buildBrandPageMetadata } from "@/lib/brand-page-metadata"
import { resolveEffectiveBrandId } from "@/lib/request-brand"

export async function generateMetadata(): Promise<Metadata> {
  const brand = await resolveEffectiveBrandId("sunrise")
  const reg = getBrandRegistry(brand)

  return buildBrandPageMetadata({
    canonical: "/login",
    title: "Sign in",
    description: `Sign in to your ${reg.displayName} account to manage events, contacts, and messaging.`,
  })
}

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children
}