import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const appRoot = path.join(root, "apps/sunrise-web")

function readRoute(rel) {
  return readFileSync(path.join(appRoot, rel), "utf8")
}

test("telegram test and diagnose are admin-only and return 403 for non-admin users", () => {
  const testRoute = readRoute("app/api/telegram/test/route.ts")
  const diagnoseRoute = readRoute("app/api/telegram/diagnose/route.ts")
  const setupRoute = readRoute("app/api/telegram/setup-webhook-test/route.ts")

  for (const source of [testRoute, diagnoseRoute, setupRoute]) {
    assert.match(source, /requireDashboardAdmin/)
    assert.match(source, /status: gate\.status/)
    assert.match(source, /if \(!gate\.ok\)/)
  }

  assert.equal(testRoute.includes("createRouteHandlerClient"), false)
  assert.equal(diagnoseRoute.includes("createRouteHandlerClient"), false)
})

test("telegram diagnose omits the bot token preview and webhook URL", () => {
  const diagnoseRoute = readRoute("app/api/telegram/diagnose/route.ts")
  assert.equal(diagnoseRoute.includes("tokenPreview"), false)
  assert.equal(diagnoseRoute.includes("TELEGRAM_BOT_TOKEN.substring"), false)
  assert.match(diagnoseRoute, /pending_update_count/)
  assert.match(diagnoseRoute, /last_error_message/)
  assert.match(diagnoseRoute, /url_set/)
  assert.equal(diagnoseRoute.includes("webhookUrl"), false)
  assert.equal(/url:\s*webhookInfo/.test(diagnoseRoute), false)
})
