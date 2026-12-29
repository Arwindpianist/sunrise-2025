import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import type { SendChannel } from "@/lib/channel-rates"
import { dispatchEvent, DispatchError } from "@/lib/dispatcher"

export async function handleDispatch(request: Request, eventId?: string, only?: SendChannel) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const body = (await request.json().catch(() => ({}))) ?? {}
  const id = eventId ?? body.eventId
  if (!id) return NextResponse.json({ error: "eventId required" }, { status: 400 })
  try {
    const result = await dispatchEvent(session.user.id, id, {
      resend: !only && body.resend === true,
      expectedRound: only || body.expectedRound === undefined ? undefined : Number(body.expectedRound),
      refresh: !only && body.refresh === true,
      only,
    })
    if (only) {
      const r = result.results[0]
      if (r.error && r.sent === 0) return NextResponse.json({ error: r.error, ...result }, { status: 502 })
    }
    return NextResponse.json(result)
  } catch (error) {
    if (error instanceof DispatchError) return NextResponse.json({ error: error.message }, { status: error.status })
    console.error("Dispatch failed:", error)
    return NextResponse.json({ error: "Could not send messages. Retrying will skip anyone already reached." }, { status: 500 })
  }
}
