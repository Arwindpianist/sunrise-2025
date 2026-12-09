import { NextResponse } from "next/server"
import { requireDashboardAdmin } from "@/lib/dashboard-admin"
import { db } from "@/lib/db"
import { sendSupportReplyEmail } from "@/lib/zoho-email"
import { resolveEffectiveBrandId } from "@/lib/request-brand"

export const dynamic = "force-dynamic"

export async function POST(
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
    const subject = typeof body.subject === "string" ? body.subject.trim() : ""
    const message = typeof body.message === "string" ? body.message.trim() : ""

    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 })
    }

    const { rows: enquiryRows } = await db.query<{
      id: string
      user_id: string
      subject: string
      message: string
      status: string
      email: string | null
      full_name: string | null
    }>(
      `select e.id, e.user_id, e.subject, e.message, e.status,
              u.email, u.full_name
         from user_enquiries e
         join users u on u.id = e.user_id
        where e.id = $1::uuid
        limit 1`,
      [enquiryId],
    )

    const enquiry = enquiryRows[0]
    if (!enquiry) {
      return NextResponse.json({ error: "Enquiry not found" }, { status: 404 })
    }
    if (!enquiry.email) {
      return NextResponse.json({ error: "User email not found" }, { status: 400 })
    }

    const brand = await resolveEffectiveBrandId("sunrise")
    const sent = await sendSupportReplyEmail(
      enquiry.email,
      enquiry.full_name || "Valued Customer",
      enquiry.subject,
      enquiry.message,
      message,
      enquiry.id,
      brand,
      subject || undefined,
    )

    if (!sent) {
      return NextResponse.json({ error: "Failed to send email" }, { status: 500 })
    }

    if (enquiry.status === "open") {
      await db.query(
        `update user_enquiries
            set status = 'in_progress', updated_at = now()
          where id = $1::uuid`,
        [enquiryId],
      )
    }

    return NextResponse.json({ message: "Email sent successfully" })
  } catch (error) {
    console.error("Error sending enquiry email:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
