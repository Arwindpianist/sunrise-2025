import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { getServerSession } from "next-auth"
import { MessageCircle, MessageSquare } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { authOptions } from "@/lib/auth"
import { CHANNEL_LABELS } from "@/lib/channel-rates"
import { db } from "@/lib/db"
import { featureFlags } from "@/lib/feature-flags"
import type { PhoneChannel } from "@/lib/messaging-providers"

type LogRow = {
  id: string
  event_id: string
  title: string
  first_name: string | null
  last_name: string | null
  phone: string | null
  status: string
  error_message: string | null
  segments: number | null
  sent_at: Date
}

const LIMIT = 200

export async function ChannelLogs({ channel }: { channel: PhoneChannel }) {
  if (!(channel === "whatsapp" ? featureFlags.enableWhatsapp : featureFlags.enableSms)) notFound()
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) redirect("/login")

  const table = channel === "whatsapp" ? "whatsapp_logs" : "sms_logs"
  const { rows } = await db.query<LogRow>(
    `select l.id, l.event_id, e.title, c.first_name, c.last_name, c.phone, l.status, l.error_message, l.sent_at,
            ${channel === "sms" ? "l.segments" : "null::int as segments"}
     from ${table} l
     join events e on e.id = l.event_id
     join contacts c on c.id = l.contact_id
     where e.user_id = $1
     order by l.sent_at desc limit ${LIMIT}`,
    [session.user.id],
  )
  const label = CHANNEL_LABELS[channel]
  const Icon = channel === "whatsapp" ? MessageCircle : MessageSquare

  return (
    <div className="container mx-auto max-w-5xl px-4 py-8">
      <PageHeader title={`${label} logs`} description={`Your latest ${LIMIT} ${label} deliveries.`} />
      {rows.length === 0 ? (
        <EmptyState icon={<Icon />} title={`No ${label} messages yet`} description={`Deliveries appear here after you send an event by ${label}.`} />
      ) : (
        <ul className="divide-y">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-3 text-sm">
              <div className="min-w-0 flex-1 basis-56">
                <p className="font-medium">
                  {[r.first_name, r.last_name].filter(Boolean).join(" ")} <span className="font-normal text-muted-foreground">{r.phone}</span>
                </p>
                <Link href={`/dashboard/events/${r.event_id}`} className="text-muted-foreground hover:underline">{r.title}</Link>
                {r.error_message ? <p className="break-words text-destructive">{r.error_message}</p> : null}
              </div>
              <div className="flex items-center gap-3 text-muted-foreground">
                {r.segments ? <span>{r.segments} {r.segments === 1 ? "segment" : "segments"}</span> : null}
                <time dateTime={r.sent_at.toISOString()}>
                  {r.sent_at.toLocaleString("en-MY", { timeZone: "Asia/Kuala_Lumpur", dateStyle: "medium", timeStyle: "short" })}
                </time>
                <Badge variant={r.status === "failed" ? "destructive" : "secondary"} className="capitalize">{r.status}</Badge>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
