"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "@/components/ui/use-toast"
import { useSupabase } from "@/components/providers/supabase-provider"
import { useUserProfile } from "@/components/providers/user-profile-provider"
import { Settings, User, Bell, Shield, Palette } from "lucide-react"
import NotificationPermission from "@/components/notification-permission"
import { CheckInReminderToggle } from "@/components/check-in/check-in-reminder-toggle"
import { useBrand } from "@repo/ui/brand-provider"
import { PageHeader } from "@/components/ui/page-header"
import { PageSkeleton } from "@/components/ui/page-skeleton"

export default function SettingsPage() {
  const isSunset = useBrand() === "sunset"
  const { user } = useSupabase()
  const { profile, refreshProfile } = useUserProfile()
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)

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
        const res = await fetch("/api/user/profile", { credentials: "include" })
        if (res.ok) {
          const data = (await res.json()) as { full_name: string | null }
          if (!cancelled) setFullName(data.full_name || "")
        }
      } catch (error) {
        console.error("Error loading user profile:", error)
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [user, profile?.full_name])

  const handleSaveProfile = async () => {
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
    return <PageSkeleton cards={2} />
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
            <div>
              <Label htmlFor="fullName">Full name</Label>
              <Input
                id="fullName"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
              />
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                disabled
                className="bg-muted"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Email cannot be changed. Contact support if needed.
              </p>
            </div>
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
            <Button variant="outline" className="w-full">
              Download My Data
            </Button>
            <Button variant="destructive" className="w-full">
              Delete Account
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
