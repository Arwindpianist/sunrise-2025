import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { availableProviders, syncConsent } from "@/lib/guest-calendar"
import { secretMatches } from "@/lib/outbound"

export const dynamic = "force-dynamic"
export const maxDuration = 300

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || !secretMatches(`Bearer ${secret}`, request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  await db.query(`delete from availability_requests where expires_at < now() - interval '2 days'`)
  await db.query(`delete from contact_availability where end_date < current_date - 60`)

  if (availableProviders().length === 0) return NextResponse.json({ synced: 0, failed: 0 })

  // Least recently synced first, so anything cut off by the time budget goes first tomorrow.
  const { rows } = await db.query<{ consent_id: string }>(
    `select consent_id from guest_calendar_connections group by consent_id
     order by min(coalesce(last_synced_at, 'epoch'::timestamptz)) asc`,
  )
  const deadline = Date.now() + 240_000
  let synced = 0
  let failed = 0
  for (let i = 0; i < rows.length && Date.now() < deadline; i += 5) {
    const results = await Promise.allSettled(rows.slice(i, i + 5).map((r) => syncConsent(r.consent_id)))
    for (const r of results) {
      if (r.status === "fulfilled" && r.value) synced++
      else failed++
    }
  }
  return NextResponse.json({ synced, failed, remaining: rows.length - synced - failed })
}
