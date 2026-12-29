import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { loadCommitments } from "@/lib/clash-db"
import { buildClashResponse, diffDays, isIsoDate, queryRange, todayInMalaysia } from "@/lib/clash-logic"
import { loadAudienceContacts, resolveAudienceName } from "@/lib/event-audience"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const session = await getServerSession(authOptions)
  const userId = session?.user?.id
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const params = new URL(request.url).searchParams
  const today = todayInMalaysia()
  const date = params.get("date") || params.get("month")?.concat("-01") || today
  const month = params.get("month") || date.slice(0, 7)
  if (!isIsoDate(date) || !/^\d{4}-\d{2}$/.test(month) || !isIsoDate(`${month}-01`)) {
    return NextResponse.json({ error: "Use date=YYYY-MM-DD" }, { status: 400 })
  }

  try {
    const categoryName = await resolveAudienceName(userId, params.get("audience"))
    if (categoryName === null) return NextResponse.json({ error: "Unknown audience" }, { status: 400 })

    const contacts = await loadAudienceContacts(userId, categoryName)
    const ids = contacts.map((c) => c.id)

    // Far-apart months are fetched separately so one request never scans years.
    const ranges =
      Math.abs(diffDays(date, `${month}-01`)) > 120
        ? [queryRange(date, date.slice(0, 7)), queryRange(`${month}-01`, month)]
        : [queryRange(date, month)]
    const loaded = await Promise.all(ranges.map((r) => loadCommitments(db, userId, ids, r.from, r.to)))

    const body = buildClashResponse({
      date,
      month,
      today,
      guests: contacts.map((c) => ({ id: c.id, firstName: c.first_name, lastName: c.last_name })),
      commitments: loaded.flat(),
    })
    return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } })
  } catch (error) {
    console.error("GET /api/events/clashes:", error instanceof Error ? error.message : error)
    return NextResponse.json({ error: "Could not check guest availability" }, { status: 500 })
  }
}
