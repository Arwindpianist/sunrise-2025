import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const appRoot = path.join(root, "apps/sunrise-web")

test("auth callback redirects leftover links and live emails do not use it", () => {
  const callback = readFileSync(path.join(appRoot, "app/auth/callback/route.ts"), "utf8")
  const forgot = readFileSync(path.join(appRoot, "app/api/auth/forgot-password/route.ts"), "utf8")
  assert.match(callback, /\/login/)
  assert.match(callback, /\/reset-password/)
  assert.equal(callback.includes("exchangeCodeForSession"), false)
  assert.match(forgot, /\/reset-password\?token=/)
  assert.equal(forgot.includes("/auth/callback"), false)
})

test("referral completion is shared, pending-only, and unique per referred email", () => {
  const lib = readFileSync(path.join(appRoot, "lib/referrals.ts"), "utf8")
  const signup = readFileSync(path.join(appRoot, "app/api/signup-server/route.ts"), "utf8")
  const auth = readFileSync(path.join(appRoot, "lib/auth.ts"), "utf8")
  const migration = readFileSync(path.join(root, "db/migrations/011_referrals_referred_email_unique.sql"), "utf8")
  assert.match(lib, /status = 'pending'/)
  assert.match(lib, /for update/)
  assert.match(signup, /completePendingReferralForEmail/)
  assert.match(auth, /completePendingReferralForEmail/)
  assert.match(migration, /lower\(referred_email\)/)
})
