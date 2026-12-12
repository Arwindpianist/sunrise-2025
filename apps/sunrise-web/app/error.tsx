"use client"

import { useEffect } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { useBrand } from "@repo/ui/brand-provider"

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const isSunset = useBrand() === "sunset"

  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Error</p>
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">
        {isSunset ? "We could not load this page" : "Something went wrong"}
      </h1>
      <p className="max-w-reading text-muted-foreground">
        {isSunset
          ? "Please try again. If this continues, return home and we will help you from there."
          : "Please try again. If this keeps happening, go back home and start from there."}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button type="button" variant="brand" onClick={reset}>
          Try again
        </Button>
        <Button asChild variant="outline">
          <Link href="/">Back to home</Link>
        </Button>
      </div>
    </main>
  )
}
