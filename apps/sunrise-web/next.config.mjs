import path from "node:path"
import { fileURLToPath } from "node:url"
import dotenv from "dotenv"
import bundleAnalyzer from "@next/bundle-analyzer"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const monorepoRoot = path.join(__dirname, "..", "..")

// Preload monorepo root .env* then app .env* (app wins on duplicate keys).
dotenv.config({ path: path.join(monorepoRoot, ".env") })
dotenv.config({ path: path.join(monorepoRoot, ".env.local"), override: true })
dotenv.config({ path: path.join(__dirname, ".env"), override: true })
dotenv.config({ path: path.join(__dirname, ".env.local"), override: true })
// Keep Next's standard precedence so a dev-only override wins over .env.local.
if (process.env.NODE_ENV === "development") {
  dotenv.config({ path: path.join(__dirname, ".env.development.local"), override: true })
}

const repoPackages = [
  "@repo/ui",
  "@repo/config",
  "@repo/shared-types",
  "@repo/db",
  "@repo/auth",
  "@repo/billing",
  "@repo/email",
  "@repo/notifications",
  "@repo/core",
  "@repo/marketing",
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  env: {
    ENABLE_WHATSAPP: String(process.env.ENABLE_WHATSAPP === "true"),
    ENABLE_SMS: String(process.env.ENABLE_SMS === "true"),
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  allowedDevOrigins: ["arwin-xeon"],
  transpilePackages: [...repoPackages],
  // Next.js 16 defaults to Turbopack for `next build`; webpack config remains for bundle analyzer.
  turbopack: {},
  webpack: (config) => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
    }
    return config
  },
  async headers() {
    const publicCdnCache = "public, s-maxage=600, stale-while-revalidate=86400"
    const publicCdnSources = [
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
    ]
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(self)",
          },
        ],
      },
      ...publicCdnSources.map((source) => ({
        source,
        headers: [
          { key: "CDN-Cache-Control", value: publicCdnCache },
          { key: "Vercel-CDN-Cache-Control", value: publicCdnCache },
        ],
      })),
    ]
  },
  async redirects() {
    const removedBlog = [
      "wedding-planning-tips",
      "corporate-event-success",
      "event-automation-tools",
      "multi-channel-communication",
      "seasonal-event-ideas",
    ]
    const removedCaseStudies = ["birthday-celebration", "charity-fundraiser"]
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.sunrise-2025.com" }],
        destination: "https://sunrise-2025.com/:path*",
        permanent: true,
      },
      {
        source: "/",
        has: [{ type: "host", value: "www.sunrise-2025.com" }],
        destination: "https://sunrise-2025.com/",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.sunset-2025.com" }],
        destination: "https://sunset-2025.com/:path*",
        permanent: true,
      },
      {
        source: "/",
        has: [{ type: "host", value: "www.sunset-2025.com" }],
        destination: "https://sunset-2025.com/",
        permanent: true,
      },
      {
        source: "/signup",
        destination: "/register",
        permanent: true,
      },
      ...removedBlog.map((slug) => ({
        source: `/blog/${slug}`,
        destination: "/blog",
        permanent: true,
      })),
      ...removedCaseStudies.map((slug) => ({
        source: `/case-studies/${slug}`,
        destination: "/case-studies",
        permanent: true,
      })),
    ]
  },
  async rewrites() {
    return [
      {
        // PNG is more widely accepted than SVG for legacy /favicon.ico requests.
        source: "/favicon.ico",
        destination: "/apple-touch-icon-sunrise.png",
      },
      {
        // Brand-aware apple-touch is handled in middleware; this is the Sunrise fallback.
        source: "/apple-touch-icon.png",
        destination: "/apple-touch-icon-sunrise.png",
      },
    ]
  },
}

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
})

export default withBundleAnalyzer(nextConfig)
