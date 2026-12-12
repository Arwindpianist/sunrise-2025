"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PasswordInput } from "@/components/ui/password-input"
import { Checkbox } from "@/components/ui/checkbox"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Sunrise, Sunset, Calendar, Users, MessageSquare } from "lucide-react"
import { toast } from "@/components/ui/use-toast"
import { useBrand } from "@repo/ui/brand-provider"

export default function RegisterPage() {
  const brand = useBrand()
  const isSunset = brand === "sunset"
  const router = useRouter()
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    agreeToTerms: false,
    consentMarketing: false,
    consentAnalytics: false,
    consentThirdParty: false,
    consentDataProcessing: true, // Required for service provision
  })
  const [isLoading, setIsLoading] = useState(false)
  const [formError, setFormError] = useState("")
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [referrerId, setReferrerId] = useState<string | null>(null)

  // Check for referral parameter in URL
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search)
    const ref = urlParams.get('ref')
    if (ref) {
      setReferrerId(ref)
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!formData.fullName.trim()) nextErrors.fullName = "Enter a preferred name."
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      nextErrors.email = "Enter a valid email address."
    }
    if (formData.password.length < 6) nextErrors.password = "Password must be at least 6 characters."
    if (formData.password !== formData.confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match."
    }
    if (!formData.agreeToTerms) nextErrors.agreeToTerms = "Please agree to the terms and conditions."
    if (!formData.consentDataProcessing) {
      nextErrors.consentDataProcessing = "Data processing consent is required to provide our services."
    }
    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      setFormError(Object.values(nextErrors)[0])
      toast({
        title: "Check the form",
        description: Object.values(nextErrors)[0],
        variant: "destructive",
      })
      return
    }
    setFormError("")
    setIsLoading(true)

    try {
      // Use server-side signup to bypass database trigger issues
      console.log('Attempting server-side signup for:', formData.email)
      
      const response = await fetch('/api/signup-server', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: formData.email,
          password: formData.password,
          fullName: formData.fullName,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Server-side signup failed')
      }

      if (!result.success) {
        throw new Error(result.error || 'Server-side signup failed')
      }

      // Extract user data from server response
      const authData = { user: result.user }
      const authError = null // No error from server-side signup

      console.log('User created successfully:', {
        id: authData.user.id,
        email: authData.user.email,
        created_at: authData.user.created_at,
        email_confirmed: authData.user.email_confirmed_at
      })

      // User record creation is handled by server-side signup API
      console.log('User record creation handled by server-side API')

      // Track referral if referrerId exists
      if (referrerId) {
        try {
          const response = await fetch('/api/referrals/create', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              referrerId: referrerId,
              email: formData.email
            }),
          })

          if (response.ok) {
            console.log('Referral tracked successfully')
          } else {
            const errorData = await response.json()
            console.error('Failed to track referral:', errorData)
          }
        } catch (error) {
          console.error('Error tracking referral:', error)
        }
      }

      // Show success message for server-side signup
      toast({
        title: "Account Created Successfully!",
        description: "Please check your email to confirm your account before logging in.",
      })
      
      // Redirect to a confirmation page or login with message
      router.push("/login?message=check_email")
    } catch (error: any) {
      console.error('Registration error:', {
        message: error.message,
        name: error.name,
        stack: error.stack
      })
      
      const message = error.message || "Failed to create account. Please try again."
      setFormError(message)
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleInputChange = (field: string, value: string | boolean) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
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
            <h1 className="mb-4 text-4xl font-bold text-foreground">Start Your Journey</h1>
            <p className="text-xl text-muted-foreground">
              {isSunset ? "Join families and organisers communicating with care." : "Create beautiful celebrations with clear messaging and RSVP tools."}
            </p>
          </div>

          <div className="space-y-6">
            <div className="flex items-start space-x-4">
              <div className={isSunset ? "bg-primary/15 rounded-full p-2" : "bg-orange-100 rounded-full p-2"}>
                <Calendar className={isSunset ? "h-5 w-5 text-primary" : "h-5 w-5 text-primary"} />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">Guided Communication Setup</h3>
                <p className="text-muted-foreground">
                  {isSunset ? "Set up memorial communication flows in minutes with clear, respectful steps." : "Create beautiful events in minutes with our intuitive interface"}
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-4">
              <div className={isSunset ? "bg-primary/15 rounded-full p-2" : "bg-rose-100 rounded-full p-2"}>
                <Users className={isSunset ? "h-5 w-5 text-primary" : "h-5 w-5 text-rose-500"} />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">Smart Contact Management</h3>
                <p className="text-muted-foreground">Organize family, community, and logistics contacts effortlessly.</p>
              </div>
            </div>

            <div className="flex items-start space-x-4">
              <div className={isSunset ? "bg-primary/15 rounded-full p-2" : "bg-amber-100 rounded-full p-2"}>
                <MessageSquare className={isSunset ? "h-5 w-5 text-primary" : "h-5 w-5 text-amber-500"} />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">Timed Updates</h3>
                <p className="text-muted-foreground">Never miss sending important updates or follow-up messages.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right side - Registration Form */}
        <Card className="w-full max-w-md mx-auto">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold">Create Account</CardTitle>
            <p className="text-muted-foreground">Start your free account today</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {formError ? (
                <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
                  {formError}
                </p>
              ) : null}
              <div className="space-y-2">
                <Label htmlFor="fullName">
                  Preferred Name/Username <span className="text-destructive" aria-hidden>*</span>
                </Label>
                <Input
                  id="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="Your preferred name"
                  value={formData.fullName}
                  onChange={(e) => handleInputChange("fullName", e.target.value)}
                  required
                  aria-invalid={Boolean(fieldErrors.fullName)}
                />
                {fieldErrors.fullName ? <p className="text-sm text-destructive">{fieldErrors.fullName}</p> : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">
                  Email <span className="text-destructive" aria-hidden>*</span>
                </Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="your@email.com"
                  value={formData.email}
                  onChange={(e) => handleInputChange("email", e.target.value)}
                  required
                  aria-invalid={Boolean(fieldErrors.email)}
                />
                {fieldErrors.email ? <p className="text-sm text-destructive">{fieldErrors.email}</p> : null}
              </div>

              <PasswordInput
                id="password"
                label="Password"
                placeholder="Create a strong password"
                value={formData.password}
                onChange={(e) => handleInputChange("password", e.target.value)}
                required
                minLength={6}
                autoComplete="new-password"
                error={fieldErrors.password}
              />

              <PasswordInput
                id="confirmPassword"
                label="Confirm Password"
                placeholder="Confirm your password"
                value={formData.confirmPassword}
                onChange={(e) => handleInputChange("confirmPassword", e.target.value)}
                required
                autoComplete="new-password"
                error={fieldErrors.confirmPassword}
              />

              <div className="space-y-4">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="terms"
                    checked={formData.agreeToTerms}
                    onCheckedChange={(checked) => handleInputChange("agreeToTerms", checked as boolean)}
                  />
                  <Label htmlFor="terms" className="text-sm">
                    I agree to the{" "}
                    <Link href="/terms" className={isSunset ? "text-primary hover:underline" : "text-primary hover:underline"}>
                      Terms of Service
                    </Link>{" "}
                    and{" "}
                    <Link href="/privacy" className={isSunset ? "text-primary hover:underline" : "text-primary hover:underline"}>
                      Privacy Policy
                    </Link>
                  </Label>
                </div>

                <div className={isSunset ? "rounded-lg border border-primary/35 bg-primary/10 p-4 space-y-3" : "bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-3"}>
                  <h4 className={`font-semibold text-sm ${isSunset ? "text-foreground" : "text-blue-800"}`}>Data Processing Consent (PDPA Compliance)</h4>
                  
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="dataProcessing"
                      checked={formData.consentDataProcessing}
                      onCheckedChange={(checked) => handleInputChange("consentDataProcessing", checked as boolean)}
                    />
                    <Label htmlFor="dataProcessing" className={`text-sm ${isSunset ? "text-foreground" : "text-blue-700"}`}>
                      <strong>Required:</strong> I consent to the processing of my personal data to provide {isSunset ? "Sunset" : "Sunrise"} services
                    </Label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="marketing"
                      checked={formData.consentMarketing}
                      onCheckedChange={(checked) => handleInputChange("consentMarketing", checked as boolean)}
                    />
                    <Label htmlFor="marketing" className={`text-sm ${isSunset ? "text-foreground" : "text-blue-700"}`}>
                      <strong>Optional:</strong> I consent to receive marketing communications and promotional emails
                    </Label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="analytics"
                      checked={formData.consentAnalytics}
                      onCheckedChange={(checked) => handleInputChange("consentAnalytics", checked as boolean)}
                    />
                    <Label htmlFor="analytics" className={`text-sm ${isSunset ? "text-foreground" : "text-blue-700"}`}>
                      <strong>Optional:</strong> I consent to analytics and performance monitoring to improve services
                    </Label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="thirdParty"
                      checked={formData.consentThirdParty}
                      onCheckedChange={(checked) => handleInputChange("consentThirdParty", checked as boolean)}
                    />
                    <Label htmlFor="thirdParty" className={`text-sm ${isSunset ? "text-foreground" : "text-blue-700"}`}>
                      <strong>Optional:</strong> I consent to data sharing with third-party service providers
                    </Label>
                  </div>

                  <p className={`mt-2 text-xs ${isSunset ? "text-muted-foreground" : "text-blue-600"}`}>
                    You can change these consent settings anytime in your account settings. 
                    Learn more in our <Link href="/privacy" className="underline">Privacy Policy</Link>.
                  </p>
                </div>
              </div>

              <Button
                type="submit"
                variant="brand"
                className="w-full"
                disabled={isLoading}
                loading={isLoading}
              >
                Create Account
              </Button>
            </form>

            <div className="mt-6 text-center">
              <p className="text-muted-foreground">
                Already have an account?{" "}
                <Link href="/login" className={isSunset ? "text-primary hover:underline font-semibold" : "text-primary hover:underline font-semibold"}>
                  Sign in
                </Link>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
