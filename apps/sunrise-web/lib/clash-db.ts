import type { Pool, PoolClient } from "pg"
import type { AvailabilityCategory, AvailabilitySource, Commitment } from "./clash-logic"

/**
 * Runs reads as the restricted `clash_reader` role. The role switch, the
 * caller identity and every query share one transaction on one connection,
 * so pooled connections never carry another organiser's identity over.
 */
export async function withClashReader<T>(
  pool: Pool,
  userId: string,
  run: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query("begin read only")
    await client.query("select set_config('app.user_id', $1, true)", [userId])
    await client.query("set local role clash_reader")
    const result = await run(client)
    await client.query("commit")
    return result
  } catch (error) {
    await client.query("rollback").catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

export async function loadCommitments(
  pool: Pool,
  userId: string,
  contactIds: string[],
  from: string,
  to: string,
): Promise<Commitment[]> {
  if (contactIds.length === 0) return []
  return withClashReader(pool, userId, async (client) => {
    const stored = await client.query<{
      contact_id: string
      start: string
      end: string
      category: AvailabilityCategory
      source: AvailabilitySource
    }>(
      `select contact_id, to_char(start_date, 'YYYY-MM-DD') as start, to_char(end_date, 'YYYY-MM-DD') as "end",
              category, source
       from contact_availability
       where contact_id = any($1::uuid[]) and start_date <= $3::date and end_date >= $2::date`,
      [contactIds, from, to],
    )
    const events = await client.query<{ contact_id: string; day: string; is_wedding: boolean }>(
      `select contact_id, to_char(day, 'YYYY-MM-DD') as day, is_wedding
       from clash_event_commitments($1::uuid[], $2::date, $3::date)`,
      [contactIds, from, to],
    )
    return [
      ...stored.rows.map((r) => ({
        contactId: r.contact_id,
        start: r.start,
        end: r.end,
        category: r.category,
        source: r.source,
      })),
      ...events.rows.map((r) => ({
        contactId: r.contact_id,
        start: r.day,
        end: r.day,
        category: r.is_wedding ? ("wedding" as const) : ("event" as const),
        source: "sunrise_event" as const,
      })),
    ]
  })
}
