import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { registerHooks } from "node:module"
import { readFileSync, existsSync } from "node:fs"
import path from "node:path"
import test from "node:test"
import { fileURLToPath, pathToFileURL } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const appRoot = path.join(root, "apps/sunrise-web")
const requireFromApp = createRequire(path.join(appRoot, "package.json"))
const ts = requireFromApp("typescript")
const React = requireFromApp("react")
const { renderToStaticMarkup } = requireFromApp("react-dom/server")

const EXTENSIONS = [".tsx", ".ts", ".jsx", ".js", ".mjs"]

function resolveFile(base) {
  if (existsSync(base) && !base.endsWith(path.sep)) {
    try {
      if (readFileSync(base)) return base
    } catch {
      // Directory or unreadable path; try extensions below.
    }
  }
  for (const ext of EXTENSIONS) {
    const candidate = base + ext
    if (existsSync(candidate)) return candidate
  }
  for (const ext of EXTENSIONS) {
    const candidate = path.join(base, "index" + ext)
    if (existsSync(candidate)) return candidate
  }
  return null
}

function aliasPath(specifier) {
  if (specifier === "@/components/ui/sidebar") return resolveFile(path.join(appRoot, "components/ui/sidebar"))
  if (specifier.startsWith("@/components/ui/")) {
    return resolveFile(path.join(root, "packages/ui/src", specifier.slice("@/components/ui/".length)))
  }
  if (specifier.startsWith("@/")) return resolveFile(path.join(appRoot, specifier.slice(2)))
  if (specifier === "@repo/ui") return resolveFile(path.join(root, "packages/ui/src/index"))
  if (specifier.startsWith("@repo/ui/")) return resolveFile(path.join(root, "packages/ui/src", specifier.slice("@repo/ui/".length)))
  if (specifier === "@repo/shared-types") return resolveFile(path.join(root, "packages/shared-types/src/index"))
  if (specifier === "@repo/config") return resolveFile(path.join(root, "packages/config/src/index"))
  return null
}

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "next/link") {
      return { url: pathToFileURL(path.join(root, "tests/stubs/next-link.mjs")).href, shortCircuit: true }
    }
    if (specifier.endsWith(".css")) {
      return { url: pathToFileURL(path.join(root, "tests/stubs/empty.mjs")).href, shortCircuit: true }
    }
    if (
      specifier === "react" ||
      specifier.startsWith("react/") ||
      specifier === "react-dom" ||
      specifier.startsWith("react-dom/")
    ) {
      return { url: pathToFileURL(requireFromApp.resolve(specifier)).href, shortCircuit: true }
    }
    const aliased = aliasPath(specifier)
    if (aliased) return { url: pathToFileURL(aliased).href, shortCircuit: true }
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
      const parent = fileURLToPath(context.parentURL)
      const resolved = resolveFile(path.resolve(path.dirname(parent), specifier))
      if (resolved) return { url: pathToFileURL(resolved).href, shortCircuit: true }
    }
    return next(specifier, context)
  },
  load(url, context, next) {
    if (url.startsWith("file:") && /\.(tsx|ts)$/.test(url)) {
      const filename = fileURLToPath(url)
      const source = readFileSync(filename, "utf8")
      const { outputText } = ts.transpileModule(source, {
        fileName: filename,
        compilerOptions: {
          jsx: ts.JsxEmit.ReactJSX,
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          esModuleInterop: true,
        },
      })
      return { format: "module", source: outputText, shortCircuit: true }
    }
    return next(url, context)
  },
})

const { BrandProvider } = await import(pathToFileURL(path.join(root, "packages/ui/src/brand-provider.tsx")).href)
const { default: EventDetailsStep } = await import(pathToFileURL(path.join(appRoot, "components/events/create/event-details-step.tsx")).href)
const { default: AudienceStep } = await import(pathToFileURL(path.join(appRoot, "components/events/create/audience-step.tsx")).href)
const { default: EmailTemplateStep } = await import(pathToFileURL(path.join(appRoot, "components/events/create/email-template-step.tsx")).href)
const { default: ReviewStep } = await import(pathToFileURL(path.join(appRoot, "components/events/create/review-step.tsx")).href)
const { DEMO_CATEGORIES, DEMO_CONTACTS, countDemoRecipients } = await import(pathToFileURL(path.join(appRoot, "lib/sunrise-demo-data.ts")).href)
const { MEMORIAL_DEMO_CONTACTS } = await import(pathToFileURL(path.join(root, "packages/marketing/src/lib/memorial-demo-data.ts")).href)

