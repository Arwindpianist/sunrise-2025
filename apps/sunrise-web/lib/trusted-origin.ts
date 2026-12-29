import { brandSiteUrl } from "@repo/email"
import type { BrandId } from "@repo/shared-types"

/**
 * Origin for links we email. The request host is only trusted on local and
 * Vercel preview deployments, otherwise a forged Host header could steal tokens.
 */
export function trustedOrigin(request: Request, brand: BrandId): string {
  if (process.env.VERCEL_ENV === "preview") {
    const host = process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL
    if (host) return `https://${host}`
  }
  if (process.env.NODE_ENV === "development" && !process.env.VERCEL_ENV) {
    const url = new URL(request.url)
    if (["localhost", "127.0.0.1"].includes(url.hostname)) return url.origin
  }
  return brandSiteUrl(brand).replace(/\/+$/, "")
}
