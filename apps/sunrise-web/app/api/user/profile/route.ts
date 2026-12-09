import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { revalidateTag, unstable_cache } from "next/cache"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"

/** Single-row profile fields used by shell chrome (avoid duplicate queries from Header + Dashboard). */
async function loadProfileRow(userId: string): Promise<{ full_name: string | null }> {
  const result = await db.query(`select full_name from users where id = $1 limit 1`, [userId])
  const row = result.rows[0] as { full_name: string | null } | undefined
  return { full_name: row?.full_name ?? null }
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const userId = session.user.id

    const profile = await unstable_cache(
      () => loadProfileRow(userId),
      ["user-profile", userId],
      { revalidate: 60, tags: [`user-profile-${userId}`] },
    )()

    return NextResponse.json(profile, {
      headers: {
        "Cache-Control": "private, no-store",
      },
    })
  } catch (error) {
    console.error("Error fetching user profile:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = (await request.json()) as { full_name?: string }
    const fullName = typeof body.full_name === "string" ? body.full_name.trim() : ""
    if (!fullName || fullName.length > 120) {
      return NextResponse.json({ error: "Full name is required (max 120 characters)." }, { status: 400 })
    }

    const userId = session.user.id
    await db.query(`update users set full_name = $2, updated_at = now() where id = $1`, [
      userId,
      fullName,
    ])
    // Expire immediately so the next profile GET cannot serve a stale name.
    revalidateTag(`user-profile-${userId}`, { expire: 0 })

    return NextResponse.json({ full_name: fullName })
  } catch (error) {
    console.error("Error updating user profile:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
