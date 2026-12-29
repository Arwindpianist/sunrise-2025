import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { ALL_CHANNELS } from "@/lib/channel-rates"
import { getUserTier } from "@/lib/event-audience"
import { isChannelLive } from "@/lib/messaging-providers"

export const dynamic = "force-dynamic"

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const [tier, { rows }] = await Promise.all([
    getUserTier(session.user.id),
    db.query(`select full_name, discord_webhook_url, slack_webhook_url from users where id = $1`, [session.user.id]),
  ])
  return NextResponse.json(
    {
      tier,
      live: ALL_CHANNELS.filter(isChannelLive),
      hostName: rows[0]?.full_name ?? "",
      webhooks: { discord: Boolean(rows[0]?.discord_webhook_url), slack: Boolean(rows[0]?.slack_webhook_url) },
    },
    { headers: { "Cache-Control": "private, no-store" } },
  )
}
