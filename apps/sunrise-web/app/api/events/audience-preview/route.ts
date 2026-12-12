import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { previewCategoryAudience } from "@/lib/send-preview"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const categoryId = new URL(request.url).searchParams.get("categoryId") || "all"
    const preview = await previewCategoryAudience(session.user.id, categoryId)
    return NextResponse.json(preview)
  } catch (error) {
    console.error("GET /api/events/audience-preview:", error)
    return NextResponse.json({ error: "Failed to preview audience" }, { status: 500 })
  }
}
