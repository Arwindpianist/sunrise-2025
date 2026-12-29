import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { isSendChannel } from "@/lib/channel-rates"
import { previewCategoryAudience } from "@/lib/send-preview"
import { localParts, MAX_SHORT_MESSAGE } from "@/lib/short-templates"

export const dynamic = "force-dynamic"

const str = (v: unknown, max = 500) => (typeof v === "string" ? v.slice(0, max) : "")

export async function GET(request: Request) {
  return respond({ categoryId: new URL(request.url).searchParams.get("categoryId") })
}

export async function POST(request: Request) {
  return respond((await request.json().catch(() => ({}))) ?? {})
}

async function respond(body: Record<string, unknown>) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  try {
    const when = localParts(body.eventDate)
    return NextResponse.json(
      await previewCategoryAudience(session.user.id, str(body.categoryId) || "all", {
        channels: Array.isArray(body.channels) ? body.channels.filter(isSendChannel) : undefined,
        title: str(body.title),
        venue: str(body.location),
        date: when?.local_date ?? "",
        time: when?.local_time ?? "",
        templateKey: str(body.templateKey),
        shortMessage: str(body.shortMessage, MAX_SHORT_MESSAGE),
      }),
    )
  } catch (error) {
    console.error("audience-preview:", error)
    return NextResponse.json({ error: "Failed to preview send" }, { status: 500 })
  }
}
