import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireDashboardAdmin } from "@/lib/dashboard-admin"

export const dynamic = "force-dynamic"

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ enquiryId: string }> },
) {
  const gate = await requireDashboardAdmin()
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status })
  }

  try {
    const { enquiryId } = await params
    const body = await request.json()
    const { status, admin_notes } = body as {
      status?: string
      admin_notes?: string | null
    }

    const { rows } = await db.query(
      `
      update user_enquiries
      set
        status = coalesce($2, status),
        admin_notes = coalesce($3, admin_notes),
        updated_at = now()
      where id = $1::uuid
      returning *
      `,
      [enquiryId, status ?? null, admin_notes ?? null],
    )

    if (!rows[0]) {
      return NextResponse.json({ error: "Enquiry not found" }, { status: 404 })
    }

    return NextResponse.json({
      message: "Enquiry updated successfully",
      enquiry: rows[0],
    })
  } catch (error) {
    console.error("Error updating enquiry:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
