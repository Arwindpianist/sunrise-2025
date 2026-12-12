import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { previewEventSend, type SendPreviewAudience } from "@/lib/send-preview"

export const dynamic = "force-dynamic"

const AUDIENCES = new Set<SendPreviewAudience>(["rebuild", "existing", "sendAgain"])

export async function GET(
  request: Request,
  context: { params: Promise<{ eventId: string }> },
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { eventId } = await context.params
    const audienceParam = new URL(request.url).searchParams.get("audience") || "rebuild"
    if (!AUDIENCES.has(audienceParam as SendPreviewAudience)) {
      return NextResponse.json({ error: "Invalid audience" }, { status: 400 })
    }

    const preview = await previewEventSend(
      session.user.id,
      eventId,
      audienceParam as SendPreviewAudience,
    )
    if (!preview) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 })
    }

    return NextResponse.json(preview)
  } catch (error) {
    console.error("GET /api/events/[eventId]/send-preview:", error)
    return NextResponse.json({ error: "Failed to preview send" }, { status: 500 })
  }
}
