"use client"

import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useBrand } from "@repo/ui/brand-provider"
import { Button } from "@/components/ui/button"
import { useSupabase } from "@/components/providers/supabase-provider"
import { useUserProfile } from "@/components/providers/user-profile-provider"
import { LogOut, User, X, AlertTriangle } from "lucide-react"
import { toast } from "@/components/ui/use-toast"
import { featureFlags } from "@/lib/feature-flags"
import { cn } from "@/lib/utils"

interface MobileMenuProps {
  isOpen: boolean
  onClose: () => void
}

export default function MobileMenu({ isOpen, onClose }: MobileMenuProps) {
  const brand = useBrand()
  const pathname = usePathname()
  const { user, supabase } = useSupabase()
  const { profile } = useUserProfile()
  const [mounted, setMounted] = useState(false)
  const [isVisible, setIsVisible] = useState(false)
  const [shouldRender, setShouldRender] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut()
      toast({
        title: "Signed out successfully",
        description: "You have been signed out of your account.",
      })
      onClose()
    } catch (_error) {
      toast({
        title: "Error signing out",
        description: "There was a problem signing out. Please try again.",
        variant: "destructive",
      })
    }
  }

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true)
      setTimeout(() => setIsVisible(true), 10)
      document.body.style.overflow = "hidden"
    } else {
      setIsVisible(false)
      setTimeout(() => setShouldRender(false), 220)
      document.body.style.overflow = "unset"
    }

    return () => {
      document.body.style.overflow = "unset"
    }
  }, [isOpen])

  if (!mounted || !shouldRender) return null

  const links = [
    { href: "/", label: "Home" },
    { href: "/features", label: "Features" },
    { href: "/playground", label: "Playground" },
    { href: "/help", label: "Help" },
    { href: "/pricing", label: "Pricing" },
  ]

  const linkActive = (href: string) => {
    if (href === "/help") return pathname === "/help" || pathname.startsWith("/help/")
    return pathname === href
  }

  const menu = (
    <div className="fixed inset-0 z-[9999] md:hidden">
      <div
        className="absolute inset-0 bg-black/40 transition-opacity duration-200"
        style={{ opacity: isVisible ? 1 : 0 }}
        onClick={onClose}
        aria-hidden
      />
      <div
        className="fixed top-0 right-0 flex h-full w-[300px] flex-col border-l border-border bg-card shadow-[var(--shadow-card)] transition-transform duration-200 ease-out sm:w-[360px]"
        style={{ transform: isVisible ? "translateX(0)" : "translateX(100%)" }}
      >
        <div className="flex h-14 items-center justify-between border-b border-border px-4">
          <span className="text-sm font-[750] text-primary">{brand === "sunset" ? "Sunset" : "Sunrise"}</span>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close menu">
            <X className="h-5 w-5" />
          </Button>
        </div>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
          {links.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              onClick={onClose}
              className={cn(
                "rounded-lg border px-4 py-3 text-sm font-medium",
                linkActive(href)
                  ? "border-primary bg-brand-soft text-primary"
                  : "border-transparent text-foreground hover:bg-brand-soft",
              )}
            >
              {label}
            </Link>
          ))}
          {user ? (
            <div className="mt-auto border-t border-border pt-4">
              <p className="mb-3 px-1 text-sm text-muted-foreground">
                {profile?.full_name || user.email?.split("@")[0]}
              </p>
              <Link href="/dashboard" onClick={onClose} className="mb-2 flex items-center rounded-lg px-4 py-3 text-sm font-medium hover:bg-brand-soft">
                <User className="mr-2 h-4 w-4" />
                Dashboard
              </Link>
              {featureFlags.enableSos ? (
                <Link href="/dashboard/sos" onClick={onClose} className="mb-2 flex items-center rounded-lg px-4 py-3 text-sm font-medium text-destructive hover:bg-brand-soft">
                  <AlertTriangle className="mr-2 h-4 w-4" />
                  Emergency SOS
                </Link>
              ) : null}
              <button type="button" onClick={handleSignOut} className="flex w-full items-center rounded-lg px-4 py-3 text-left text-sm font-medium text-destructive hover:bg-brand-soft">
                <LogOut className="mr-2 h-4 w-4" />
                Sign out
              </button>
            </div>
          ) : (
            <div className="mt-auto flex flex-col gap-2 border-t border-border pt-4">
              <Button asChild variant="outline" className="h-11">
                <Link href="/login" onClick={onClose}>Sign in</Link>
              </Button>
              <Button asChild className="h-11">
                <Link href="/register" onClick={onClose}>Get started</Link>
              </Button>
            </div>
          )}
        </nav>
      </div>
    </div>
  )

  return createPortal(menu, document.body)
}
