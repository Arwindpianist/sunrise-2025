/** CDN cache policy for public marketing HTML, robots.txt, and sitemap.xml. */

export const PUBLIC_CDN_CACHE_CONTROL =
  "public, s-maxage=600, stale-while-revalidate=86400"

const PUBLIC_CDN_CACHE_EXACT_PATHS = new Set([
  "/",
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
  "/privacy",
  "/terms",
  "/cookie-policy",
  "/pdpa-compliance",
  "/memorial",
  "/maintenance",
  "/robots.txt",
  "/sitemap.xml",
])

export const PUBLIC_CDN_CACHE_HEADER_SOURCES = [
  "/",
  "/about",
  "/features",
  "/pricing",
  "/blog",
  "/blog/:path*",
  "/resources",
  "/case-studies",
  "/case-studies/:path*",
  "/faq",
  "/help",
  "/contact",
  "/contact-info",
  "/privacy",
  "/terms",
  "/cookie-policy",
  "/pdpa-compliance",
  "/memorial",
  "/maintenance",
  "/robots.txt",
  "/sitemap.xml",
] as const

export function isPublicCdnCachePath(pathname: string): boolean {
  if (PUBLIC_CDN_CACHE_EXACT_PATHS.has(pathname)) return true
  if (pathname.startsWith("/blog/")) return true
  if (pathname.startsWith("/case-studies/")) return true
  return false
}

export function applyPublicCdnCacheHeaders(headers: Headers): void {
  headers.set("CDN-Cache-Control", PUBLIC_CDN_CACHE_CONTROL)
  headers.set("Vercel-CDN-Cache-Control", PUBLIC_CDN_CACHE_CONTROL)
}
