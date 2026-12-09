import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"

export const dynamic = "force-dynamic"

export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const { rowCount } = await db.query(
      `
      update notifications
      set is_read = true, read_at = coalesce(read_at, now())
      where id = $1::uuid and user_id = $2::uuid
      `,
      [id, session.user.id],
    )

    if (!rowCount) {
      return NextResponse.json({ error: "Notification not found" }, { status: 404 })
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("PATCH /api/notifications/[id]:", error)
    return NextResponse.json({ error: "Failed to update notification" }, { status: 500 })
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const { rowCount } = await db.query(
      `
      delete from notifications
      where id = $1::uuid and user_id = $2::uuid
      `,
      [id, session.user.id],
    )

    if (!rowCount) {
      return NextResponse.json({ error: "Notification not found" }, { status: 404 })
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("DELETE /api/notifications/[id]:", error)
    return NextResponse.json({ error: "Failed to delete notification" }, { status: 500 })
  }
}
