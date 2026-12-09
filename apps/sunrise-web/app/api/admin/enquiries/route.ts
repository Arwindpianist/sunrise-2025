import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireDashboardAdmin } from "@/lib/dashboard-admin"

export const dynamic = "force-dynamic"

export async function GET() {
  const gate = await requireDashboardAdmin()
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status })
  }

  try {
    const { rows } = await db.query<{
      id: string
      user_id: string
      subject: string
      message: string
      status: string
      priority: string
      category: string
      admin_notes: string | null
      created_at: string
      updated_at: string
      email: string | null
      full_name: string | null
    }>(
      `
      select
        e.id,
        e.user_id,
        e.subject,
        e.message,
        e.status,
        e.priority,
        e.category,
        e.admin_notes,
        e.created_at::text,
        e.updated_at::text,
        u.email,
        u.full_name
      from user_enquiries e
      left join users u on u.id = e.user_id
      order by e.created_at desc nulls last
      `,
    )

    return NextResponse.json(
      rows.map((enquiry) => ({
        id: enquiry.id,
        user_id: enquiry.user_id,
        user_email: enquiry.email || "Unknown",
        user_name: enquiry.full_name || "Unknown User",
        subject: enquiry.subject,
        message: enquiry.message,
        status: enquiry.status,
        priority: enquiry.priority,
        category: enquiry.category,
        admin_notes: enquiry.admin_notes,
        created_at: enquiry.created_at,
        updated_at: enquiry.updated_at,
      })),
    )
  } catch (error) {
    console.error("Error fetching enquiries:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
