import type { Metadata } from "next"
import { AvailabilityManager } from "./availability-manager"

export const metadata: Metadata = {
  title: "Your availability",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
}

export default async function AvailabilityPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>
  searchParams: Promise<{ calendar?: string }>
}) {
  const [{ token }, { calendar }] = await Promise.all([params, searchParams])
  return <AvailabilityManager token={token} calendarOutcome={typeof calendar === "string" ? calendar : undefined} />
}
