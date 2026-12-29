import "./ts-resolve.mjs"
import assert from "node:assert/strict"
import test from "node:test"

const { ALL_CHANNELS, CHANNEL_RATES, CHANNEL_COSTS_RM, channelRate, requiredTierFor } = await import("../apps/sunrise-web/lib/channel-rates.ts")
const { computeBreakdown, normalizePhone } = await import("../apps/sunrise-web/lib/channel-cost.ts")
const { measureSms, normalizeSmsText } = await import("../apps/sunrise-web/lib/sms-segments.ts")

const TIERS = ["free", "basic", "pro", "enterprise"]

test("a higher plan never costs more tokens per message", () => {
  for (const channel of ALL_CHANNELS) {
    const rates = TIERS.map((t) => CHANNEL_RATES[channel][t])
    rates.forEach((rate, i) => {
      assert.ok(Number.isInteger(rate) && rate > 0, `${channel}/${TIERS[i]}`)
      if (i > 0) assert.ok(rate <= rates[i - 1], `${channel} costs more on ${TIERS[i]}`)
    })
    assert.ok(CHANNEL_COSTS_RM[channel] >= 0)
  }
})

test("unknown tiers use the free rate and plan gates hold", () => {
  assert.equal(channelRate("sms", "mystery"), CHANNEL_RATES.sms.free)
  assert.equal(requiredTierFor("telegram", "free"), "basic")
  assert.equal(requiredTierFor("slack", "basic"), "pro")
  assert.equal(requiredTierFor("slack", "pro"), null)
})

test("SMS segments follow GSM-7 and UCS-2 limits", () => {
  assert.equal(measureSms("").segments, 0)
  assert.equal(measureSms("a".repeat(160)).segments, 1)
  assert.equal(measureSms("a".repeat(161)).segments, 2)
  assert.equal(measureSms("a".repeat(306)).segments, 2)
  assert.equal(measureSms("a".repeat(307)).segments, 3)
  assert.equal(measureSms("€").units, 2)
  assert.equal(measureSms("a".repeat(159) + "€").segments, 2)
  assert.equal(measureSms("好".repeat(70)).encoding, "UCS-2")
  assert.equal(measureSms("好".repeat(70)).segments, 1)
  assert.equal(measureSms("好".repeat(71)).segments, 2)
  assert.equal(measureSms("好".repeat(135)).segments, 3)
  assert.equal(measureSms(normalizeSmsText("You’re invited…")).encoding, "GSM-7")
})

test("phone numbers are normalised", () => {
  assert.equal(normalizePhone("012-000 0000"), "+60120000000")
  assert.equal(normalizePhone("+1 202 555 0100"), "+12025550100")
  assert.equal(normalizePhone("n/a"), null)
})

const contacts = [
  { id: "a", first_name: "Avery", email: "a@example.com", phone: "+12025550100", telegram_chat_id: "1" },
  { id: "b", first_name: "Blake", email: "b@example.com" },
]
const base = { contacts, tier: "pro", isLive: () => true, smsText: () => "a".repeat(200) }

test("cost breakdown multiplies units by rate and lists skipped guests", () => {
  const r = computeBreakdown({ ...base, channels: ["email", "telegram", "whatsapp", "sms", "discord"] })
  const by = Object.fromEntries(r.lines.map((l) => [l.channel, l]))
  assert.equal(by.email.recipients, 2)
  assert.equal(by.sms.units, 2)
  assert.equal(by.sms.tokens, 2 * channelRate("sms", "pro"))
  assert.deepEqual(by.telegram.skipped, [{ id: "b", name: "Blake" }])
  assert.equal(by.discord.units, 1)
  assert.equal(r.tokens, r.lines.reduce((s, l) => s + l.tokens, 0))
  assert.equal(r.recipients, 2)
})

test("preview-only channels and delivered guests cost nothing", () => {
  const r = computeBreakdown({ ...base, channels: ["email", "whatsapp"], isLive: (c) => c !== "whatsapp", alreadySent: (c, id) => c === "email" && id === "a" })
  assert.equal(r.tokens, 1)
  assert.equal(r.lines[1].previewOnly, true)
})
