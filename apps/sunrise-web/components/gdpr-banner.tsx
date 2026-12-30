"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { useBrand } from "@repo/ui/brand-provider"
import { cn } from "@/lib/utils"
import { X } from "lucide-react"
import Link from "next/link"

const BANNER_HEIGHT_VAR = "--cookie-banner-offset"

export default function GDPRBanner() {
  const brand = useBrand()
  const isSunset = brand === "sunset"
  const [showBanner, setShowBanner] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [cookiePreferences, setCookiePreferences] = useState({
    essential: true,
    performance: false,
    functional: false,
    marketing: false,
  })

  const persistConsent = (preferences: typeof cookiePreferences) => {
    const payload = JSON.stringify(preferences)
    try {
      localStorage.setItem("cookie-consent", payload)
    } catch {
      // private mode / quota
    }
    const maxAge = 60 * 60 * 24 * 365
    document.cookie = `cookie-consent=${encodeURIComponent(payload)}; path=/; max-age=${maxAge}; SameSite=Lax`
    window.dispatchEvent(new CustomEvent("cookie-consent-updated"))
  }

  const readConsent = (): typeof cookiePreferences | null => {
    try {
      const fromStorage = localStorage.getItem("cookie-consent")
      if (fromStorage) return JSON.parse(fromStorage) as typeof cookiePreferences
    } catch {
      // ignore
    }
    try {
      const match = document.cookie.match(/(?:^|; )cookie-consent=([^;]*)/)
      if (match?.[1]) {
        return JSON.parse(decodeURIComponent(match[1])) as typeof cookiePreferences
      }
    } catch {
      // ignore
    }
    return null
  }

  useEffect(() => {
    const consent = readConsent()
    if (consent) {
      setCookiePreferences({ ...consent, essential: true })
      setShowBanner(false)
    } else {
      setShowBanner(true)
    }
  }, [])

  useEffect(() => {
    const root = document.documentElement
    if (!showBanner) {
      root.style.removeProperty(BANNER_HEIGHT_VAR)
      document.body.classList.remove("cookie-banner-open")
      return
    }
    const banner = document.getElementById("cookie-banner")
    const apply = () => {
      const height = banner ? Math.ceil(banner.getBoundingClientRect().height) : 88
      root.style.setProperty(BANNER_HEIGHT_VAR, `${height}px`)
      document.body.classList.add("cookie-banner-open")
    }
    apply()
    const observer = banner && typeof ResizeObserver !== "undefined" ? new ResizeObserver(apply) : null
    if (banner) observer?.observe(banner)
    window.addEventListener("resize", apply)
    return () => {
      observer?.disconnect()
      window.removeEventListener("resize", apply)
      root.style.removeProperty(BANNER_HEIGHT_VAR)
      document.body.classList.remove("cookie-banner-open")
    }
  }, [showBanner])

  const acceptAll = () => {
    const preferences = {
      essential: true,
      performance: true,
      functional: true,
      marketing: true,
    }
    setCookiePreferences(preferences)
    persistConsent(preferences)
    setShowBanner(false)
  }

  const acceptSelected = () => {
    persistConsent(cookiePreferences)
    setShowBanner(false)
  }

  const rejectAll = () => {
    const preferences = {
      essential: true,
      performance: false,
      functional: false,
      marketing: false,
    }
    setCookiePreferences(preferences)
    persistConsent(preferences)
    setShowBanner(false)
  }

  const updatePreference = (type: keyof typeof cookiePreferences) => {
    if (type === "essential") return
    setCookiePreferences((prev) => ({
      ...prev,
      [type]: !prev[type],
    }))
  }

  const toggleClassName =
    "peer h-6 w-11 rounded-full bg-muted peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-ring/40 peer-checked:bg-primary after:absolute after:start-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:border after:border-border after:bg-background after:transition-all after:content-[''] peer-checked:after:translate-x-full peer-checked:after:border-background"

  if (!showBanner) {
    return null
  }

  return (
    <>
      <div
        id="cookie-banner"
        className={cn(
          "cookie-banner fixed bottom-0 left-0 right-0 z-40 max-h-24 overflow-hidden border-t border-border px-3 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] shadow-[var(--shadow-card)] sm:max-h-none sm:overflow-visible sm:py-2",
          "bg-card",
        )}
      >
        <div className="container mx-auto max-w-6xl">
          <div className="flex items-center gap-2 sm:justify-between sm:gap-4">
            <p className="min-w-0 flex-1 whitespace-nowrap text-[10px] leading-tight text-muted-foreground sm:whitespace-normal sm:text-sm">
              We use cookies.{" "}
              <Link href="/cookie-policy" className="font-medium text-primary underline underline-offset-2">
                Cookie policy
              </Link>
              {" · "}
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="cookie-banner-customize inline font-medium text-primary underline-offset-2 hover:underline"
              >
                Customize
              </button>
            </p>
            <div className="flex shrink-0 gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={rejectAll}
                className="h-8 min-h-8 px-2 text-xs sm:h-10 sm:min-h-10 sm:px-3 sm:text-sm"
              >
                Reject
              </Button>
              <Button
                size="sm"
                onClick={acceptAll}
                variant="brand"
                className="h-8 min-h-8 px-2 text-xs sm:h-10 sm:min-h-10 sm:px-3 sm:text-sm"
              >
                Accept
              </Button>
            </div>
          </div>
        </div>
      </div>

      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div
            className={cn(
              "max-h-[80vh] w-full max-w-md overflow-y-auto rounded-lg border border-border shadow-xl",
              isSunset ? "sunset-panel bg-popover text-popover-foreground" : "bg-popover text-popover-foreground",
            )}
          >
            <div className="p-6">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-foreground">Cookie Preferences</h3>
                <Button variant="ghost" size="sm" onClick={() => setShowSettings(false)} aria-label="Close cookie preferences">
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="space-y-4">
                <div className="border-b border-border pb-4">
                  <div className="mb-2 flex items-center justify-between">
                    <div>
                      <h4 className="font-medium text-foreground">Essential Cookies</h4>
                      <p className="text-sm text-muted-foreground">Required for the website to function</p>
                    </div>
                    <div className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
                      Always Active
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  {(
                    [
                      ["performance", "Performance Cookies", "Help us improve website performance"],
                      ["functional", "Functional Cookies", "Enable enhanced functionality"],
                      ["marketing", "Marketing Cookies", "Used for advertising and analytics"],
                    ] as const
                  ).map(([key, title, description]) => (
                    <div key={key} className="flex items-center justify-between gap-4">
                      <div>
                        <h4 className="font-medium text-foreground">{title}</h4>
                        <p className="text-sm text-muted-foreground">{description}</p>
                      </div>
                      <label className="relative inline-flex shrink-0 cursor-pointer items-center">
                        <input
                          type="checkbox"
                          checked={cookiePreferences[key]}
                          onChange={() => updatePreference(key)}
                          className="peer sr-only"
                        />
                        <div className={toggleClassName} />
                      </label>
                    </div>
                  ))}
                </div>

                <div className="border-t border-border pt-4">
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setShowSettings(false)} className="flex-1">
                      Cancel
                    </Button>
                    <Button
                      onClick={acceptSelected}
                      variant="brand"
                      className="flex-1"
                    >
                      Save Preferences
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
