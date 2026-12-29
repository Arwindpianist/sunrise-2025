import "./ts-resolve.mjs"
import assert from "node:assert/strict"
import { randomBytes } from "node:crypto"
import test from "node:test"

const { suggestDate, buildClashResponse, weekdayOf, isIsoDate } = await import("../apps/sunrise-web/lib/clash-logic.ts")
const { busyDaysToRanges } = await import("../apps/sunrise-web/lib/busy-days.ts")
const { withClashReader } = await import("../apps/sunrise-web/lib/clash-db.ts")
const { encryptGuestToken, decryptGuestToken, hasGuestTokenKey } = await import("../apps/sunrise-web/lib/guest-token-crypto.ts")

const TODAY = "2027-01-01"

test("suggests the nearest free date on the same weekday", () => {
  const s = suggestDate("2027-03-13", TODAY, (d) => (["2027-03-13", "2027-03-06"].includes(d) ? 1 : 0))
  assert.deepEqual(s, { date: "2027-03-20", clashCount: 0 })
})

test("falls back to the fewest clashes and skips past dates", () => {
  const s = suggestDate("2027-03-13", TODAY, (d) => (d === "2027-03-15" ? 0 : weekdayOf(d) === 6 ? 2 : 3))
  assert.deepEqual(s, { date: "2027-03-15", clashCount: 0 })
  const tie = suggestDate("2027-03-13", "2027-03-13", () => 1)
  assert.deepEqual(tie, { date: "2027-03-20", clashCount: 1 })
  assert.equal(isIsoDate("2027-02-30"), false)
})

test("clash response exposes only generic reasons", () => {
  const r = buildClashResponse({
    date: "2027-03-13", month: "2027-03", today: TODAY,
    guests: [{ id: "g1", firstName: "Avery", lastName: "Ashdown" }],
    commitments: [
      { contactId: "g1", start: "2027-03-13", end: "2027-03-13", category: "wedding", source: "sunrise_event", title: "Secret Gala", note: "Private" },
      { contactId: "other", start: "2027-03-13", end: "2027-03-13", category: "busy", source: "calendar" },
    ],
  })
  assert.equal(r.total, 1)
  assert.deepEqual(r.clashing, [{ contactId: "g1", name: "Avery Ashdown", initials: "AA", category: "wedding", reason: "Another wedding" }])
  assert.doesNotMatch(JSON.stringify(r), /Secret|Private|"other"/)
})

test("busy blocks merge into Malaysia days", () => {
  const t = (s) => Date.parse(`${s}+08:00`)
  assert.deepEqual(
    busyDaysToRanges([{ start: t("2027-03-13T09:00"), end: t("2027-03-13T10:00") }, { start: t("2027-03-14T00:00"), end: t("2027-03-15T00:00") }], "2027-03-01", "2027-03-31"),
    [{ start: "2027-03-13", end: "2027-03-14" }],
  )
})

test("role and identity are set in the same transaction as the query", async () => {
  const calls = []
  const client = { query: async (sql, args) => calls.push([sql, args]), release: () => calls.push(["release"]) }
  await withClashReader({ connect: async () => client }, "u1", (c) => c.query("select 1"))
  assert.deepEqual(calls.map(([s]) => s), [
    "begin read only", "select set_config('app.user_id', $1, true)", "set local role clash_reader", "select 1", "commit", "release",
  ])
  calls.length = 0
  await assert.rejects(withClashReader({ connect: async () => client }, "u1", async () => { throw new Error("x") }))
  assert.deepEqual(calls.slice(-2).map(([s]) => s), ["rollback", "release"])
})

test("guest tokens need their own key and reject tampering", () => {
  delete process.env.GUEST_TOKEN_ENCRYPTION_KEY
  process.env.NEXTAUTH_SECRET = randomBytes(32).toString("base64")
  assert.equal(hasGuestTokenKey(), false)
  process.env.GUEST_TOKEN_ENCRYPTION_KEY = randomBytes(32).toString("base64")
  const sealed = encryptGuestToken("refresh", "ctx")
  assert.equal(decryptGuestToken(sealed, "ctx"), "refresh")
  assert.throws(() => decryptGuestToken(sealed, "other"))
  const parts = sealed.split(".")
  parts[3] = Buffer.from("tampered").toString("base64url")
  assert.throws(() => decryptGuestToken(parts.join("."), "ctx"))
})
