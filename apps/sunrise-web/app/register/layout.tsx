import type { Metadata } from "next"
import { getBrandRegistry } from "@repo/config"
import { buildBrandPageMetadata } from "@/lib/brand-page-metadata"
import { resolveEffectiveBrandId } from "@/lib/request-brand"

export async function generateMetadata(): Promise<Metadata> {
  const brand = await resolveEffectiveBrandId("sunrise")
  const reg = getBrandRegistry(brand)
  const description =
    brand === "sunset"
      ? `Create a free ${reg.displayName} account for thoughtful memorial and remembrance communications.`
      : `Create a free ${reg.displayName} account to plan events, manage contacts, and send invitations.`

  return buildBrandPageMetadata({
    canonical: "/register",
    title: "Create account",
    description,
  })
}

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return children
}