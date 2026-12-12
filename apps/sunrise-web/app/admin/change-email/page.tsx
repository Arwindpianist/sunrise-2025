"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Field } from "@/components/ui/field"
import { PageHeader } from "@/components/ui/page-header"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { toast } from "@/components/ui/use-toast"
import { Mail, ArrowRight, AlertTriangle } from "lucide-react"

export default function ChangeEmailPage() {
  const [email, setEmail] = useState("")
  const [newEmail, setNewEmail] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const validate = () => {
    const next: Record<string, string> = {}
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = "Enter the current email address."
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail.trim())) next.newEmail = "Enter the new email address."
    if (email && newEmail && email === newEmail) next.newEmail = "The new email must be different."
    setErrors(next)
    const first = Object.keys(next)[0]
    if (first) {
      document.getElementById(first)?.focus()
      return false
    }
    return true
  }

  const handleEmailChange = async () => {
    setIsLoading(true)
    try {
      const response = await fetch("/api/admin/change-user-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, newEmail }),
      })
      const result = await response.json()
      if (!response.ok) {
        throw new Error(result.error || "Failed to change email")
      }
      toast({
        title: "Email updated",
        description: result.message || "Email address changed successfully",
      })
      setEmail("")
      setNewEmail("")
      setConfirmOpen(false)
    } catch (error: unknown) {
      toast({
        title: "Could not change email",
        description: error instanceof Error ? error.message : "Failed to change email address",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="container mx-auto flex min-h-[70vh] max-w-lg items-center px-4 py-10">
      <Card className="w-full">
        <CardHeader>
          <PageHeader
            className="mb-0"
            title="Change user email"
            description="Update an account email and free the original address."
          />
          <CardTitle className="sr-only">Change user email</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field id="email" label="Current email" required error={errors.email}>
            <Input
              type="email"
              autoComplete="off"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="current@example.com"
            />
          </Field>
          <div className="flex justify-center" aria-hidden>
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
          </div>
          <Field id="newEmail" label="New email" required error={errors.newEmail}>
            <Input
              type="email"
              autoComplete="off"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="new@example.com"
            />
          </Field>
          <Button
            onClick={() => {
              if (validate()) setConfirmOpen(true)
            }}
            disabled={isLoading}
            loading={isLoading}
            className="w-full"
          >
            <Mail className="mr-2 h-4 w-4" />
            Change email address
          </Button>
          <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
            <div className="mb-1 flex items-center gap-2 font-medium text-foreground">
              <AlertTriangle className="h-4 w-4" />
              Important
            </div>
            This changes the user's email address. The original email is freed for a new account.
          </div>
        </CardContent>
      </Card>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!open && !isLoading) setConfirmOpen(false)
        }}
        title="Change this email address?"
        description={`This will change ${email} to ${newEmail}. The original address can be used for a new account.`}
        confirmLabel="Change email"
        costly
        loading={isLoading}
        onConfirm={() => void handleEmailChange()}
      />
    </div>
  )
}
