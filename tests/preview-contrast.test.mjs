import "./ts-resolve.mjs"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

const { wrapSunsetEmailPreview, buildMemorialEmailChannelPreviewHtml } = await import(
  "../packages/marketing/src/memorial-preview-html.ts"
)

const read = (file) => readFileSync(new URL(`../apps/sunrise-web/${file}`, import.meta.url), "utf8")

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

function rule(html, selector) {
  const start = html.indexOf(`${selector} {`)
  assert.notEqual(start, -1, selector)
  return html.slice(start, html.indexOf("}", start))
}

const prop = (css, name) => css.match(new RegExp(`(?:^|[\\s;{])${name}:\\s*(#[0-9a-f]{6})`, "i"))?.[1]

test("Sunset email preview keeps template colours and readable defaults", () => {
  const html = buildMemorialEmailChannelPreviewHtml("service")
  for (const selector of [".g-top", ".g-meta"]) {
    const css = rule(html, selector)
    assert.ok(contrast(prop(css, "color"), prop(css, "background")) >= 4.5, selector)
  }
  const surface = rule(html, ".email-preview")
  const bg = prop(surface, "background")
  assert.ok(contrast(prop(surface, "color"), bg) >= 4.5)
  for (const selector of [':not([style*="color"])) h1', ':not([style*="color"])) p', ":where(.email-preview > div) .sig"]) {
    assert.ok(contrast(prop(rule(html, selector), "color"), bg) >= 4.5, selector)
  }

  const template = `<div style="background: #f8f6f1; color: #33302a;"><h1 style="color: #5a5344;">Title</h1></div>`
  for (const live of [undefined, { guest: "Alex" }]) {
    const wrapped = wrapSunsetEmailPreview(template, "Subject", live)
    assert.ok(wrapped.includes(template))
    assert.doesNotMatch(wrapped, /color:[^;]*!important/)
  }

  const templates = read("components/memorial-email-templates.tsx")
  for (const block of templates.split("<div style=\"font-family").slice(1)) {
    const templateBg = prop(block, "background")
    for (const [, color] of block.matchAll(/color:\s*(#[0-9a-f]{6})/gi)) {
      assert.ok(contrast(color, templateBg) >= 4.5, `${color} on ${templateBg}`)
    }
  }
})

test("Discord footer in the playground meets 4.5:1", () => {
  const src = read("components/playground/playground-account-tools.tsx")
  const color = src.match(/text-\[(#[0-9a-f]{6})\]">\{discordPreview\.embeds\[0\]\.footer/i)?.[1]
  assert.ok(color)
  assert.ok(contrast(color, "#2f3136") >= 4.5)
})
