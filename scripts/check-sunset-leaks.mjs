#!/usr/bin/env node
/**
 * Sunset brand leak guardrail.
 *
 * Fails when:
 *  1. Sunset-only surfaces contain hardcoded Sunrise colour classes
 *     (orange-*, rose-*, amber-*). Sunset surfaces must use semantic tokens
 *     (primary, background, card, muted, border) that sunset.css recolours.
 *  2. Known leak phrases reappear anywhere in app / package source. These are
 *     strings that were previously hardcoded for Sunrise in places Sunset users
 *     also reach (system emails, fallbacks, shared page copy). Brand-specific
 *     wording must be selected by brand, never hardcoded for one brand.
 *     A phrase is excused on a line when that line is visibly brand-conditional
 *     (mentions isSunset / brandName / BRAND_NAME, uses replaceAll for a brand
 *     variant, or is a ternary branch arm), and for the two dormant SOS
 *     template files whose exported default stays Sunrise while a
 *     getSosEmergency*Template(brand) variant sits alongside it.
 *
 * Sunrise-only files (home-redesign, features-redesign, sunrise template sets,
 * sunrise demos) are intentionally not scanned for colour classes: they never
 * render on Sunset. Shared files are covered by the phrase rules plus review.
 *
 * Usage: node scripts/check-sunset-leaks.mjs
 */
import { readFileSync, existsSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { execSync } from "node:child_process"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")

const SUNSET_ONLY_FILES = [
  "apps/sunrise-web/components/public/sunset-features-redesign.tsx",
  "apps/sunrise-web/components/public/sunset-home-marketing.tsx",
  "apps/sunrise-web/app/memorial/page.tsx",
  "apps/sunrise-web/components/public/memorial-template-browser.tsx",
  "apps/sunrise-web/components/memorial-email-templates.tsx",
  "apps/sunrise-web/components/memorial-telegram-templates.tsx",
  "apps/sunrise-web/components/memorial-discord-templates.tsx",
  "apps/sunrise-web/components/memorial-slack-templates.tsx",
  "packages/marketing/src/SunsetMarketingHome.tsx",
  "packages/marketing/src/memorial-preview-html.ts",
  "packages/marketing/src/demos/MemorialFlowDemo.tsx",
  "packages/marketing/src/demos/MessageChannelPreview.tsx",
]

const COLOUR_PATTERN = /\b(?:orange|rose|amber)-\d/

const FORBIDDEN_PHRASES = [
  // Brand-conditional shared copy (for example a ternary in pricing) is fine;
  // these phrases must never appear as unconditional hardcoded Sunrise text.
  "Sunrise Emergency System",
  "Test Message from Sunrise",
  "Test message from Sunrise",
  "Reset your Sunrise password",
  "Sunrise Notification",
  "provide Sunrise services",
  "Welcome to Sunrise!",
  "Special Gift from Sunrise",
]

const PHRASE_SCAN_ROOTS = [
  "apps/sunrise-web/app",
  "apps/sunrise-web/components",
  "apps/sunrise-web/lib",
  "packages/email/src",
  "packages/notifications",
  "packages/marketing/src",
  "apps/sunrise-web/public/sw.js",
]

// Lines carrying brand-conditional selection are not leaks: they are the
// Sunrise arm of a brand ternary, a brand-name interpolation, or a
// replaceAll that produces the Sunset variant from the Sunrise default.
const CONDITIONAL_LINE = /(isSunset|brandName|BRAND_NAME|replaceAll\(|^\s*[:?]\s*["'`])/

// Dormant SOS templates: the exported constant is the Sunrise default and a
// brand-aware getSosEmergency*Template(brand) export lives in the same file.
const PHRASE_EXEMPT_FILES = new Set([
  "apps/sunrise-web/app/api/email/templates/sos-emergency.ts",
  "apps/sunrise-web/app/api/telegram/templates/sos-emergency.ts",
])

let failures = 0

for (const rel of SUNSET_ONLY_FILES) {
  const path = join(root, rel)
  if (!existsSync(path)) continue
  const text = readFileSync(path, "utf8")
  text.split("\n").forEach((line, i) => {
    if (COLOUR_PATTERN.test(line)) {
      console.error(`${rel}:${i + 1} hardcoded Sunrise colour in Sunset surface: ${line.trim()}`)
      failures++
    }
  })
}

let fileList = []
try {
  const out = execSync(
    `rg -l -F --no-messages -e ${FORBIDDEN_PHRASES.map((p) => JSON.stringify(p)).join(" -e ")} ${PHRASE_SCAN_ROOTS.join(" ")}`,
    { cwd: root, encoding: "utf8" },
  )
  fileList = out.split("\n").filter(Boolean)
} catch (error) {
  // rg exits 1 when nothing matches, which is the pass condition.
  if (error.status !== 1) throw error
  fileList = (error.stdout || "").split("\n").filter(Boolean)
}

for (const rel of fileList) {
  const path = join(root, rel)
  if (!existsSync(path)) continue
  const text = readFileSync(path, "utf8")
  text.split("\n").forEach((line, i) => {
    for (const phrase of FORBIDDEN_PHRASES) {
      if (!line.includes(phrase)) continue
      if (PHRASE_EXEMPT_FILES.has(rel.replace(/\\/g, "/"))) continue
      if (CONDITIONAL_LINE.test(line)) continue
      console.error(`${rel}:${i + 1} forbidden Sunrise leak phrase "${phrase}": ${line.trim()}`)
      failures++
    }
  })
}

const sunsetManifest = join(root, "apps/sunrise-web/public/manifest-sunset.json")
if (!existsSync(sunsetManifest)) {
  console.error("apps/sunrise-web/public/manifest-sunset.json is missing (Sunset PWA manifest)")
  failures++
} else if (!readFileSync(sunsetManifest, "utf8").includes("Sunset")) {
  console.error("apps/sunrise-web/public/manifest-sunset.json does not mention Sunset")
  failures++
}

if (failures > 0) {
  console.error(`\nSunset leak check failed with ${failures} issue(s).`)
  process.exit(1)
}
console.log("Sunset leak check passed.")
