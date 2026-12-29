import { NextResponse } from "next/server"
import { requireDashboardAdmin } from "@/lib/dashboard-admin"
import { resolveEffectiveBrandId } from "@/lib/request-brand"

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID

export const dynamic = "force-dynamic"

export async function POST(_request: Request) {
  const gate = await requireDashboardAdmin()
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status })
  }

  try {
    if (!TELEGRAM_BOT_TOKEN) {
      return NextResponse.json({ error: "TELEGRAM_BOT_TOKEN not configured" }, { status: 500 })
    }

    if (!TELEGRAM_CHAT_ID) {
      return NextResponse.json({ error: "TELEGRAM_CHAT_ID not configured" }, { status: 500 })
    }

    const brandName = (await resolveEffectiveBrandId("sunrise")) === "sunset" ? "Sunset" : "Sunrise"
    const testMessage = `Test message from ${brandName} 2025

This is a test to verify Telegram integration is working.

Time: ${new Date().toLocaleString()}
User: ${gate.session.user.email ?? "admin"}`

    const telegramResponse = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text: testMessage,
        parse_mode: "HTML",
      }),
    })

    if (!telegramResponse.ok) {
      const errorData = await telegramResponse.json()
      console.error("Telegram API error:", errorData)
      return NextResponse.json(
        {
          error: "Failed to send test message",
          details: errorData,
          status: telegramResponse.status,
        },
        { status: 500 },
      )
    }

    const responseData = await telegramResponse.json()
    return NextResponse.json({
      message: "Test message sent successfully",
      response: responseData,
    })
  } catch (error: unknown) {
    console.error("Error in Telegram test:", error)
    return NextResponse.json(
      { error: "Internal server error", details: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 },
    )
  }
}
