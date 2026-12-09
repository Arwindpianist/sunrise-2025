import { NextResponse } from "next/server"
import { requireDashboardAdmin } from "@/lib/dashboard-admin"

export const dynamic = "force-dynamic"

/** Admin gate used by dashboard UI — returns { isAdmin }. */
export async function GET() {
  try {
    const gate = await requireDashboardAdmin()
    if (!gate.ok) {
      return NextResponse.json(
        { isAdmin: false, error: gate.error },
        { status: gate.status },
      )
    }

    return NextResponse.json({
      isAdmin: true,
      userId: gate.session.user.id,
    })
  } catch (error) {
    console.error("Error checking admin user:", error)
    return NextResponse.json({ isAdmin: false, error: "Internal server error" }, { status: 500 })
  }
}
