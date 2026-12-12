"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "@/components/ui/use-toast"
import { Database, AlertTriangle, CheckCircle, XCircle, RefreshCw } from "lucide-react"
import { PageHeader } from "@/components/ui/page-header"
import { ErrorState } from "@/components/ui/error-state"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"

interface TableStatus {
  exists: boolean
  error?: string
}

interface DatabaseStatus {
  tables: {
    security_events: TableStatus
    subscription_audit_log: TableStatus
    user_subscriptions: TableStatus
    users: TableStatus
  }
}

export default function DatabaseStatusPage() {
  const [status, setStatus] = useState<DatabaseStatus | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isChecking, setIsChecking] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [pendingAction, setPendingAction] = useState<"disable_triggers" | "enable_triggers" | null>(null)

  const checkDatabaseStatus = async () => {
    setIsChecking(true)
    setLoadError(null)
    try {
      const response = await fetch('/api/admin/check-database')
      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Failed to check database status')
      }

      setStatus(result)
    } catch (error: any) {
      console.error('Error checking database status:', error)
      setLoadError(error.message || "Failed to check database status")
      toast({
        title: "Error",
        description: error.message || "Failed to check database status",
        variant: "destructive",
      })
    } finally {
      setIsChecking(false)
    }
  }

  const performAction = async (action: 'disable_triggers' | 'enable_triggers') => {
    setIsLoading(true)
    try {
      const response = await fetch('/api/admin/check-database', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action }),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || `Failed to ${action}`)
      }

      toast({
        title: "Success",
        description: result.message || `${action} completed successfully`,
      })

      // Refresh status after action
      await checkDatabaseStatus()
    } catch (error: any) {
      console.error(`Error performing ${action}:`, error)
      toast({
        title: "Error",
        description: error.message || `Failed to ${action}`,
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    checkDatabaseStatus()
  }, [])

  return (
    <div className="container mx-auto max-w-2xl px-4 py-10">
      {loadError && !status ? (
        <ErrorState title="Could not check database status" description={loadError} onRetry={() => void checkDatabaseStatus()} />
      ) : (
      <Card className="w-full">
        <CardHeader>
          <PageHeader className="mb-0" title="Database status" description="Check required tables and manage trigger state." />
          <CardTitle className="sr-only flex items-center">
            <Database className="h-5 w-5 mr-2" />
            Database Status & Trigger Management
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Status Check Button */}
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-lg font-medium text-foreground">Database Tables Status</h2>
              <p className="text-sm text-muted-foreground">Check the status of all database tables and triggers</p>
            </div>
            <Button
              onClick={checkDatabaseStatus}
              disabled={isChecking}
              loading={isChecking}
              variant="outline"
              size="sm"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              {isChecking ? "Checking..." : "Refresh Status"}
            </Button>
          </div>

          {/* Database Status */}
          {status && (
            <div className="space-y-3">
              {Object.entries(status.tables).map(([tableName, tableStatus]) => (
                <div key={tableName} className="flex items-center justify-between rounded-lg border border-border bg-card p-3">
                  <div className="flex items-center">
                    {tableStatus.exists ? (
                      <CheckCircle className="h-5 w-5 text-green-500 mr-3" />
                    ) : (
                      <XCircle className="h-5 w-5 text-red-500 mr-3" />
                    )}
                    <div>
                      <span className="font-medium text-foreground">{tableName}</span>
                      {tableStatus.error && (
                        <p className="text-sm text-red-600">{tableStatus.error}</p>
                      )}
                    </div>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    tableStatus.exists 
                      ? 'bg-green-100 text-green-800' 
                      : 'bg-red-100 text-red-800'
                  }`}>
                    {tableStatus.exists ? 'OK' : 'ERROR'}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Trigger Management */}
          <div className="border-t pt-6">
            <h2 className="mb-4 text-lg font-medium text-foreground">Trigger Management</h2>
            <div className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
              <div className="flex items-center text-foreground">
                <AlertTriangle className="mr-2 h-4 w-4" />
                <span className="text-sm font-medium">Important</span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                If new user registration is failing, temporarily disable triggers to allow registration, then re-enable them.
              </p>
            </div>

            <div className="flex space-x-3">
              <Button
                onClick={() => setPendingAction('disable_triggers')}
                disabled={isLoading}
                variant="destructive"
                className="flex-1"
              >
                {isLoading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Disabling...
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 mr-2" />
                    Disable Triggers
                  </>
                )}
              </Button>

              <Button
                onClick={() => setPendingAction('enable_triggers')}
                disabled={isLoading}
                variant="default"
                className="flex-1"
              >
                {isLoading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Enabling...
                  </>
                ) : (
                  <>
                    <CheckCircle className="h-4 w-4 mr-2" />
                    Enable Triggers
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Instructions */}
          <div className="rounded-lg border border-border bg-muted/40 p-4">
            <h3 className="mb-2 font-medium text-foreground">How to Fix Registration Issues:</h3>
            <ol className="list-inside list-decimal space-y-1 text-sm text-muted-foreground">
              <li>Check the database status above</li>
              <li>If tables show errors, the triggers may be causing issues</li>
              <li>Click "Disable Triggers" to temporarily allow new registrations</li>
              <li>Try registering a new user</li>
              <li>Click "Enable Triggers" to restore security</li>
            </ol>
          </div>
        </CardContent>
      </Card>
      )}
      <ConfirmDialog
        open={pendingAction !== null}
        onOpenChange={(open) => {
          if (!open && !isLoading) setPendingAction(null)
        }}
        title={pendingAction === "disable_triggers" ? "Disable database triggers?" : "Enable database triggers?"}
        description={
          pendingAction === "disable_triggers"
            ? "New registrations may succeed while triggers are off. Re-enable them after the test."
            : "This restores the security triggers for registration."
        }
        confirmLabel={pendingAction === "disable_triggers" ? "Disable triggers" : "Enable triggers"}
        destructive={pendingAction === "disable_triggers"}
        costly={pendingAction === "enable_triggers"}
        loading={isLoading}
        onConfirm={async () => {
          if (!pendingAction) return
          await performAction(pendingAction)
          setPendingAction(null)
        }}
      />
    </div>
  )
} 