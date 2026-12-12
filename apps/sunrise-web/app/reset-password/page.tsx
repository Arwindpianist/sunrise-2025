"use client"

import { useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PasswordInput } from "@/components/ui/password-input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Sunrise, Sunset, Lock, CheckCircle } from "lucide-react"
import { toast } from "@/components/ui/use-toast"
import { useBrand } from "@repo/ui/brand-provider"

export default function ResetPasswordPage() {
  const brand = useBrand()
  const isSunset = brand === "sunset"
  const router = useRouter()
  const searchParams = useSearchParams()
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [passwordError, setPasswordError] = useState("")
  const [confirmError, setConfirmError] = useState("")
  const [formError, setFormError] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [passwordReset, setPasswordReset] = useState(false)
  const token = searchParams.get("token")

  useEffect(() => {
    if (!token) {
      toast({
        title: "Invalid Reset Link",
        description: "This reset link is invalid or has expired. Please request a new one.",
        variant: "destructive",
      })
      router.push('/forgot-password')
      return
    }

    // Show success message if redirected from email verification
    const success = searchParams.get('success')
    if (success === 'email_verified') {
      toast({
        title: "Email Verified!",
        description: "Your email has been verified. You can now set a new password.",
      })
    }
  }, [token, router, searchParams])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError("")
    setPasswordError("")
    setConfirmError("")

    if (password.length < 6) {
      setPasswordError("Password must be at least 6 characters long.")
      return
    }

    if (password !== confirmPassword) {
      setConfirmError("Passwords do not match.")
      return
    }

    setIsLoading(true)

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      })
      const payload = await response.json()

      if (!response.ok) {
        const message = payload?.error || "Failed to update password"
        setFormError(message)
        toast({
          title: "Error",
          description: message,
          variant: "destructive",
        })
        return
      }

      setPasswordReset(true)
      toast({
        title: "Password Updated!",
        description: "Your password has been successfully updated.",
      })

      // Redirect to dashboard after a short delay
      setTimeout(() => {
        router.push('/login')
      }, 2000)
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  if (passwordReset) {
    return (
      <div className={isSunset ? "sunset-marketing min-h-screen bg-background flex items-center justify-center p-4" : "min-h-screen bg-gradient-to-br from-orange-50 via-rose-50 to-amber-50 flex items-center justify-center p-4"}>
        <Card className="w-full max-w-md mx-auto">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 bg-green-100 rounded-full p-3">
              <CheckCircle className="h-8 w-8 text-green-600" />
            </div>
            <CardTitle className="text-2xl font-bold">Password Updated!</CardTitle>
            <p className={isSunset ? "text-muted-foreground" : "text-gray-600"}>
              Your password has been successfully reset.
            </p>
          </CardHeader>
          <CardContent className="text-center">
            <p className={isSunset ? "text-sm text-muted-foreground mb-4" : "text-sm text-gray-500 mb-4"}>
              Redirecting you to the dashboard...
            </p>
            <Link href="/dashboard">
              <Button className={isSunset ? "w-full bg-primary text-primary-foreground hover:bg-primary/90" : "w-full bg-primary text-primary-foreground hover:bg-[var(--color-primary-hover)]"}>
                Go to Dashboard
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className={isSunset ? "sunset-marketing min-h-screen bg-background flex items-center justify-center p-4" : "min-h-screen bg-gradient-to-br from-orange-50 via-rose-50 to-amber-50 flex items-center justify-center p-4"}>
      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
        {/* Left side - Benefits */}
        <div className="hidden lg:block space-y-8">
          <div className="text-center lg:text-left">
            <div className="flex items-center justify-center lg:justify-start space-x-2 mb-6">
              {isSunset ? (
                <Sunset className="h-10 w-10 text-primary" />
              ) : (
                <Sunrise className="h-10 w-10 text-primary" />
              )}
              <span className={isSunset ? "sunset-wordmark text-3xl font-bold bg-clip-text text-transparent" : "text-3xl font-bold bg-gradient-to-r from-primary to-[var(--color-brand-accent)] bg-clip-text text-transparent"}>
                {isSunset ? "Sunset-2025" : "Sunrise-2025"}
              </span>
            </div>
            <h1 className={isSunset ? "text-4xl font-bold text-foreground mb-4" : "text-4xl font-bold text-gray-800 mb-4"}>Set New Password</h1>
            <p className={isSunset ? "text-xl text-muted-foreground" : "text-xl text-gray-600"}>Choose a strong password to secure your account.</p>
          </div>

          <div className="space-y-6">
            <div className="flex items-start space-x-4">
              <div className={isSunset ? "bg-primary/15 rounded-full p-2" : "bg-orange-100 rounded-full p-2"}>
                <Lock className={isSunset ? "h-5 w-5 text-primary" : "h-5 w-5 text-primary"} />
              </div>
              <div>
                <h3 className={isSunset ? "font-semibold text-foreground" : "font-semibold text-gray-800"}>Secure Password</h3>
                <p className={isSunset ? "text-muted-foreground" : "text-gray-600"}>Use a strong password with at least 6 characters</p>
              </div>
            </div>

            <div className="flex items-start space-x-4">
              <div className={isSunset ? "bg-primary/15 rounded-full p-2" : "bg-rose-100 rounded-full p-2"}>
                <CheckCircle className={isSunset ? "h-5 w-5 text-primary" : "h-5 w-5 text-rose-500"} />
              </div>
              <div>
                <h3 className={isSunset ? "font-semibold text-foreground" : "font-semibold text-gray-800"}>Quick Access</h3>
                <p className={isSunset ? "text-muted-foreground" : "text-gray-600"}>You'll be redirected to your dashboard after reset</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right side - Reset Password Form */}
        <Card className="w-full max-w-md mx-auto">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold">New Password</CardTitle>
            <p className={isSunset ? "text-muted-foreground" : "text-gray-600"}>Enter your new password below</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {formError ? (
                <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
                  {formError}
                </p>
              ) : null}
              <PasswordInput
                id="password"
                label="New Password"
                placeholder="Enter your new password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  if (passwordError) setPasswordError("")
                }}
                required
                minLength={6}
                autoComplete="new-password"
                aria-invalid={Boolean(passwordError)}
                error={passwordError}
              />

              <PasswordInput
                id="confirmPassword"
                label="Confirm Password"
                placeholder="Confirm your new password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value)
                  if (confirmError) setConfirmError("")
                }}
                required
                autoComplete="new-password"
                aria-invalid={Boolean(confirmError)}
                error={confirmError}
              />

              <Button
                type="submit"
                variant="brand"
                className="w-full"
                disabled={isLoading}
                loading={isLoading}
              >
                Update Password
              </Button>
            </form>

            <div className="mt-6 text-center">
              <Link href="/login" className={isSunset ? "text-primary hover:underline font-semibold" : "text-primary hover:underline font-semibold"}>
                ← Back to Login
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
} 