function demoForm() {
  return {
    title: "Summer Garden Party",
    description: "Bring a dish to share.",
    eventDate: "2027-01-12T17:00",
    location: "Community hall",
    categoryId: "all",
    emailSubject: "You're invited: Summer Garden Party",
    emailTemplate: "<p>You're invited</p>",
    sendOption: "now",
    scheduledSendTime: "",
    channels: ["email"],
    templateKey: "generic",
    shortMessage: null,
  }
}

function demoAudience() {
  return DEMO_CONTACTS.map((contact) => {
    const [first, ...rest] = contact.name.split(" ")
    return { id: contact.id, first_name: first, last_name: rest.join(" ") || null, email: contact.email }
  })
}

const demoConfig = {
  tier: "pro",
  live: ["email"],
  hostName: "Sunrise Team",
  webhooks: { discord: false, slack: false },
}

function render(node) {
  return renderToStaticMarkup(React.createElement(BrandProvider, { brand: "sunrise" }, node))
}

test("public demo source wires channels, date acceptance, and template props", () => {
  const source = readFileSync(path.join(appRoot, "components/public/demo/sunrise-flow-demo.tsx"), "utf8")
  assert.match(source, /channels:\s*\["email"\]/)
  assert.match(source, /role="progressbar"/)
  assert.match(source, /demo-step-bar/)
  assert.match(source, /onAccept=\{setAccepted\}/)
  assert.match(source, /audience=\{audience\}/)
  assert.match(source, /config=\{DEMO_CONFIG\}/)
  assert.match(source, /<ReviewStep value=\{form\} estimatedRecipients=\{estimatedRecipients\} demo/)
  assert.match(source, /<EventDetailsStep[\s\S]*demo/)
  assert.equal(source.includes("/api/events/clashes"), false)
})

test("demo contacts stay on example.com and sample clashes skip the live API", () => {
  for (const contact of [...DEMO_CONTACTS, ...MEMORIAL_DEMO_CONTACTS]) {
    assert.match(contact.email, /(?:@|\.)example\.com$/)
  }
  const picker = readFileSync(path.join(appRoot, "components/events/create/date-clash-picker.tsx"), "utf8")
  const details = readFileSync(path.join(appRoot, "components/events/create/event-details-step.tsx"), "utf8")
  const sunsetDemo = readFileSync(path.join(appRoot, "components/public/demo/sunset-flow-demo.tsx"), "utf8")
  assert.match(picker, /buildDemoClashResponse/)
  assert.match(picker, /buildSunsetDemoClashResponse/)
  assert.match(picker, /if \(demo\)/)
  assert.match(details, /demo=\{demo\}/)
  assert.match(sunsetDemo, /<EventDetailsStep[\s\S]*demo/)
  assert.equal(sunsetDemo.includes("/api/events/clashes"), false)
})

test("demo flow renders every step without the error boundary copy", () => {
  const form = demoForm()
  const noop = () => {}
  const steps = [
    ["Event details", render(React.createElement(EventDetailsStep, { value: form, onChange: noop, accepted: null, onAccept: noop, demo: true }))],
    ["Audience", render(React.createElement(AudienceStep, { categories: DEMO_CATEGORIES, estimatedRecipients: countDemoRecipients("all"), value: form, onChange: noop }))],
    ["Template", render(React.createElement(EmailTemplateStep, { value: form, onChange: noop, audience: demoAudience(), config: demoConfig }))],
    ["Review", render(React.createElement(ReviewStep, { value: form, estimatedRecipients: countDemoRecipients("all"), demo: true }))],
  ]

  for (const [name, html] of steps) {
    assert.ok(html.length > 40, `${name} rendered empty`)
    assert.equal(html.includes("Something went wrong"), false, `${name} showed the error boundary`)
  }

  assert.match(steps[0][1], /Summer Garden Party/)
  assert.match(steps[0][1], /Choose a date|Event date|Start time/)
  assert.match(steps[1][1], /Recipient group/)
  assert.match(steps[1][1], /Estimated recipients/)
  assert.match(steps[2][1], /Template|Email|Message preview|channel|Invitation/i)
  assert.match(steps[2][1], /Edit HTML/)
  assert.match(steps[3][1], /Review before creating/)
  assert.match(steps[3][1], /token/i)
})
