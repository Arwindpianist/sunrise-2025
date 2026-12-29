import { NextResponse } from "next/server"
import { issuePasswordResetToken } from "@/lib/password-reset"
import { sendPasswordResetEmail, getEmailBrand } from "@/lib/zoho-email"
import { resolveEffectiveBrandId } from "@/lib/request-brand"

export async function POST(request: Request) {
  try {
    const { email } = await request.json()
    if (!email || typeof email !== "string") {
      return NextResponse.json({ error: "Email is required" }, { status: 400 })
    }

    const issued = await issuePasswordResetToken(email.trim())
    if (issued) {
      const brand = await resolveEffectiveBrandId("sunrise")
      const meta = getEmailBrand(brand)
      const baseUrl =
        brand === "sunset"
          ? meta.site
          : process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
      const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(issued.rawToken)}`
      await sendPasswordResetEmail(issued.email, resetUrl, brand)
    }

    return NextResponse.json({
      message: "If an account exists, a reset email has been sent.",
    })
  } catch (_error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
