import { NextResponse } from "next/server"
import { requireDashboardAdmin } from "@/lib/dashboard-admin"

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN

export const dynamic = "force-dynamic"

type WebhookStatus = {
  pending_update_count: number
  last_error_message: string | null
  url_set: boolean
}

export async function GET(_request: Request) {
  const gate = await requireDashboardAdmin()
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status })
  }

  const empty: WebhookStatus = {
    pending_update_count: 0,
    last_error_message: TELEGRAM_BOT_TOKEN ? null : "TELEGRAM_BOT_TOKEN is not configured",
    url_set: false,
  }

  if (!TELEGRAM_BOT_TOKEN) {
    return NextResponse.json(empty)
  }

  try {
    const webhookInfoResponse = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getWebhookInfo`)
    const webhookInfo = (await webhookInfoResponse.json()) as {
      ok?: boolean
      result?: {
        url?: string
        pending_update_count?: number
        last_error_message?: string
      }
      description?: string
    }

    if (!webhookInfoResponse.ok || !webhookInfo.ok || !webhookInfo.result) {
      return NextResponse.json({
        pending_update_count: 0,
        last_error_message: webhookInfo.description || "Could not read webhook status",
        url_set: false,
      } satisfies WebhookStatus)
    }

    return NextResponse.json({
      pending_update_count: webhookInfo.result.pending_update_count ?? 0,
      last_error_message: webhookInfo.result.last_error_message ?? null,
      url_set: Boolean(webhookInfo.result.url),
    } satisfies WebhookStatus)
  } catch (error: unknown) {
    console.error("Error in Telegram diagnose:", error)
    return NextResponse.json(
      {
        pending_update_count: 0,
        last_error_message: error instanceof Error ? error.message : "Could not read webhook status",
        url_set: false,
      } satisfies WebhookStatus,
      { status: 500 },
    )
  }
}
