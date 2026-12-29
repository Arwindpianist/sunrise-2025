import { handleDispatch } from "@/lib/dispatch-http"

export const dynamic = "force-dynamic"
export const maxDuration = 300

export async function POST(request: Request, { params }: { params: Promise<{ eventId: string }> }) {
  return handleDispatch(request, (await params).eventId)
}
