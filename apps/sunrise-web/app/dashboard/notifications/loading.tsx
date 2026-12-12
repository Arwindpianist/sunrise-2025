import { ListSkeleton } from "@/components/ui/page-skeleton"

export default function NotificationsLoading() {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6 h-8 w-48 animate-pulse rounded-md bg-muted" />
      <ListSkeleton rows={5} />
    </div>
  )
}
