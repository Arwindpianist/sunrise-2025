"use client"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white px-4 text-center text-neutral-900">
        <h1 className="text-3xl font-semibold">Something went wrong</h1>
        <p className="max-w-md text-neutral-600">
          The app could not recover from an unexpected error. Please try again.
        </p>
        <button
          type="button"
          onClick={reset}
          className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white"
        >
          Try again
        </button>
        <p className="sr-only">{error.message}</p>
      </body>
    </html>
  )
}
