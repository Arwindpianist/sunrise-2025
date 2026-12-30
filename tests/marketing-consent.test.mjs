import "./ts-resolve.mjs"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

const {
  coerceMarketingOptIn,
  recordMarketingChoice,
  saveRegisterMarketingConsent,
  toggleMarketingConsent,
  filterMarketingRecipients,
  canSendMarketingEmail,
} = await import("../apps/sunrise-web/lib/marketing-consent.ts")

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const appRoot = path.join(root, "apps/sunrise-web")

function memoryUsers() {
  const rows = new Map()
  return {
    rows,
    async query(sql, params = []) {
      if (sql.includes("update users") && sql.includes("marketing_opt_in")) {
        const [id, optIn, at, source] = params
        const current = rows.get(id) || { id }
        const next = {
          ...current,
          marketing_opt_in: optIn === true,
          marketing_opt_in_at: at,
          marketing_opt_in_source: source,
        }
        rows.set(id, next)
        return { rows: [next], rowCount: 1 }
      }
      if (sql.includes("from users") && sql.includes("where id")) {
        const row = rows.get(params[0])
        return { rows: row ? [row] : [], rowCount: row ? 1 : 0 }
      }
      throw new Error(`Unexpected query: ${sql}`)
    },
  }
}

test("register save persists the marketing choice with source register", async () => {
  const db = memoryUsers()
  db.rows.set("user-1", { id: "user-1", marketing_opt_in: false })

  assert.equal(coerceMarketingOptIn(true), true)
  assert.equal(coerceMarketingOptIn("true"), false)
  assert.equal(coerceMarketingOptIn(undefined), false)

  const saved = await saveRegisterMarketingConsent(db, "user-1", true, new Date("2026-12-30T06:00:00.000Z"))
  assert.deepEqual(saved, {
    marketing_opt_in: true,
    marketing_opt_in_at: "2026-12-30T06:00:00.000Z",
    marketing_opt_in_source: "register",
  })
  assert.equal(db.rows.get("user-1").marketing_opt_in, true)
  assert.equal(db.rows.get("user-1").marketing_opt_in_source, "register")

  const declined = await saveRegisterMarketingConsent(db, "user-1", false, new Date("2026-12-30T06:01:00.000Z"))
  assert.equal(declined.marketing_opt_in, false)
  assert.equal(declined.marketing_opt_in_source, "register")
})

test("settings toggle records timestamp and source on every change", async () => {
  const db = memoryUsers()
  db.rows.set("user-1", { id: "user-1", marketing_opt_in: false })

  const enabled = await toggleMarketingConsent(db, "user-1", true, new Date("2026-12-30T07:00:00.000Z"))
  assert.deepEqual(enabled, {
    marketing_opt_in: true,
    marketing_opt_in_at: "2026-12-30T07:00:00.000Z",
    marketing_opt_in_source: "settings",
  })

  const disabled = await toggleMarketingConsent(db, "user-1", false, new Date("2026-12-30T07:05:00.000Z"))
  assert.equal(disabled.marketing_opt_in, false)
  assert.equal(disabled.marketing_opt_in_at, "2026-12-30T07:05:00.000Z")
  assert.equal(disabled.marketing_opt_in_source, "settings")
  assert.equal(recordMarketingChoice(true, "settings", new Date("2026-12-30T07:06:00.000Z")).marketing_opt_in_source, "settings")
})

test("marketing send filter keeps only opted-in recipients", () => {
  const audience = [
    { email: "alex@example.com", marketing_opt_in: true },
    { email: "blair@example.com", marketing_opt_in: false },
    { email: "casey@example.com", marketing_opt_in: null },
    { email: "devon@example.com" },
  ]
  assert.deepEqual(filterMarketingRecipients(audience), [{ email: "alex@example.com", marketing_opt_in: true }])
  assert.equal(canSendMarketingEmail({ email: "alex@example.com", marketing_opt_in: true }), true)
  assert.equal(canSendMarketingEmail({ email: "blair@example.com", marketing_opt_in: false }), false)
  assert.equal(canSendMarketingEmail(null), false)
})

test("register, consent API, settings, and marketing send use the Neon consent fields", () => {
  const signup = readFileSync(path.join(appRoot, "app/api/signup-server/route.ts"), "utf8")
  const registerApi = readFileSync(path.join(appRoot, "app/api/auth/register/route.ts"), "utf8")
  const consent = readFileSync(path.join(appRoot, "app/api/user/consent/route.ts"), "utf8")
  const settings = readFileSync(path.join(appRoot, "app/dashboard/settings/page.tsx"), "utf8")
  const toggle = readFileSync(path.join(appRoot, "components/settings/marketing-emails-toggle.tsx"), "utf8")
  const send = readFileSync(path.join(appRoot, "lib/send-marketing-email.ts"), "utf8")
  const migration = readFileSync(path.join(root, "db/migrations/012_users_marketing_opt_in.sql"), "utf8")

  assert.match(signup, /consentMarketing/)
  assert.match(signup, /saveRegisterMarketingConsent/)
  assert.match(registerApi, /saveRegisterMarketingConsent/)
  assert.match(consent, /getServerSession/)
  assert.match(consent, /toggleMarketingConsent/)
  assert.equal(consent.includes("createRouteHandlerClient"), false)
  assert.match(settings, /MarketingEmailsToggle/)
  assert.match(toggle, /Marketing emails/)
  assert.match(toggle, /\/api\/user\/consent/)
  assert.match(send, /canSendMarketingEmail/)
  assert.match(migration, /marketing_opt_in boolean not null default false/)
})
