import { handleDispatch } from "@/lib/dispatch-http"

export const dynamic = "force-dynamic"
export const maxDuration = 300

// Kept for older clients. Goes through the shared dispatcher for ownership,
// plan checks and duplicate protection.
export async function POST(request: Request) {
  return handleDispatch(request, undefined, "telegram")
}
