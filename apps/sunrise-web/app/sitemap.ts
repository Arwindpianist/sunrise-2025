import { MetadataRoute } from "next"
import { getBrandRegistry } from "@repo/config"
import { resolveEffectiveBrandId } from "@/lib/request-brand"

/** Only list public URLs that resolve to real content (no auth-gated dashboard paths). */
const PUBLIC_STATIC_PATHS = [
  "",
  "/about",
  "/features",
  "/pricing",
  "/blog",
  "/resources",
  "/case-studies",
  "/faq",
  "/help",
  "/contact",
  "/contact-info",
  "/login",
  "/register",
  "/privacy",
  "/terms",
  "/cookie-policy",
  "/pdpa-compliance",
] as const

/** Detail pages that have real content modules today. */
const EXISTING_BLOG_SLUGS = [
  "ultimate-event-planning-guide",
  "digital-invitation-strategies",
  "contact-management-best-practices",
] as const

const EXISTING_CASE_STUDY_SLUGS = [
  "wedding-success-story",
  "corporate-conference",
] as const

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const brand = await resolveEffectiveBrandId("sunrise")
  const baseUrl = getBrandRegistry(brand).siteOriginDefault.replace(/\/$/, "")
  // Stable lastModified avoids "request time" churn; bump when content ships.
  const lastModified = new Date("2026-12-10T00:00:00.000Z")

  const staticPages: MetadataRoute.Sitemap = PUBLIC_STATIC_PATHS.map((path) => ({
    url: path ? `${baseUrl}${path}` : baseUrl,
    lastModified,
    changeFrequency: path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1 : path === "/pricing" ? 0.9 : 0.7,
  }))

  // Sunset marketing content for blog/case studies is index-only for now.
  if (brand === "sunset") {
    return staticPages
  }

  const blogPosts: MetadataRoute.Sitemap = EXISTING_BLOG_SLUGS.map((slug) => ({
    url: `${baseUrl}/blog/${slug}`,
    lastModified,
    changeFrequency: "monthly",
    priority: 0.7,
  }))

  const caseStudies: MetadataRoute.Sitemap = EXISTING_CASE_STUDY_SLUGS.map((slug) => ({
    url: `${baseUrl}/case-studies/${slug}`,
    lastModified,
    changeFrequency: "monthly",
    priority: 0.6,
  }))

  return [...staticPages, ...blogPosts, ...caseStudies]
}
