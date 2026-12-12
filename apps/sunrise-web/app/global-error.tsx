"use client"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const host = typeof window !== "undefined" ? window.location.hostname : ""
  const localHost = host === "localhost" || host.startsWith("127.")
  const envBrand = process.env.NEXT_PUBLIC_BRAND_ID
  const localSunset = process.env.NEXT_PUBLIC_IS_SUNSET === "true" || process.env.NEXT_PUBLIC_IS_SUNSET === "1"
  const isSunset =
    host.includes("sunset") ||
    envBrand === "sunset" ||
    (localHost && localSunset && envBrand !== "sunrise")
  const background = isSunset ? "#1c1917" : "#fff7ed"
  const foreground = isSunset ? "#f5f5f4" : "#1c1917"
  const muted = isSunset ? "#d6d3d1" : "#57534e"
  const buttonBg = isSunset ? "#7c3aed" : "#c2410c"

  return (
    <html lang="en">
      <body
        className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center"
        style={{ background, color: foreground }}
      >
        <h1 className="text-3xl font-semibold">Something went wrong</h1>
        <p className="max-w-md" style={{ color: muted }}>
          The app could not recover from an unexpected error. Please try again.
        </p>
        <button
          type="button"
          onClick={reset}
          className="rounded-md px-4 py-2 text-sm font-medium text-white"
          style={{ background: buttonBg }}
        >
          Try again
        </button>
        <p className="sr-only">{error.message}</p>
      </body>
    </html>
  )
}
