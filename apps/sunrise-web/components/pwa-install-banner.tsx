"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Download,
  X,
  Smartphone,
  Shield,
  AlertTriangle,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useBrand } from "@repo/ui/brand-provider"

interface PWAInstallBannerProps {
  className?: string
}

const DISMISS_KEY = "pwa-banner-dismissed"

export default function PWAInstallBanner({ className }: PWAInstallBannerProps) {
  const brand = useBrand()
  const appName = brand === "sunset" ? "Sunset" : "Sunrise"
  const [showBanner, setShowBanner] = useState(false)
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null)
  const [isInstalled, setIsInstalled] = useState(false)
  const [isBrave, setIsBrave] = useState(false)

  useEffect(() => {
    const brave = navigator.userAgent.includes("Brave") || (navigator as any).brave
    setIsBrave(Boolean(brave))

    const isStandalone = window.matchMedia("(display-mode: standalone)").matches
    const isInApp = (window.navigator as any).standalone === true
    const installed = isStandalone || isInApp
    setIsInstalled(installed)
    if (installed) return

    if (localStorage.getItem(DISMISS_KEY) === "true") {
      return
    }

    const hasCookieConsent = () => {
      try {
        if (localStorage.getItem("cookie-consent")) return true
      } catch {
        // ignore
      }
      return /(?:^|; )cookie-consent=/.test(document.cookie)
    }

    let pendingPrompt: any = null
    let showTimer: number | undefined

    const tryShow = () => {
      if (localStorage.getItem(DISMISS_KEY) === "true") return
      if (!hasCookieConsent()) return
      if (!pendingPrompt) return
      setShowBanner(true)
    }

    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault()
      pendingPrompt = e
      setDeferredPrompt(e)
      if (localStorage.getItem(DISMISS_KEY) === "true") return
      window.clearTimeout(showTimer)
      showTimer = window.setTimeout(tryShow, 3000)
    }

    const handleAppInstalled = () => {
      setIsInstalled(true)
      setShowBanner(false)
      setDeferredPrompt(null)
      pendingPrompt = null
    }

    const handleConsent = () => {
      window.clearTimeout(showTimer)
      showTimer = window.setTimeout(tryShow, 500)
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
    window.addEventListener("appinstalled", handleAppInstalled)
    window.addEventListener("cookie-consent-updated", handleConsent)

    return () => {
      window.clearTimeout(showTimer)
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt)
      window.removeEventListener("appinstalled", handleAppInstalled)
      window.removeEventListener("cookie-consent-updated", handleConsent)
    }
  }, [])

  const handleInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt()
      await deferredPrompt.userChoice
      setDeferredPrompt(null)
      setShowBanner(false)
      return
    }
    window.dispatchEvent(new CustomEvent("show-pwa-guide"))
  }

  const handleDismiss = () => {
    setShowBanner(false)
    localStorage.setItem(DISMISS_KEY, "true")
  }

  const handleShowGuide = () => {
    window.dispatchEvent(new CustomEvent("show-pwa-guide"))
  }

  if (!showBanner || isInstalled) {
    return null
  }

  return (
    <Card
      className={cn(
        "fixed bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] left-4 right-4 z-30 mx-auto max-w-lg border-2 border-border bg-card/95 shadow-lg backdrop-blur-sm sm:bottom-[max(1rem,env(safe-area-inset-bottom))] sm:left-auto",
        isBrave ? "border-amber-500/35" : "border-primary/35",
        className,
      )}
      role="dialog"
      aria-label={`Install ${appName} app`}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-1 items-start gap-3">
            <div
              className={cn(
                "rounded-full p-2",
                isBrave ? "bg-amber-500/15" : "bg-primary/15",
              )}
            >
              {isBrave ? (
                <Shield className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              ) : (
                <Download className="h-5 w-5 text-primary" />
              )}
            </div>

            <div className="flex-1">
              <div className="mb-1 flex items-center gap-2">
                <h3 className="text-sm font-semibold text-foreground">
                  {isBrave ? "Install for Brave Browser" : `Install ${appName} app`}
                </h3>
                {isBrave && (
                  <Badge variant="secondary" className="text-xs">
                    Brave Optimized
                  </Badge>
                )}
              </div>

              <p className="mb-3 text-xs text-muted-foreground">
                {isBrave ? (
                  <>
                    Install as PWA for better push notifications in Brave.
                    <br />
                    <span className="font-medium text-amber-700 dark:text-amber-300">
                      Essential for reliable alerts on this browser
                    </span>
                  </>
                ) : (
                  `Install ${appName} for a better mobile experience and offline access.`
                )}
              </p>

              <div className="flex items-center gap-2">
                <Button
                  onClick={handleInstall}
                  size="sm"
                  className={cn(
                    "text-xs",
                    isBrave
                      ? "bg-amber-600 text-white hover:bg-amber-700 dark:bg-amber-600"
                      : "",
                  )}
                >
                  <Download className="mr-1 h-3 w-3" />
                  Install Now
                </Button>

                <Button
                  onClick={handleShowGuide}
                  variant="outline"
                  size="sm"
                  className="text-xs"
                >
                  <Smartphone className="mr-1 h-3 w-3" />
                  Manual Guide
                </Button>
              </div>
            </div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleDismiss}
            className="p-1 text-muted-foreground hover:text-foreground"
            aria-label="Dismiss install prompt"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {isBrave && (
          <div className="mt-3 rounded-md border border-amber-500/35 bg-amber-500/10 p-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="text-xs text-muted-foreground">
                <p className="mb-1 font-medium text-foreground">Brave Browser Tips:</p>
                <ul className="space-y-1 text-xs">
                  <li>• Set Brave Shields to Standard or Allow all</li>
                  <li>• Install as PWA for push notifications</li>
                  <li>• Check notification permissions in Brave settings</li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
