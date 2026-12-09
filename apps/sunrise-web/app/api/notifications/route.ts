import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"

export const dynamic = "force-dynamic"

type NotificationRow = {
  id: string
  type: string
  title: string
  message: string
  data: unknown
  is_read: boolean
  priority: string
  created_at: string
  read_at: string | null
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { rows } = await db.query<NotificationRow>(
      `
      select
        id,
        type,
        title,
        message,
        data,
        is_read,
        priority,
        created_at::text,
        read_at::text
      from notifications
      where user_id = $1::uuid
      order by created_at desc
      limit 50
      `,
      [session.user.id],
    )

    return NextResponse.json({ notifications: rows })
  } catch (error) {
    console.error("GET /api/notifications:", error)
    return NextResponse.json({ error: "Failed to load notifications" }, { status: 500 })
  }
}

/** Mark all unread notifications as read for the current user. */
export async function PATCH() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    await db.query(
      `
      update notifications
      set is_read = true, read_at = coalesce(read_at, now())
      where user_id = $1::uuid and is_read = false
      `,
      [session.user.id],
    )

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("PATCH /api/notifications:", error)
    return NextResponse.json({ error: "Failed to mark notifications as read" }, { status: 500 })
  }
}
