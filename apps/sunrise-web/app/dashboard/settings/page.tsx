"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field } from "@/components/ui/field"
import { ErrorState } from "@/components/ui/error-state"
import { toast } from "@/components/ui/use-toast"
import { useSupabase } from "@/components/providers/supabase-provider"
import { useUserProfile } from "@/components/providers/user-profile-provider"
import NotificationPermission from "@/components/notification-permission"
import { CheckInReminderToggle } from "@/components/check-in/check-in-reminder-toggle"
import { MarketingEmailsToggle } from "@/components/settings/marketing-emails-toggle"
import { useBrand } from "@repo/ui/brand-provider"
import { PageHeader } from "@/components/ui/page-header"
import { FormSkeleton } from "@/components/ui/page-skeleton"

export default function SettingsPage() {
  const isSunset = useBrand() === "sunset"
  const { user } = useSupabase()
  const { profile, refreshProfile } = useUserProfile()
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [nameError, setNameError] = useState("")

  useEffect(() => {
    if (!user) return
    setEmail(user.email || "")
    if (profile?.full_name) {
      setFullName(profile.full_name)
      setIsLoading(false)
      return
    }
    let cancelled = false
    ;(async () => {
      try {
        setLoadError(null)
        const res = await fetch("/api/user/profile", { credentials: "include" })
        if (!res.ok) {
          throw new Error("Could not load your profile")
        }
        const data = (await res.json()) as { full_name: string | null }
        if (!cancelled) setFullName(data.full_name || "")
      } catch (error) {
        console.error("Error loading user profile:", error)
        if (!cancelled) setLoadError(error instanceof Error ? error.message : "Could not load your profile")
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [user, profile?.full_name])

  const handleSaveProfile = async () => {
    if (!fullName.trim()) {
      setNameError("Enter the name you want shown in the workspace.")
      document.getElementById("fullName")?.focus()
      return
    }
    setNameError("")
    try {
      setIsSaving(true)
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: fullName }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        throw new Error(data.error || "Failed to update profile.")
      }

      setSaved(true)
      toast({
        title: "Profile saved",
        description: "Your profile has been updated successfully.",
      })
      void refreshProfile()
    } catch (error: any) {
      console.error("Error updating profile:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to update profile.",
        variant: "destructive"
      })
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return <FormSkeleton />
  }

  if (loadError) {
    return (
      <div className="container mx-auto px-4 py-8">
        <ErrorState
          title="Could not load settings"
          description={loadError}
          onRetry={() => {
            setIsLoading(true)
            setLoadError(null)
            void fetch("/api/user/profile", { credentials: "include" })
              .then(async (res) => {
                if (!res.ok) throw new Error("Could not load your profile")
                const data = (await res.json()) as { full_name: string | null }
                setFullName(data.full_name || "")
              })
              .catch((error: unknown) => {
                setLoadError(error instanceof Error ? error.message : "Could not load your profile")
              })
              .finally(() => setIsLoading(false))
          }}
        />
      </div>
    )
  }

  const initials = (fullName || email || "U")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "U"

  return (
    <div className="container mx-auto space-y-3 px-4 py-5 sm:py-8">
      <PageHeader
        title="Settings"
        description={isSunset ? "Update your profile and notification preferences." : "Manage your profile, notifications, and account preferences."}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-[650]">Profile</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-primary" aria-hidden>
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{fullName.trim() || "Your name"}</p>
              <p className="truncate text-sm text-muted-foreground">{email}</p>
            </div>
          </div>
          <Field id="fullName" label="Full name" required error={nameError}>
            <Input
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value)
                setSaved(false)
              }}
              placeholder="Enter your full name"
            />
          </Field>
          <Field id="email" label="Email" helper="Email cannot be changed. Contact support if needed.">
            <Input type="email" autoComplete="email" value={email} disabled className="bg-muted" />
          </Field>
          <Button onClick={handleSaveProfile} disabled={isSaving} loading={isSaving} className="h-12 w-full text-[15px] font-[650]">
            {saved ? "Profile saved" : "Save profile"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-[650]">Privacy & security</CardTitle>
        </CardHeader>
        <CardContent className="space-y-0 divide-y divide-border">
          <div className="py-3">
            <CheckInReminderToggle />
          </div>
          <div className="py-3">
            <NotificationPermission />
          </div>
          <MarketingEmailsToggle />
          <div className="flex items-center justify-between gap-3 py-3">
            <div>
              <p className="text-sm font-medium text-foreground">Personal data</p>
              <p className="text-sm text-muted-foreground">Download a copy of the data on this account.</p>
            </div>
            <Button variant="outline" size="sm" className="h-[34px] shrink-0 text-[12.5px]" asChild>
              <Link href="/dashboard/data-management">Export</Link>
            </Button>
          </div>
          <div className="flex items-center justify-between gap-3 py-3">
            <div>
              <p className="text-sm font-medium text-foreground">Delete account</p>
              <p className="text-sm text-muted-foreground">Remove this account and its personal data.</p>
            </div>
            <Button variant="ghost" size="sm" className="h-[34px] shrink-0 text-[12.5px] text-destructive" asChild>
              <Link href="/dashboard/data-management">Delete</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
