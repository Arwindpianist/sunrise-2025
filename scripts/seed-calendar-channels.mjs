/**
 * Apply the clash/channel migrations and seed demo data on a non-production database.
 *
 *   node scripts/seed-calendar-channels.mjs
 *
 * Reads DATABASE_URL and DEMO_SEED_PASSWORD from the environment or
 * apps/sunrise-web/.env.development.local. Refuses the production Neon host.
 * All names are fictional and every email uses example.com.
 */
import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { createRequire } from "node:module"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const require = createRequire(path.join(root, "apps", "sunrise-web", "package.json"))
const { hash } = require("bcryptjs")
const { Pool } = require("pg")

const PRODUCTION_HOST = "ep-lingering-art-aj4gqffr"

const envFile = path.join(root, "apps", "sunrise-web", ".env.development.local")
const env = { ...process.env }
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/)
    if (match && !process.env[match[1]]) env[match[1]] = match[2].trim().replace(/^['"]|['"]$/g, "")
  }
}

const databaseUrl = env.DATABASE_URL
const password = env.DEMO_SEED_PASSWORD
if (!databaseUrl || !password) {
  console.error("DATABASE_URL and DEMO_SEED_PASSWORD are required")
  process.exit(1)
}
if (databaseUrl.includes(PRODUCTION_HOST)) {
  console.error("Refusing to touch the production Neon host")
  process.exit(1)
}

const ORGANISER = "dddddddd-0000-4000-8000-000000000001"
const OTHER_ORGANISER = "dddddddd-0000-4000-8000-000000000002"
const contactId = (n) => `dddddddd-1111-4000-8000-${String(n).padStart(12, "0")}`
const tokenHash = () => crypto.createHash("sha256").update(crypto.randomBytes(32)).digest("hex")

const FIRST = ["Avery", "Blake", "Casey", "Dana", "Ellis", "Frankie", "Harper", "Jamie", "Kendall", "Logan", "Morgan", "Noel"]
const LAST = ["Ashdown", "Birchfield", "Cedarly", "Dunmore"]

const pool = new Pool({ connectionString: databaseUrl, ssl: { rejectUnauthorized: false } })

