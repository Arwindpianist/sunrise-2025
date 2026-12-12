import Link from "next/link"
import type { Metadata } from "next"
import { Button } from "@/components/ui/button"
import { resolveEffectiveBrandId } from "@/lib/request-brand"

export async function generateMetadata(): Promise<Metadata> {
  const brand = await resolveEffectiveBrandId("sunrise")
  return {
    title: `Page not found | ${brand === "sunset" ? "Sunset" : "Sunrise"}`,
    robots: {
      index: false,
      follow: false,
    },
  }
}

export default async function NotFound() {
  const brand = await resolveEffectiveBrandId("sunrise")
  const isSunset = brand === "sunset"
  const name = isSunset ? "Sunset" : "Sunrise"

  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{name} · 404</p>
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">
        {isSunset ? "This page is not here" : "We could not find that page"}
      </h1>
      <p className="max-w-reading text-muted-foreground">
        {isSunset
          ? "The page may have moved. You can return home or open a memorial notice from the dashboard."
          : "The page you requested does not exist or may have moved. Try home, pricing, or your dashboard."}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button asChild variant="brand">
          <Link href="/">Back to home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/pricing">Pricing</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/dashboard">Dashboard</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href={isSunset ? "/help" : "/blog"}>{isSunset ? "Help" : "Blog"}</Link>
        </Button>
      </div>
    </main>
  )
}
