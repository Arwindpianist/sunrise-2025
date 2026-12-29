import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const appRoot = path.join(root, "apps/sunrise-web")

test("token purchase uses authenticated pack identity and webhook credits from TOPUP config", () => {
  const balance = readFileSync(path.join(appRoot, "app/dashboard/balance/page.tsx"), "utf8")
  const intent = readFileSync(path.join(appRoot, "app/api/payment/create-intent/route.ts"), "utf8")
  const webhook = readFileSync(path.join(appRoot, "app/api/webhooks/stripe/route.ts"), "utf8")
  const credit = readFileSync(path.join(appRoot, "lib/credit-token-purchase.ts"), "utf8")
  const purchase = readFileSync(path.join(appRoot, "app/api/tokens/purchase/route.ts"), "utf8")
  const migration = readFileSync(path.join(root, "db/migrations/010_transactions_stripe_payment_id.sql"), "utf8")

  assert.match(balance, /\/api\/payment\/create-intent/)
  assert.match(balance, /packName: pack\.name/)
  assert.equal(balance.includes("supabase.functions.invoke"), false)
  assert.equal(balance.includes("create-payment"), false)

  assert.match(intent, /getServerSession/)
  assert.match(intent, /findTopupPack/)
  assert.equal(intent.includes("body.amount"), false)
  assert.match(intent, /pack_name: pack\.name/)
  assert.match(intent, /Payments disabled on preview|PREVIEW_PAYMENTS_DISABLED/)
  assert.match(intent, /sk_live_/)

  assert.match(webhook, /constructEvent/)
  assert.match(webhook, /STRIPE_WEBHOOK_SECRET|getStripeWebhookSecret/)
  assert.match(webhook, /payment_intent\.succeeded/)
  assert.match(webhook, /findTopupPack/)
  assert.equal(webhook.includes("metadata?.tokens"), false)

  assert.match(credit, /findTopupPack/)
  assert.match(credit, /on conflict \(stripe_payment_id\) do nothing/)
  assert.match(purchase, /410/)
  assert.match(migration, /stripe_payment_id/)
})
