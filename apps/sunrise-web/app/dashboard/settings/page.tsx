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
import { Settings, User, Bell, Shield, Palette } from "lucide-react"
import NotificationPermission from "@/components/notification-permission"
import { CheckInReminderToggle } from "@/components/check-in/check-in-reminder-toggle"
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

      toast({
        title: "Profile Updated",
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

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      <PageHeader
        title="Settings"
        description={isSunset ? "Update your profile and notification preferences." : "Manage your profile, notifications, and account preferences."}
      />

      <div className="grid gap-6 md:grid-cols-2">
        {/* Profile Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Profile Settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field id="fullName" label="Full name" required error={nameError}>
              <Input
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
              />
            </Field>
            <Field id="email" label="Email" helper="Email cannot be changed. Contact support if needed.">
              <Input
                type="email"
                autoComplete="email"
                value={email}
                disabled
                className="bg-muted"
              />
            </Field>
            <Button
              onClick={handleSaveProfile}
              disabled={isSaving}
              loading={isSaving}
              className="w-full"
            >
              Save Profile
            </Button>
          </CardContent>
        </Card>

        {/* Notification Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Notifications
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <CheckInReminderToggle />
            <div className="border-t border-border pt-6">
              <NotificationPermission />
            </div>
          </CardContent>
        </Card>

        {/* Privacy Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Privacy & Security
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-sm text-muted-foreground">
              <p>• Your data is encrypted and secure</p>
              <p>• We never share your personal information</p>
              <p>• You can delete your account at any time</p>
            </div>
            <Button variant="outline" className="w-full" asChild>
              <Link href="/dashboard/data-management">Download My Data</Link>
            </Button>
            <Button variant="destructive" className="w-full" asChild>
              <Link href="/dashboard/data-management">Delete Account</Link>
            </Button>
          </CardContent>
        </Card>

        {/* Appearance Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette className="h-5 w-5" />
              Appearance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-sm text-muted-foreground">
              <p>
                {isSunset
                  ? "Sunset uses a calm dark theme designed for memorial work. Further theme customisation options will be available soon."
                  : "Theme settings and customization options will be available soon."}
              </p>
            </div>
            <Button variant="outline" className="w-full" disabled>
              Customize Theme
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
