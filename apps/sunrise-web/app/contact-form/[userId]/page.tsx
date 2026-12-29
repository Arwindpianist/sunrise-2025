"use client"

import { use, useEffect, useState } from "react"
import Link from "next/link"
import { useBrand } from "@repo/ui/brand-provider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { toast } from "@/components/ui/use-toast"
import { cn } from "@/lib/utils"
import { AvailabilityStep, OptInNotice, draftToPayload, initialOptIn } from "@/components/availability/availability-step"
import type { OptInResult } from "@/lib/availability"
import { Bot, CheckCircle2, ExternalLink, Heart, HelpCircle, Sunrise, Sunset } from "lucide-react"

interface UserProfile {
  id: string
  full_name?: string | null
}

interface Category {
  id: string
  name: string
  color?: string
}

function firstNameFrom(fullName: string | null | undefined): string | null {
  const trimmed = fullName?.trim()
  if (!trimmed) return null
  return trimmed.split(/\s+/)[0] ?? trimmed
}

export default function ContactFormPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = use(params)
  const brand = useBrand()
  const isSunset = brand === "sunset"
  const productName = isSunset ? "Sunset" : "Sunrise"
  const BrandGlyph = isSunset ? Sunset : Sunrise

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [submitted, setSubmitted] = useState(false)
  const [optIn, setOptIn] = useState(() => initialOptIn("email"))
  const [optInResult, setOptInResult] = useState<OptInResult | null>(null)
  const [showTelegramHelp, setShowTelegramHelp] = useState(false)
  const [showTelegramOptional, setShowTelegramOptional] = useState(false)
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [formData, setFormData] = useState({
    full_name: "",
    email: "",
    phone: "",
    telegram_chat_id: "",
    categories: [] as string[],
    notes: "",
  })

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const [profileRes, categoriesRes] = await Promise.all([
          fetch(`/api/users/${userId}`),
          fetch(`/api/contacts/categories?user_id=${userId}`),
        ])

        if (!cancelled) {
          if (profileRes.ok) {
            const profile = (await profileRes.json()) as UserProfile
            setUserProfile(profile)
          } else {
            setUserProfile({ id: userId, full_name: null })
          }

          if (categoriesRes.ok) {
            const data = (await categoriesRes.json()) as Category[]
            setCategories(Array.isArray(data) ? data : [])
          }
        }
      } catch (error) {
        console.error("Error loading contact form:", error)
        if (!cancelled) setUserProfile({ id: userId, full_name: null })
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [userId])

  const hostFullName = userProfile?.full_name?.trim() || null
  const hostFirstName = firstNameFrom(hostFullName) || "your friend"
  const hostDisplay = hostFullName || hostFirstName

  const pageShell = isSunset
    ? "relative min-h-screen overflow-hidden bg-background"
    : "relative min-h-screen overflow-hidden bg-gradient-to-b from-orange-50 via-white to-rose-50"
  const brandMark = isSunset
    ? "bg-gradient-to-r from-[oklch(0.72_0.14_303)] to-[oklch(0.72_0.18_345)] bg-clip-text text-transparent"
    : "bg-gradient-to-r from-primary to-[var(--color-brand-accent)] bg-clip-text text-transparent"
  const brandIcon = isSunset ? "text-primary" : "text-primary"
  const accentBox = isSunset
    ? "rounded-2xl border border-primary/25 bg-primary/10 px-4 py-4"
    : "rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 to-rose-50 px-4 py-4"
  const accentIcon = isSunset ? "text-primary" : "text-primary"
  const checkedCategory = isSunset
    ? "border-primary/40 bg-primary/10"
    : "border-orange-300 bg-orange-50"
  const uncheckedCategory = isSunset
    ? "border-border/70 bg-card/60 hover:bg-muted/40"
    : "border-orange-100 bg-white/80 hover:bg-orange-50/70"
  const ctaClass = isSunset
    ? "h-14 w-full bg-primary text-lg font-medium text-primary-foreground hover:bg-primary/90"
    : "h-14 w-full bg-primary text-primary-foreground text-lg font-medium hover:bg-[var(--color-primary-hover)]"
  const outlineBtn = isSunset
    ? "border-primary/35 text-primary hover:bg-primary/10"
    : "border-orange-300 text-primary hover:bg-orange-50"

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const availability = draftToPayload(optIn)
    if (availability.error) {
      toast({ title: "Check your availability", description: availability.error, variant: "destructive" })
      return
    }
    setIsSubmitting(true)

    try {
      const nameParts = formData.full_name.trim().split(/\s+/)
      const first_name = nameParts[0] || ""
      const last_name = nameParts.slice(1).join(" ") || ""

      const response = await fetch("/api/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          first_name,
          last_name,
          email: formData.email,
          phone: formData.phone,
          telegram_chat_id: formData.telegram_chat_id,
          category: "",
          categories: formData.categories,
          notes: formData.notes,
          user_id: userId,
          availability: availability.payload,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to submit form")
      }

      const saved = await response.json().catch(() => ({}))
      setOptInResult(saved.availability ?? null)
      setSubmitted(true)
      toast({
        title: "Thank you!",
        description: `${hostFirstName} can now keep you in the loop.`,
      })
    } catch (error: any) {
      toast({
        title: "Something went wrong",
        description: error.message || "Please try again in a moment.",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  if (isLoading) {
    return (
      <div className={cn(pageShell, "flex items-center justify-center px-4")}>
        <div className="text-center">
          <div
            className={cn(
              "mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-t-transparent",
              isSunset ? "border-primary" : "border-orange-500",
            )}
          />
          <p className="text-base text-muted-foreground">{`Preparing ${hostFirstName}'s invite…`}</p>
        </div>
      </div>
    )
  }

  if (submitted) {
    return (
      <div className={cn(pageShell, "px-4 py-12 sm:py-16")}>
        {!isSunset ? (
          <div className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute -left-24 top-16 h-64 w-64 rounded-full bg-orange-200/35 blur-3xl" />
            <div className="absolute right-0 top-1/3 h-72 w-72 rounded-full bg-rose-200/30 blur-3xl" />
          </div>
        ) : null}
        <div className="mx-auto max-w-xl text-center">
          <div className="mb-6 flex items-center justify-center gap-2">
            <BrandGlyph className={cn("h-5 w-5", brandIcon)} aria-hidden />
            <span className={cn("text-lg font-bold tracking-tight", brandMark)}>{productName}</span>
          </div>
          <div
            className={cn(
              "mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full",
              isSunset ? "bg-primary/15 text-primary" : "bg-orange-100 text-primary",
            )}
          >
            <CheckCircle2 className="h-8 w-8" aria-hidden />
          </div>
          <h1 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
            You&apos;re in. Thank you!
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            {`${hostDisplay} can now invite you to gatherings, reminders, and special moments. You can close this page.`}
          </p>
          <OptInNotice result={optInResult} />
          <p className="mt-8 text-sm text-muted-foreground">
            {`Want emergency alerts from ${hostFirstName} too? `}
            <Link
              href="/register"
              className={cn(
                "font-medium underline-offset-4 hover:underline",
                isSunset ? "text-primary" : "text-primary",
              )}
            >
              {`Create a free ${productName} account`}
            </Link>
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className={pageShell}>
      {!isSunset ? (
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -left-24 top-10 h-64 w-64 rounded-full bg-orange-200/40 blur-3xl" />
          <div className="absolute right-0 top-1/4 h-72 w-72 rounded-full bg-rose-200/35 blur-3xl" />
          <div className="absolute bottom-10 left-1/3 h-56 w-56 rounded-full bg-amber-100/40 blur-3xl" />
        </div>
      ) : null}

      <div className="mx-auto max-w-xl px-4 py-8 sm:px-6 sm:py-12">
        <header className="mb-8 sm:mb-10">
          <Link href="/" className="mb-6 inline-flex items-center gap-2">
            <BrandGlyph className={cn("h-5 w-5", brandIcon)} aria-hidden />
            <span className={cn("text-lg font-bold tracking-tight", brandMark)}>{productName}</span>
          </Link>

          <p
            className={cn(
              "mb-3 text-sm font-semibold uppercase tracking-[0.14em]",
              isSunset ? "text-primary" : "text-primary",
            )}
          >
            Personal invite
          </p>
          <h1 className="text-3xl font-black leading-tight tracking-tight text-foreground sm:text-4xl">
            {`${hostDisplay} would love to stay in touch with you`}
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            {`Share a few details below so ${hostFirstName} can send invitations and updates for celebrations, gatherings, and life's important moments.`}
          </p>
          <div className={cn("mt-6 flex items-start gap-3 text-base leading-relaxed text-foreground/90", accentBox)}>
            <Heart className={cn("mt-0.5 h-5 w-5 shrink-0", accentIcon)} aria-hidden />
            <p>
              {`This page is only for people invited by `}
              <strong>{hostDisplay}</strong>
              {`. Your details stay private and are used only so ${hostFirstName} can reach you about events.`}
            </p>
          </div>
        </header>

        <form onSubmit={handleSubmit} className="space-y-7 sm:space-y-8">
          <div className="space-y-2">
            <label htmlFor="full_name" className="block text-base font-medium text-foreground">
              Your full name <span className="text-destructive">*</span>
            </label>
            <Input
              id="full_name"
              name="full_name"
              value={formData.full_name}
              onChange={handleChange}
              placeholder="e.g. Maria Lim"
              autoComplete="name"
              className={cn("h-12 text-base", !isSunset && "border-orange-100 bg-white/90")}
              required
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="email" className="block text-base font-medium text-foreground">
              Your email <span className="text-destructive">*</span>
            </label>
            <Input
              id="email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="name@email.com"
              autoComplete="email"
              inputMode="email"
              className={cn("h-12 text-base", !isSunset && "border-orange-100 bg-white/90")}
              required
            />
            <p className="text-sm leading-relaxed text-muted-foreground">
              {`${hostFirstName} will use this to send invitations and updates.`}
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="phone" className="block text-base font-medium text-foreground">
              Phone number <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <Input
              id="phone"
              name="phone"
              type="tel"
              value={formData.phone}
              onChange={handleChange}
              placeholder="+60 12-345 6789"
              autoComplete="tel"
              inputMode="tel"
              className={cn("h-12 text-base", !isSunset && "border-orange-100 bg-white/90")}
            />
            <p className="text-sm leading-relaxed text-muted-foreground">
              Helpful for reminders or last-minute changes.
            </p>
          </div>

          {categories.length > 0 ? (
            <fieldset className="space-y-3">
              <legend className="text-base font-medium text-foreground">
                {`How do you know ${hostFirstName}?`}
              </legend>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {`Tap all that apply. This helps ${hostFirstName} keep everyone organized.`}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {categories.map((category) => {
                  const checked = formData.categories.includes(category.id)
                  return (
                    <label
                      key={category.id}
                      className={cn(
                        "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-base transition-colors",
                        checked ? checkedCategory : uncheckedCategory,
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setFormData((prev) => ({
                              ...prev,
                              categories: [...prev.categories, category.id],
                            }))
                          } else {
                            setFormData((prev) => ({
                              ...prev,
                              categories: prev.categories.filter((id) => id !== category.id),
                            }))
                          }
                        }}
                        className={cn(
                          "h-5 w-5 rounded border-input focus:ring-2",
                          isSunset ? "text-primary focus:ring-primary" : "text-primary focus:ring-orange-400",
                        )}
                      />
                      <span className="flex items-center gap-2">
                        {category.color ? (
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: category.color }}
                            aria-hidden
                          />
                        ) : null}
                        {category.name}
                      </span>
                    </label>
                  )
                })}
              </div>
            </fieldset>
          ) : null}

          <div className="space-y-2">
            <label htmlFor="notes" className="block text-base font-medium text-foreground">
              Anything else to share? <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <Textarea
              id="notes"
              name="notes"
              value={formData.notes}
              onChange={handleChange}
              rows={3}
              placeholder={`Dietary needs, accessibility, or a short note for ${hostFirstName}…`}
              className={cn("resize-none text-base", !isSunset && "border-orange-100 bg-white/90")}
            />
          </div>

          <div
            className={cn(
              "rounded-2xl border px-4 py-4",
              isSunset ? "border-border/60 bg-card/50" : "border-orange-100 bg-white/70",
            )}
          >
            <button
              type="button"
              onClick={() => setShowTelegramOptional((v) => !v)}
              className="flex w-full items-center justify-between gap-3 text-left text-base font-medium text-foreground"
            >
              <span className="flex items-center gap-2">
                <Bot className={cn("h-5 w-5", isSunset ? "text-muted-foreground" : "text-primary")} aria-hidden />
                Telegram (optional)
              </span>
              <span className={cn("text-sm font-normal", isSunset ? "text-muted-foreground" : "text-primary")}>
                {showTelegramOptional ? "Hide" : "Add"}
              </span>
            </button>
            {showTelegramOptional ? (
              <div className="mt-4 space-y-3">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {`Only if you use Telegram and want ${hostFirstName} to message you there for events.`}
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="telegram_chat_id"
                    name="telegram_chat_id"
                    value={formData.telegram_chat_id}
                    onChange={handleChange}
                    placeholder="Your Telegram Chat ID"
                    className={cn("h-12 text-base", !isSunset && "border-orange-100 bg-white")}
                    inputMode="numeric"
                  />
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className={cn("h-12 shrink-0", outlineBtn)}
                      onClick={() => {
                        window.open("https://t.me/userinfobot", "_blank")
                        setShowTelegramHelp(true)
                      }}
                    >
                      Get ID
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-12 shrink-0 px-3"
                      onClick={() => setShowTelegramHelp(true)}
                      aria-label="Help with Telegram Chat ID"
                    >
                      <HelpCircle className="h-5 w-5" />
                    </Button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          <AvailabilityStep value={optIn} onChange={setOptIn} />

          <p className="text-sm leading-relaxed text-muted-foreground">
            {`By submitting, you agree that ${hostDisplay} may contact you about event invitations and updates. Your information stays private.`}
          </p>

          <Button type="submit" className={ctaClass} disabled={isSubmitting}>
            {isSubmitting ? "Sending…" : `Share my details with ${hostFirstName}`}
          </Button>

          <div
            className={cn(
              "border-t pt-6 text-center",
              isSunset ? "border-border/50" : "border-orange-100",
            )}
          >
            <p className="text-sm leading-relaxed text-muted-foreground">
              {`${hostFirstName} can also add emergency contacts for SOS alerts. That needs a free ${productName} account.`}
            </p>
            <div className="mt-3 flex flex-col items-center justify-center gap-2 sm:flex-row">
              <Button asChild variant="outline" size="sm" className={cn("h-10", outlineBtn)}>
                <Link href="/register">
                  Create free account
                  <ExternalLink className="ml-1.5 h-3.5 w-3.5" aria-hidden />
                </Link>
              </Button>
              <Button asChild variant="ghost" size="sm" className="h-10">
                <Link href="/features">Learn more</Link>
              </Button>
            </div>
          </div>
        </form>
      </div>

      <Dialog open={showTelegramHelp} onOpenChange={setShowTelegramHelp}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <Bot className={cn("h-5 w-5", brandIcon)} aria-hidden />
              Find your Telegram Chat ID
            </DialogTitle>
            <DialogDescription className="text-base leading-relaxed">
              {`A short, three-step way to get the number ${hostFirstName} needs.`}
            </DialogDescription>
          </DialogHeader>

          <ol className="list-decimal space-y-4 pl-5 text-base leading-relaxed text-foreground/90">
            <li>
              Open a chat with{" "}
              <button
                type="button"
                className={cn(
                  "font-medium underline-offset-4 hover:underline",
                  isSunset ? "text-primary" : "text-primary",
                )}
                onClick={() => window.open("https://t.me/userinfobot", "_blank")}
              >
                @userinfobot
              </button>
              .
            </li>
            <li>Send any message, such as &quot;hello&quot; or /start.</li>
            <li>Copy the Chat ID number the bot replies with, then paste it into this form.</li>
          </ol>

          <div
            className={cn(
              "rounded-xl px-4 py-3 text-sm leading-relaxed",
              isSunset ? "bg-muted/50 text-muted-foreground" : "bg-orange-50 text-orange-800",
            )}
          >
            Your Chat ID looks like a number (for example, 123456789). You can skip Telegram if you prefer email or
            phone.
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