async function main() {
  for (const file of ["008_contact_availability.sql", "009_whatsapp_sms_channels.sql"]) {
    await pool.query(fs.readFileSync(path.join(root, "db", "migrations", file), "utf8"))
    console.log(`Applied ${file}`)
  }

  const passwordHash = await hash(password, 12)
  const client = await pool.connect()
  try {
    await client.query("begin")
    await client.query(`delete from events where user_id = any($1::uuid[])`, [[ORGANISER, OTHER_ORGANISER]])
    await client.query(`delete from contacts where user_id = any($1::uuid[])`, [[ORGANISER, OTHER_ORGANISER]])
    await client.query(`delete from user_subscriptions where user_id = any($1::uuid[])`, [[ORGANISER, OTHER_ORGANISER]])
    for (const table of ["contact_categories", "onboarding_links", "transactions"]) {
      await client.query(`delete from ${table} where user_id = any($1::uuid[])`, [[ORGANISER, OTHER_ORGANISER]])
    }

    for (const [id, email, name] of [
      [ORGANISER, "demo.organiser@example.com", "Rowan Ellery"],
      [OTHER_ORGANISER, "other.organiser@example.com", "Sasha Marlowe"],
    ]) {
      await client.query(
        `insert into users (id, email, full_name, subscription_plan, token_balance, password_hash, deleted, created_at, updated_at)
         values ($1, $2, $3, 'pro', 1000, $4, false, now(), now())
         on conflict (id) do update set password_hash = excluded.password_hash, subscription_plan = 'pro'`,
        [id, email, name, passwordHash],
      )
      await client.query(
        `insert into user_balances (id, user_id, balance, created_at, updated_at)
         values (gen_random_uuid(), $1, 1000, now(), now())
         on conflict (user_id) do update set balance = 1000`,
        [id],
      )
      await client.query(
        `insert into user_subscriptions (id, user_id, plan_id, status, tier, total_tokens_purchased, current_period_start, current_period_end)
         values (gen_random_uuid(), $1, 'pro', 'active', 'pro', 0, now(), now() + interval '1 year')`,
        [id],
      )
    }

    const family = "dddddddd-2222-4000-8000-000000000001"
    const friends = "dddddddd-2222-4000-8000-000000000002"
    await client.query(
      `insert into contact_categories (id, user_id, name, color) values ($1, $3, 'Family', '#c2410c'), ($2, $3, 'Friends', '#0f766e')`,
      [family, friends, ORGANISER],
    )

    const guests = []
    for (let i = 0; i < 48; i++) {
      const first = FIRST[i % FIRST.length]
      const last = LAST[Math.floor(i / FIRST.length)]
      guests.push({ id: contactId(i + 1), first, last, email: `${first}.${last}@example.com`.toLowerCase() })
    }
    for (const [i, g] of guests.entries()) {
      await client.query(
        `insert into contacts (id, user_id, first_name, last_name, email, phone, telegram_chat_id, category, created_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8, now() - ($9 || ' minutes')::interval)`,
        [
          g.id, ORGANISER, g.first, g.last, g.email,
          // Reserved fictional North American range (555-0100 to 555-0199).
          i >= 44 ? null : `+1202555${String(100 + i).padStart(4, "0")}`,
          i >= 40 ? null : String(900000000 + i),
          i < 16 ? "Family" : "Friends",
          String(i),
        ],
      )
      await client.query(`insert into contact_category_assignments (contact_id, category_id) values ($1, $2)`, [
        g.id,
        i < 16 ? family : friends,
      ])
    }

    const consent = (g) =>
      client.query(
        `insert into availability_consents (contact_id, confirmed_via, verified_email, manage_token_hash) values ($1, 'email', $2, $3)`,
        [g.id, g.email, tokenHash()],
      )
    const away = (g, start, end, category, source = "self_declared") =>
      client.query(
        `insert into contact_availability (contact_id, start_date, end_date, category, note, source)
         values ($1, $2, $3, $4, $5, $6)`,
        [g.id, start, end, category, source === "self_declared" ? "Private demo note" : null, source],
      )

    for (const i of [1, 3, 5, 7, 9, 11, 20]) await consent(guests[i])

    // Saturday 13 March 2027: three clashes. Saturday 20 March stays clear.
    await away(guests[1], "2027-03-13", "2027-03-13", "busy", "calendar")
    await away(guests[5], "2027-03-13", "2027-03-14", "travel")
    // Earlier Saturday also busy, so the suggestion lands on 20 March.
    await away(guests[7], "2027-03-06", "2027-03-06", "busy")
    await away(guests[9], "2027-03-06", "2027-03-06", "travel")
    await away(guests[11], "2027-02-27", "2027-02-27", "busy")
    await away(guests[20], "2027-02-20", "2027-02-20", "event")
    await away(guests[9], "2027-03-24", "2027-03-25", "travel")

    const otherContact = contactId(900)
    const otherEvent = "dddddddd-3333-4000-8000-000000000001"
    await client.query(
      `insert into contacts (id, user_id, first_name, last_name, email, created_at) values ($1, $2, $3, $4, $5, now())`,
      [otherContact, OTHER_ORGANISER, guests[3].first, guests[3].last, guests[3].email],
    )
    await client.query(
      `insert into events (id, user_id, title, event_date, category, email_subject, email_template, status, send_email, created_at, brand_id, template_key, metadata)
       values ($1, $2, 'Confidential Demo Reception', '2027-03-13T18:00:00Z', 'general', 'Demo', '<p>Demo</p>', 'sent', true, now(), 'sunrise', 'wedding', '{"local_date":"2027-03-13","local_time":"18:00"}')`,
      [otherEvent, OTHER_ORGANISER],
    )
    await client.query(
      `insert into event_contacts (id, event_id, contact_id, status, sent_at, created_at) values (gen_random_uuid(), $1, $2, 'sent', now(), now())`,
      [otherEvent, otherContact],
    )
    await consent({ id: otherContact, email: guests[3].email })
    await away({ id: otherContact }, "2027-03-20", "2027-03-20", "busy")

    await client.query(
      `insert into onboarding_links (user_id, token, title, description, expires_at)
       values ($1, 'calendar-channels-demo', 'Demo guest list', 'Seeded Telegram onboarding link', now() + interval '1 year')`,
      [ORGANISER],
    )
    await client.query("commit")
    console.log("Seeded demo.organiser@example.com with 48 contacts")
  } catch (error) {
    await client.query("rollback")
    throw error
  } finally {
    client.release()
    await pool.end()
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
