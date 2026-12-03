import type { Metadata } from "next"
import Link from "next/link"
import {
  ArrowRight,
  Bell,
  Eye,
  Flower2,
  HandHeart,
  HeartHandshake,
  Mail,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import MemorialTemplateBrowser from "@/components/public/memorial-template-browser"
import { getTemplatesByChannel } from "@/lib/template-registry"

export const metadata: Metadata = {
  title: "Memorial Notices and Templates | Sunset",
  description:
    "Dignified memorial service announcements, condolence notes, private gathering notices, and acknowledgements across email, Telegram, Discord, and Slack.",
}

const USE_CASES: Record<string, string> = {
  service: "Announce arrangements, service time and place, livestream, and reception details in one clear notice.",
  condolence: "Send a measured message of sympathy to family, friends, or a wider community.",
  gathering: "Share details only with invited guests, with wording that keeps the gathering private.",
  remembrance: "Invite people to share memories and celebrate a life, with a warmer, reflective tone.",
  acknowledgement: "Thank people afterwards for their presence, messages, flowers, and support.",
  generic: "A gentle family update when none of the other presets quite fits.",
}

const STEPS = [
  {
    title: "Choose a preset",
    body: "Start from a memorial preset written for the moment, not a party invitation with the words changed.",
  },
  {
    title: "Personalise gently",
    body: "Add the honoree's name, service details, livestream link, and your family name. Every line stays editable.",
  },
  {
    title: "Send with care",
    body: "Reach family and community by email, Telegram, Discord, or Slack, and follow delivery from your dashboard.",
  },
]

const COMMITMENTS = [
  {
    icon: ShieldCheck,
    title: "Private by default",
    body: "Gathering notices are worded for invited guests only, so sensitive details are not broadcast wider than intended.",
  },
  {
    icon: Sparkles,
    title: "Calm, measured tone",
    body: "No celebratory language, no hype. Presets use quiet wording suited to services, condolences, and remembrance.",
  },
  {
    icon: Eye,
    title: "Delivery visibility",
    body: "See who received your notice and who may still need a personal follow-up, without chasing replies across apps.",
  },
  {
    icon: Bell,
    title: "Timely updates",
    body: "When arrangements change, send a short update to the same audience instead of starting again from scratch.",
  },
]

export default function MemorialPage() {
  const presets = getTemplatesByChannel("email", "sunset")

  return (
    <div className="bg-background">
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-primary/15 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 top-24 h-72 w-72 rounded-full bg-primary/10 blur-3xl"
        />
        <div className="relative mx-auto max-w-5xl px-6 py-16 sm:py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            Sunset - Memorials &amp; Remembrance
          </p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Memorial notices, handled with care.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            Service announcements, condolence notes, private gatherings, and acknowledgements, prepared as
            dignified presets for email, Telegram, Discord, and Slack, so families can reach everyone who
            needs to know without rewriting difficult words under pressure.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/dashboard/events/create">
                Create a memorial notice
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="#templates">Browse memorial templates</Link>
            </Button>
          </div>
          <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-2">
              <Flower2 className="h-4 w-4 text-primary" /> 6 presets per channel
            </span>
            <span className="inline-flex items-center gap-2">
              <Mail className="h-4 w-4 text-primary" /> Email, Telegram, Discord, Slack
            </span>
            <span className="inline-flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" /> One shared family contact list
            </span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 py-12">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">A preset for each moment</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          The same six memorial presets are available on every channel, so tone stays consistent whether a
          relative reads email or a community sees Discord.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {presets.map((preset) => (
            <div key={preset.key} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h3 className="font-semibold text-foreground">{preset.label}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{USE_CASES[preset.key]}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="templates" className="border-y border-border bg-muted/30">
        <div className="mx-auto max-w-5xl scroll-mt-24 px-6 py-14">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">Preview the memorial templates</h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Pick a channel and a preset to see exactly what recipients receive. These are the same templates
            available in the event creator on Sunset.
          </p>
          <div className="mt-8">
            <MemorialTemplateBrowser />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 py-14">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">How it works</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <div key={step.title} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <p className="text-sm font-semibold text-primary">Step {index + 1}</p>
              <h3 className="mt-2 font-semibold text-foreground">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2">
          {COMMITMENTS.map(({ icon: Icon, title, body }) => (
            <div key={title} className="flex gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div>
                <h3 className="font-semibold text-foreground">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 pb-20">
        <div className="rounded-3xl bg-primary px-6 py-10 text-center text-primary-foreground sm:px-12">
          <HeartHandshake className="mx-auto h-8 w-8" />
          <h2 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">
            When you are ready, the words are ready too.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-primary-foreground/85">
            Start a memorial notice from a preset, personalise it in minutes, and send it to everyone who
            should hear it from the family first.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" variant="secondary">
              <Link href="/dashboard/events/create">
                Create a memorial notice
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
            >
              <Link href="/register">Create free account</Link>
            </Button>
          </div>
          <p className="mt-5 inline-flex items-center gap-2 text-sm text-primary-foreground/75">
            <HandHeart className="h-4 w-4" />
            Same account, wallet, and contacts as Sunrise. Only the tone changes.
          </p>
        </div>
      </section>
    </div>
  )
}
