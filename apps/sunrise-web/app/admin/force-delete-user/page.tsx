"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Field } from "@/components/ui/field"
import { PageHeader } from "@/components/ui/page-header"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { toast } from "@/components/ui/use-toast"
import { Trash2, AlertTriangle } from "lucide-react"

export default function ForceDeleteUserPage() {
  const [email, setEmail] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [error, setError] = useState("")

  const validate = () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter the email address to clean up.")
      document.getElementById("email")?.focus()
      return false
    }
    setError("")
    return true
  }

  const handleForceDelete = async () => {
    setIsLoading(true)
    try {
      const response = await fetch("/api/admin/force-delete-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      })
      const result = await response.json()
      if (!response.ok) {
        throw new Error(result.error || "Failed to clean up user data")
      }
      toast({
        title: "User data removed",
        description: result.message || "User data was cleaned up and the email address is free.",
      })
      setEmail("")
      setConfirmOpen(false)
    } catch (err: unknown) {
      toast({
        title: "Could not clean up user data",
        description: err instanceof Error ? err.message : "Failed to clean up user data",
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
            title="Force delete user"
            description="Remove an account and free its email address. This cannot be undone."
          />
          <CardTitle className="sr-only">Force delete user</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-foreground">
            <div className="mb-1 flex items-center gap-2 font-medium">
              <AlertTriangle className="h-4 w-4" />
              Complete data removal
            </div>
            This removes the user's contacts, events, logs, balances, subscriptions, and account record.
          </div>
          <Field id="email" label="Email address to clean up" required error={error}>
            <Input
              type="email"
              autoComplete="off"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@example.com"
            />
          </Field>
          <Button
            onClick={() => {
              if (validate()) setConfirmOpen(true)
            }}
            disabled={isLoading}
            loading={isLoading}
            variant="destructive"
            className="w-full"
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Clean up all user data
          </Button>
        </CardContent>
      </Card>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!open && !isLoading) setConfirmOpen(false)
        }}
        title="Permanently delete this user?"
        description={`${email} and all related data will be removed. This cannot be undone.`}
        confirmLabel="Delete user"
        destructive
        loading={isLoading}
        onConfirm={() => void handleForceDelete()}
      />
    </div>
  )
}
