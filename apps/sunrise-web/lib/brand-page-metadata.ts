import type { Metadata } from "next"
import { getBrandRegistry } from "@repo/config"
import { resolveEffectiveBrandId } from "@/lib/request-brand"

export type BrandPageMetadataInput = {
  canonical: string
  /** Page title; `| Brand` is appended when the brand name is not already present. */
  title: string
  description: string
}

export async function buildBrandPageMetadata(
  input: BrandPageMetadataInput,
): Promise<Metadata> {
  const brand = await resolveEffectiveBrandId("sunrise")
  const reg = getBrandRegistry(brand)
  const ogImagePath =
    brand === "sunset" ? "/og-image-sunset.png?v=20260709" : "/og-image-sunrise-v2.png"
  const title = input.title.includes(reg.displayName)
    ? input.title
    : `${input.title} | ${reg.displayName}`

  return {
    title,
    description: input.description,
    alternates: { canonical: input.canonical },
    openGraph: {
      title,
      description: input.description,
      url: input.canonical,
      siteName: reg.displayName,
      images: [{ url: ogImagePath, width: 1200, height: 630, alt: title }],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: input.description,
      images: [ogImagePath],
    },
  }
}

export async function buildBrandHomeMetadata(): Promise<Metadata> {
  const brand = await resolveEffectiveBrandId("sunrise")
  const reg = getBrandRegistry(brand)
  const ogImagePath =
    brand === "sunset" ? "/og-image-sunset.png?v=20260709" : "/og-image-sunrise-v2.png"
  const title = `${reg.displayName} - ${reg.seoTagline}`

  return {
    title,
    description: reg.seoDescription,
    alternates: { canonical: "/" },
    openGraph: {
      title,
      description: reg.seoDescription,
      url: "/",
      siteName: reg.displayName,
      images: [{ url: ogImagePath, width: 1200, height: 630, alt: title }],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: reg.seoDescription,
      images: [ogImagePath],
    },
  }
}