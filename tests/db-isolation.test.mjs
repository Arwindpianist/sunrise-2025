// Runs against a database seeded by scripts/seed-calendar-channels.mjs.
// Skipped unless TEST_DATABASE_URL is set. Refuses the production host.
import "./ts-resolve.mjs"
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { after, describe, test } from "node:test"

const { loadCommitments, withClashReader } = await import("../apps/sunrise-web/lib/clash-db.ts")
const store = await import("../apps/sunrise-web/lib/dispatch-store.ts")

const url = process.env.TEST_DATABASE_URL || ""
if (url.includes("ep-lingering-art-aj4gqffr")) throw new Error("Refusing to run against production")

const A = "dddddddd-0000-4000-8000-000000000001"
const B = "dddddddd-0000-4000-8000-000000000002"
const A_CONTACT = "dddddddd-1111-4000-8000-000000000004"
const B_CONTACT = "dddddddd-1111-4000-8000-000000000900"
const B_EVENT = "dddddddd-3333-4000-8000-000000000001"

describe("database guarantees", { skip: !url && "set TEST_DATABASE_URL to a seeded demo database" }, () => {
  const { Pool } = createRequire(new URL("../apps/sunrise-web/package.json", import.meta.url))("pg")
  const pool = url ? new Pool({ connectionString: url, ssl: { rejectUnauthorized: false }, max: 4 }) : null
  after(() => pool?.end())

  const visible = (user) => withClashReader(pool, user, async (c) =>
    (await c.query("select contact_id from contact_availability")).rows.map((r) => r.contact_id))

  test("each organiser sees only their own contacts' availability", async () => {
    const a = await visible(A)
    const b = await visible(B)
    assert.ok(a.length > 0 && !a.includes(B_CONTACT))
    assert.deepEqual([...new Set(b)], [B_CONTACT])
    assert.deepEqual(await visible(""), [])
    assert.deepEqual(await loadCommitments(pool, A, [B_CONTACT], "2027-01-01", "2027-12-31"), [])
    assert.deepEqual(await loadCommitments(pool, B, [A_CONTACT], "2027-01-01", "2027-12-31"), [])
  })

  test("cross-event clues carry no title or organiser", async () => {
    const rows = await loadCommitments(pool, A, [A_CONTACT], "2027-03-01", "2027-03-31")
    assert.deepEqual(rows, [{ contactId: A_CONTACT, start: "2027-03-13", end: "2027-03-13", category: "wedding", source: "sunrise_event" }])
  })

  test("note, consents and tokens are not readable", async () => {
    for (const sql of ["select note from contact_availability", "select * from contact_availability",
      "select * from availability_consents", "select * from guest_calendar_connections", "select title from events"]) {
      await assert.rejects(withClashReader(pool, A, (c) => c.query(sql)), { code: "42501" }, sql)
    }
  })

  test("role and identity do not leak to the pooled connection", async () => {
    const one = new Pool({ connectionString: url, ssl: { rejectUnauthorized: false }, max: 1 })
    try {
      await withClashReader(one, A, (c) => c.query("select 1"))
      const { rows } = await one.query("select current_user as role, current_setting('app.user_id', true) as uid")
      assert.notEqual(rows[0].role, "clash_reader")
      assert.ok(!rows[0].uid)
    } finally { await one.end() }
  })

  test("dispatch lock, unique claim and single resend round", async () => {
    const { rows } = await pool.query(
      `insert into events (id, user_id, title, event_date, category, email_subject, email_template, status, created_at, brand_id)
       select gen_random_uuid(), user_id, 'Dispatch test', event_date, category, email_subject, email_template, 'draft', now(), brand_id
       from events where id = $1 returning id`, [B_EVENT])
    const eventId = rows[0].id
    try {
      const locks = await Promise.all([1, 2, 3].map(() => store.acquireDispatchLock(pool, eventId, "sms")))
      assert.equal(locks.filter(Boolean).length, 1)
      const other = await store.acquireDispatchLock(pool, eventId, "email")
      assert.ok(other)
      await store.releaseDispatchLock(pool, eventId, "sms", locks.find(Boolean))
      assert.ok(await store.acquireDispatchLock(pool, eventId, "sms"))

      for (const channel of ["email", "telegram", "whatsapp", "sms", "discord", "slack"]) {
        const o = { eventId, userId: B, round: 0, contactId: B_CONTACT, webhook: "https://example.com/hook", content: "Hi" }
        const claims = await Promise.all([store.claimDelivery(pool, channel, o), store.claimDelivery(pool, channel, o)])
        const id = claims.find(Boolean)
        assert.equal(claims.filter(Boolean).length, 1, channel)
        await store.finishDelivery(pool, channel, id, "boom")
        assert.equal((await store.deliveredIn(pool, channel, eventId, 0)).size, 0, channel)
        assert.equal(await store.claimDelivery(pool, channel, o), id, channel)
        await store.finishDelivery(pool, channel, id, null)
        assert.equal(await store.claimDelivery(pool, channel, o), null, channel)
        assert.equal((await store.deliveredIn(pool, channel, eventId, 0)).size, 1, channel)
      }
      const rounds = await Promise.all([store.startNextRound(pool, eventId, 0), store.startNextRound(pool, eventId, 0)])
      assert.deepEqual(rounds.filter((r) => r !== null), [1])
    } finally {
      for (const t of ["email_logs", "telegram_logs", "discord_logs", "slack_logs"]) {
        await pool.query(`delete from ${t} where event_id = $1`, [eventId])
      }
      await pool.query("delete from events where id = $1", [eventId])
    }
  })
})
