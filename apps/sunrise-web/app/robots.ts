import { MetadataRoute } from "next"
import { getBrandRegistry } from "@repo/config"
import { resolveEffectiveBrandId } from "@/lib/request-brand"

export default async function robots(): Promise<MetadataRoute.Robots> {
  const brand = await resolveEffectiveBrandId("sunrise")
  const origin = getBrandRegistry(brand).siteOriginDefault.replace(/\/$/, "")

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/dashboard/",
          "/api/",
          "/admin/",
          "/contact-form/",
          "/onboarding/",
          "/availability/",
          "/auth/",
        ],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
  }
}
