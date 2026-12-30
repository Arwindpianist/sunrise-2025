"use client"

import { useEffect, useState } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { toast } from "@/components/ui/use-toast"

export function MarketingEmailsToggle() {
  const [enabled, setEnabled] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch("/api/user/consent", { credentials: "include" })
        if (!res.ok) throw new Error("Could not load marketing preference")
        const data = (await res.json()) as { marketing?: boolean }
        if (!cancelled) setEnabled(data.marketing === true)
      } catch (error) {
        console.error("Error loading marketing consent:", error)
        if (!cancelled) {
          toast({
            title: "Could not load marketing preference",
            description: "Refresh Settings and try again.",
            variant: "destructive",
          })
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const handleChange = async (checked: boolean) => {
    const previous = enabled
    setEnabled(checked)
    setSaving(true)
    try {
      const res = await fetch("/api/user/consent", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marketing: checked }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string; consent?: { marketing?: boolean } }
      if (!res.ok) throw new Error(data.error || "Could not update marketing preference")
      setEnabled(data.consent?.marketing === true)
      toast({
        title: checked ? "Marketing emails on" : "Marketing emails off",
        description: checked
          ? "You will receive product news and promotional emails."
          : "You will not receive marketing or newsletter emails.",
      })
    } catch (error) {
      setEnabled(previous)
      toast({
        title: "Could not update marketing preference",
        description: error instanceof Error ? error.message : "Try again in a moment.",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0">
        <Label htmlFor="marketing-emails" className="text-sm font-medium text-foreground">
          Marketing emails
        </Label>
        <p className="text-sm text-muted-foreground">
          Product news and promotional emails. Invites, receipts, and password resets still send.
        </p>
      </div>
      <Checkbox
        id="marketing-emails"
        checked={enabled}
        disabled={loading || saving}
        onCheckedChange={(checked) => void handleChange(checked === true)}
        aria-label="Marketing emails"
        className="mt-1"
      />
    </div>
  )
}
