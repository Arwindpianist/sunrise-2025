import type { BrandId } from "@repo/shared-types"
import { getConfiguredBrandHostnames } from "./brand-host"
import { getBrandRegistry } from "./brand-registry"

function stripTrailingSlash(url: string): string {
  return url.replace(/\/$/, "")
}

function originFromUrl(raw: string): string | null {
  try {
    const u = new URL(raw)
    return `${u.protocol}//${u.host}`
  } catch {
    return null
  }
}

/** Canonical public origin for a brand (env override, then registry default). */
export function getBrandOrigin(brand: BrandId): string {
  const fromEnv =
    brand === "sunset"
      ? process.env.NEXT_PUBLIC_SUNSET_URL
      : process.env.NEXT_PUBLIC_SUNRISE_URL
  if (fromEnv && fromEnv.trim()) {
    return stripTrailingSlash(fromEnv.trim())
  }
  return stripTrailingSlash(getBrandRegistry(brand).siteOriginDefault)
}

export function getPeerBrandId(brand: BrandId): BrandId {
  return brand === "sunset" ? "sunrise" : "sunset"
}

export function getPeerBrandOrigin(brand: BrandId): string {
  return getBrandOrigin(getPeerBrandId(brand))
}

/**
 * True when `originOrUrl` belongs to an allowlisted Sunrise/Sunset host.
 * Used to block open redirects on cross-domain auth handoff.
 */
export function isAllowedBrandOrigin(originOrUrl: string): boolean {
  const origin = originFromUrl(originOrUrl)
  if (!origin) return false

  const allowed = new Set<string>()
  for (const brand of ["sunrise", "sunset"] as BrandId[]) {
    const brandOrigin = originFromUrl(getBrandOrigin(brand))
    if (brandOrigin) allowed.add(brandOrigin.toLowerCase())
  }
  for (const host of getConfiguredBrandHostnames()) {
    allowed.add(`https://${host}`.toLowerCase())
    allowed.add(`http://${host}`.toLowerCase())
  }

  // Local / preview convenience
  allowed.add("http://localhost:3000")
  allowed.add("http://127.0.0.1:3000")

  return allowed.has(origin.toLowerCase())
}
