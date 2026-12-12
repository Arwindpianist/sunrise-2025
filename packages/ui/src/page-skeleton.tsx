import { Skeleton } from "./skeleton"
import { cn } from "./lib/utils"

export function PageSkeleton({
  cards = 3,
  className,
}: {
  cards?: number
  className?: string
}) {
  return (
    <div className={cn("mx-auto w-full max-w-6xl px-4 py-8 sm:px-6", className)} aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading</span>
      <div className="mb-8 space-y-3">
        <Skeleton className="h-8 w-56 max-w-full" />
        <Skeleton className="h-4 w-full max-w-xl" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: cards }).map((_, index) => (
          <Skeleton key={index} className="h-40 rounded-xl" />
        ))}
      </div>
      <Skeleton className="mt-8 h-56 w-full rounded-xl" />
    </div>
  )
}

export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true">
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} className="h-16 w-full rounded-lg" />
      ))}
    </div>
  )
}

export function FormSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("mx-auto w-full max-w-3xl px-4 py-8 sm:px-6", className)} aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading</span>
      <Skeleton className="mb-3 h-8 w-56 max-w-full" />
      <Skeleton className="mb-8 h-4 w-full max-w-xl" />
      <div className="space-y-5 rounded-xl border border-border bg-card p-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-11 w-full rounded-md" />
          </div>
        ))}
        <Skeleton className="h-11 w-40 rounded-md" />
      </div>
    </div>
  )
}

export function TablePageSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("mx-auto w-full max-w-6xl px-4 py-8 sm:px-6", className)} aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading</span>
      <Skeleton className="mb-3 h-8 w-48 max-w-full" />
      <Skeleton className="mb-6 h-4 w-full max-w-lg" />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-24 rounded-xl" />
        ))}
      </div>
      <ListSkeleton rows={7} />
    </div>
  )
}

export function DetailSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("mx-auto w-full max-w-5xl px-4 py-8 sm:px-6", className)} aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading</span>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-3">
          <Skeleton className="h-8 w-64 max-w-full" />
          <Skeleton className="h-4 w-full max-w-md" />
        </div>
        <Skeleton className="h-10 w-24 rounded-md" />
      </div>
      <div className="space-y-4 rounded-xl border border-border bg-card p-5">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-full" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-16 rounded-lg" />
          <Skeleton className="h-16 rounded-lg" />
        </div>
        <Skeleton className="h-40 w-full rounded-lg" />
        <div className="flex flex-wrap gap-3">
          <Skeleton className="h-11 w-36 rounded-md" />
          <Skeleton className="h-11 w-32 rounded-md" />
        </div>
      </div>
    </div>
  )
}

export function StatsSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("mx-auto w-full max-w-5xl px-4 py-8 sm:px-6", className)} aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading</span>
      <Skeleton className="mb-3 h-8 w-40" />
      <Skeleton className="mb-8 h-4 w-full max-w-xl" />
      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-24 rounded-xl" />
        ))}
      </div>
      <Skeleton className="mb-6 h-40 w-full rounded-xl" />
      <ListSkeleton rows={4} />
    </div>
  )
}
