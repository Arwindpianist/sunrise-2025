import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { DASHBOARD_ADMIN_EMAIL } from "@/lib/dashboard-admin-constants"

export const dynamic = "force-dynamic"

/** Admin gate used by /dashboard/admin — returns { isAdmin }. */
export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ isAdmin: false, error: "Unauthorized" }, { status: 401 })
    }

    const email = session.user.email ?? ""
    const isAdmin = email === DASHBOARD_ADMIN_EMAIL

    if (!isAdmin) {
      return NextResponse.json({ isAdmin: false, error: "Forbidden" }, { status: 403 })
    }

    return NextResponse.json({
      isAdmin: true,
      email,
      userId: session.user.id,
    })
  } catch (error) {
    console.error("Error checking admin user:", error)
    return NextResponse.json({ isAdmin: false, error: "Internal server error" }, { status: 500 })
  }
}
