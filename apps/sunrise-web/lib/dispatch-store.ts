import { randomUUID } from "node:crypto"
import type { Pool } from "pg"
import type { SendChannel } from "./channel-rates"

type Db = Pick<Pool, "query">

const TABLES: Record<SendChannel, string> = {
  email: "email_logs",
  telegram: "telegram_logs",
  whatsapp: "whatsapp_logs",
  sms: "sms_logs",
  discord: "discord_logs",
  slack: "slack_logs",
}

/** Longer than the dispatch route's maxDuration. */
const LEASE = "6 minutes"

export async function acquireDispatchLock(db: Db, eventId: string, channel: string): Promise<string | null> {
  const holder = randomUUID()
  const { rowCount } = await db.query(
    `insert into channel_dispatch_locks as l (event_id, channel, holder, expires_at)
     values ($1, $2, $3, now() + interval '${LEASE}')
     on conflict (event_id, channel) do update set holder = excluded.holder, expires_at = excluded.expires_at
     where l.expires_at < now()`,
    [eventId, channel, holder],
  )
  return rowCount ? holder : null
}

export async function releaseDispatchLock(db: Db, eventId: string, channel: string, holder: string) {
  await db.query(`delete from channel_dispatch_locks where event_id = $1 and channel = $2 and holder = $3`, [eventId, channel, holder])
}

/** Compare-and-swap so two tabs confirming the same resend start only one round. */
export async function startNextRound(db: Db, eventId: string, expectedRound: number): Promise<number | null> {
  const { rows } = await db.query<{ dispatch_round: number }>(
    `update events set dispatch_round = dispatch_round + 1 where id = $1 and dispatch_round = $2 returning dispatch_round`,
    [eventId, expectedRound],
  )
  return rows[0]?.dispatch_round ?? null
}

const broadcast = (c: SendChannel) => c === "discord" || c === "slack"

/**
 * Contacts already delivered (or mid-delivery) this round. Broadcast channels use "".
 * Legacy rows have a null round and belong to round 0.
 */
export async function deliveredIn(db: Db, channel: SendChannel, eventId: string, round: number): Promise<Set<string>> {
  const { rows } = await db.query<{ key: string }>(
    `select distinct ${broadcast(channel) ? "''" : "contact_id::text"} as key from ${TABLES[channel]}
     where event_id = $1 and coalesce(dispatch_round, 0) = $2 and coalesce(status, '') <> 'failed'`,
    [eventId, round],
  )
  return new Set(rows.map((r) => r.key))
}

/**
 * Reserves the unique log row before sending. Returns null if another worker has it.
 * A crash after delivery leaves the row as 'pending', which is never retried automatically.
 */
export async function claimDelivery(
  db: Db,
  channel: SendChannel,
  o: { eventId: string; userId: string; round: number; contactId?: string; units?: number; webhook?: string; content?: string; slackChannel?: string | null },
): Promise<string | null> {
  const table = TABLES[channel]
  const cols: Record<string, unknown> = { event_id: o.eventId, dispatch_round: o.round, status: "pending" }
  let key = "event_id, channel, contact_id, dispatch_round"
  let time = "sent_at"
  if (broadcast(channel)) {
    Object.assign(cols, { user_id: o.userId, webhook_url: o.webhook, message_content: o.content })
    if (channel === "slack") cols.channel = o.slackChannel ?? null
    key = "event_id, dispatch_round"
    time = "created_at"
  } else {
    Object.assign(cols, { contact_id: o.contactId, channel })
    if (channel === "sms") cols.segments = o.units ?? 1
  }
  const names = Object.keys(cols)
  const partial = channel === "whatsapp" || channel === "sms" ? "" : "where dispatch_round is not null"
  const { rows } = await db.query<{ id: string }>(
    `insert into ${table} as l (id, ${time}, ${names.join(", ")})
     values (gen_random_uuid(), now(), ${names.map((_, i) => `$${i + 1}`).join(", ")})
     on conflict (${key}) ${partial} do update
       set status = 'pending', error_message = null, ${time} = now()
       where l.status = 'failed'
     returning id`,
    Object.values(cols),
  )
  return rows[0]?.id ?? null
}

export async function finishDelivery(db: Db, channel: SendChannel, id: string, error: string | null, providerMessageId?: string) {
  if (channel === "whatsapp" || channel === "sms") {
    await db.query(`update ${TABLES[channel]} set status = $2, error_message = $3, provider_message_id = $4 where id = $1`, [id, error ? "failed" : "sent", error, providerMessageId ?? null])
  } else {
    await db.query(`update ${TABLES[channel]} set status = $2, error_message = $3 where id = $1`, [id, error ? "failed" : "sent", error])
  }
}
