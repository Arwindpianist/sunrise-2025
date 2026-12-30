"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useSession, signOut } from "next-auth/react"
import Link from "next/link"
import { FormSkeleton } from "@/components/ui/page-skeleton"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorState } from "@/components/ui/error-state"
import { PageHeader } from "@/components/ui/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "@/components/ui/use-toast"
import { 
  Download, 
  Trash2, 
  Eye, 
  FileText, 
  Users, 
  Calendar, 
  Mail, 
  CreditCard,
  AlertTriangle,
  CheckCircle,
  Database,
  Settings
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

interface DataSummary {
  account: {
    email: string
    fullName: string
    createdAt: string
    lastLogin: string
  }
  contacts: {
    total: number
    categories: Record<string, number>
  }
  events: {
    total: number
    upcoming: number
    past: number
  }
  communications: {
    emailsSent: number
    telegramSent: number
    lastActivity: string
  }
  financial: {
    balance: number
    transactions: number
    subscription: string
  }
}

interface ConsentSettings {
  marketing: boolean
  analytics: boolean
  thirdParty: boolean
  dataProcessing: boolean
  lastUpdated: string
}

export default function DataManagementPage() {
  const router = useRouter()
  const { status } = useSession()
  const [mounted, setMounted] = useState(false)
  const [dataSummary, setDataSummary] = useState<DataSummary | null>(null)
  const [consentSettings, setConsentSettings] = useState<ConsentSettings | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [showConsentDialog, setShowConsentDialog] = useState(false)
  const [deleteConfirmation, setDeleteConfirmation] = useState('')
  const [isDeleteConfirmed, setIsDeleteConfirmed] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login")
    } else if (status === "authenticated") {
      fetchDataSummary()
      fetchConsentSettings()
    }
  }, [status, router])

  const fetchDataSummary = async () => {
    try {
      setIsLoading(true)
      setLoadError(null)
      const res = await fetch("/api/user/data-summary", { credentials: "include" })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(typeof data.error === "string" ? data.error : "Failed to load your data summary")
      }
      setDataSummary(data as DataSummary)
    } catch (error) {
      console.error("Error fetching data summary:", error)
      setLoadError(error instanceof Error ? error.message : "Failed to load your data summary")
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to load your data summary",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const fetchConsentSettings = async () => {
    try {
      const res = await fetch("/api/user/consent", { credentials: "include" })
      const data = (await res.json().catch(() => ({}))) as {
        marketing?: boolean
        lastUpdated?: string
      }
      setConsentSettings({
        marketing: data.marketing === true,
        analytics: false,
        thirdParty: false,
        dataProcessing: true,
        lastUpdated: typeof data.lastUpdated === "string" ? data.lastUpdated : new Date().toISOString(),
      })
    } catch (error) {
      console.error('Error fetching consent settings:', error)
      setConsentSettings({
        marketing: false,
        analytics: false,
        thirdParty: false,
        dataProcessing: true,
        lastUpdated: new Date().toISOString(),
      })
    }
  }

  const handleDataExport = async () => {
    try {
      setIsExporting(true)
      
      // Create a comprehensive data export
      const exportData = {
        exportDate: new Date().toISOString(),
        user: dataSummary?.account,
        dataSummary,
        consentSettings,
        // In a real implementation, you would fetch all the actual data here
        contacts: [],
        events: [],
        communications: [],
        transactions: [],
      }

      // Create and download the file
      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: 'application/json',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `sunrise-data-export-${new Date().toISOString().split('T')[0]}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      toast({
        title: "Export Successful",
        description: "Your data has been exported successfully",
      })
    } catch (error) {
      console.error('Error exporting data:', error)
      toast({
        title: "Export Failed",
        description: "Failed to export your data. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsExporting(false)
    }
  }

  const handleDataDeletion = async () => {
    try {
      setIsDeleting(true)
      
      // Use the proper API endpoint for data deletion
      const response = await fetch('/api/user/data-deletion', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          confirmation: 'DELETE_MY_DATA'
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Failed to delete account')
      }

      toast({
        title: "Account Deleted",
        description: "Your account and all associated data have been permanently deleted",
      })

      // Sign out the user and redirect
      await signOut({ callbackUrl: "/" })
    } catch (error: any) {
      console.error('Error deleting data:', error)
      toast({
        title: "Deletion Failed",
        description: error.message || "Failed to delete your account. Please contact support.",
        variant: "destructive",
      })
    } finally {
      setIsDeleting(false)
      setShowDeleteDialog(false)
    }
  }

  const updateConsent = async (type: keyof ConsentSettings, value: boolean) => {
    try {
      if (type === "marketing") {
        const res = await fetch("/api/user/consent", {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ marketing: value }),
        })
        const data = (await res.json().catch(() => ({}))) as {
          error?: string
          consent?: { marketing?: boolean; lastUpdated?: string }
        }
        if (!res.ok) throw new Error(data.error || "Failed to update consent settings")
        setConsentSettings((prev) =>
          prev
            ? {
                ...prev,
                marketing: data.consent?.marketing === true,
                lastUpdated: data.consent?.lastUpdated || new Date().toISOString(),
              }
            : prev,
        )
      } else {
        setConsentSettings(prev => prev ? {
          ...prev,
          [type]: value,
          lastUpdated: new Date().toISOString(),
        } : null)
      }

      toast({
        title: "Consent Updated",
        description: `Your ${type} consent has been updated`,
      })
    } catch (error) {
      console.error('Error updating consent:', error)
      toast({
        title: "Update Failed",
        description: "Failed to update consent settings",
        variant: "destructive",
      })
    }
  }

  if (!mounted || isLoading) {
    return <FormSkeleton />
  }

  if (loadError) {
    return (
      <div className="container mx-auto px-4 py-8">
        <ErrorState title="Could not load data management" description={loadError} onRetry={() => void fetchDataSummary()} />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-card/20 to-background">
      <div className="container mx-auto py-16 px-4">
        <div className="max-w-6xl mx-auto">
          <PageHeader
            title="Data management"
            description="Manage your personal data and privacy settings in compliance with PDPA."
          />

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-4 justify-center mb-8">
            <Button
              onClick={handleDataExport}
              loading={isExporting}
              className="bg-green-600 hover:bg-green-700"
            >
              <Download className="h-4 w-4 mr-2" />
              Export My Data
            </Button>
            
            <Button
              onClick={() => setShowConsentDialog(true)}
              variant="outline"
              className="border-primary text-primary hover:bg-primary/10"
            >
              <Settings className="h-4 w-4 mr-2" />
              Manage Consent
            </Button>
            
            <Button
              onClick={() => setShowDeleteDialog(true)}
              variant="outline"
              className="border-red-500 text-red-600 hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete Account
            </Button>
          </div>

          {/* Data Summary */}
          <Tabs defaultValue="overview" className="space-y-6">
            <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="account">Account</TabsTrigger>
              <TabsTrigger value="data">Your Data</TabsTrigger>
              <TabsTrigger value="consent">Consent</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Contacts</CardTitle>
                    <Users className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{dataSummary?.contacts.total || 0}</div>
                    <p className="text-xs text-muted-foreground">
                      Across {Object.keys(dataSummary?.contacts.categories || {}).length} categories
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Events Created</CardTitle>
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{dataSummary?.events.total || 0}</div>
                    <p className="text-xs text-muted-foreground">
                      {dataSummary?.events.upcoming || 0} upcoming, {dataSummary?.events.past || 0} past
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Messages Sent</CardTitle>
                    <Mail className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {(dataSummary?.communications.emailsSent || 0) + (dataSummary?.communications.telegramSent || 0)}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {dataSummary?.communications.emailsSent || 0} emails, {dataSummary?.communications.telegramSent || 0} Telegram
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Account Balance</CardTitle>
                    <CreditCard className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{dataSummary?.financial.balance || 0}</div>
                    <p className="text-xs text-muted-foreground">
                      {dataSummary?.financial.subscription || 'free'} plan
                    </p>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Database className="h-5 w-5 mr-2" />
                    Data Retention Information
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <h4 className="font-semibold text-foreground">Account Data</h4>
                      <p className="text-sm text-muted-foreground">Retained while account is active + 2 years after deletion</p>
                      <Badge variant="secondary">Active</Badge>
                    </div>
                    <div className="space-y-2">
                      <h4 className="font-semibold text-foreground">Event Data</h4>
                      <p className="text-sm text-muted-foreground">Retained for 3 years after event date</p>
                      <Badge variant="outline">3 Years</Badge>
                    </div>
                    <div className="space-y-2">
                      <h4 className="font-semibold text-foreground">Contact Data</h4>
                      <p className="text-sm text-muted-foreground">Retained while account is active + 1 year after deletion</p>
                      <Badge variant="outline">1 Year</Badge>
                    </div>
                    <div className="space-y-2">
                      <h4 className="font-semibold text-foreground">Analytics Data</h4>
                      <p className="text-sm text-muted-foreground">Retained for 26 months (Google Analytics standard)</p>
                      <Badge variant="outline">26 Months</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="account" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Eye className="h-5 w-5 mr-2" />
                    Account Information
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <div>
                        <label className="text-sm font-medium text-foreground">Email Address</label>
                        <p className="text-foreground">{dataSummary?.account.email}</p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-foreground">Full Name</label>
                        <p className="text-foreground">{dataSummary?.account.fullName || 'Not provided'}</p>
                      </div>
                    </div>
                    <div className="space-y-4">
                      <div>
                        <label className="text-sm font-medium text-foreground">Account Created</label>
                        <p className="text-foreground">
                          {dataSummary?.account.createdAt ? 
                            new Date(dataSummary.account.createdAt).toLocaleDateString() : 
                            'Unknown'
                          }
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-foreground">Last Login</label>
                        <p className="text-foreground">
                          {dataSummary?.account.lastLogin ? 
                            new Date(dataSummary.account.lastLogin).toLocaleDateString() : 
                            'Unknown'
                          }
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="data" className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Users className="h-5 w-5 mr-2" />
                      Contact Categories
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {Object.entries(dataSummary?.contacts.categories || {}).map(([category, count]) => (
                        <div key={category} className="flex justify-between items-center">
                          <span className="capitalize">{category}</span>
                          <Badge variant="secondary">{count}</Badge>
                        </div>
                      ))}
                      {Object.keys(dataSummary?.contacts.categories || {}).length === 0 && (
                        <EmptyState
                          title="No contacts yet"
                          description="Add your first contact to see category totals here."
                          action={
                            <Button asChild variant="brand">
                              <Link href="/dashboard/contacts">Add contacts</Link>
                            </Button>
                          }
                        />
                      )}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Calendar className="h-5 w-5 mr-2" />
                      Event Statistics
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span>Total Events</span>
                        <Badge variant="secondary">{dataSummary?.events.total}</Badge>
                      </div>
                      <div className="flex justify-between items-center">
                        <span>Upcoming Events</span>
                        <Badge variant="outline" className="text-green-600">{dataSummary?.events.upcoming}</Badge>
                      </div>
                      <div className="flex justify-between items-center">
                        <span>Past Events</span>
                        <Badge variant="outline" className="text-muted-foreground">{dataSummary?.events.past}</Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="consent" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Settings className="h-5 w-5 mr-2" />
                    Consent Management
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-6">
                    <div className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <h4 className="font-semibold">Marketing Communications</h4>
                        <p className="text-sm text-muted-foreground">Receive promotional emails and updates about new features</p>
                      </div>
                      <Button
                        variant={consentSettings?.marketing ? "default" : "outline"}
                        onClick={() => updateConsent('marketing', !consentSettings?.marketing)}
                        size="sm"
                      >
                        {consentSettings?.marketing ? "Enabled" : "Disabled"}
                      </Button>
                    </div>

                    <div className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <h4 className="font-semibold">Analytics & Performance</h4>
                        <p className="text-sm text-muted-foreground">Help us improve our services through usage analytics</p>
                      </div>
                      <Button
                        variant={consentSettings?.analytics ? "default" : "outline"}
                        onClick={() => updateConsent('analytics', !consentSettings?.analytics)}
                        size="sm"
                      >
                        {consentSettings?.analytics ? "Enabled" : "Disabled"}
                      </Button>
                    </div>

                    <div className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <h4 className="font-semibold">Third-Party Services</h4>
                        <p className="text-sm text-muted-foreground">Allow data sharing with third-party service providers</p>
                      </div>
                      <Button
                        variant={consentSettings?.thirdParty ? "default" : "outline"}
                        onClick={() => updateConsent('thirdParty', !consentSettings?.thirdParty)}
                        size="sm"
                      >
                        {consentSettings?.thirdParty ? "Enabled" : "Disabled"}
                      </Button>
                    </div>

                    <div className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <h4 className="font-semibold">Data Processing</h4>
                        <p className="text-sm text-muted-foreground">Essential for providing our services (cannot be disabled)</p>
                      </div>
                      <Badge variant="secondary">Required</Badge>
                    </div>

                    <div className="text-sm text-muted-foreground mt-4">
                      Last updated: {consentSettings?.lastUpdated ? 
                        new Date(consentSettings.lastUpdated).toLocaleString() : 
                        'Unknown'
                      }
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* Information Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
            <Card className="border border-primary/35 bg-primary/10">
              <CardHeader>
                <CardTitle className="flex items-center text-blue-800">
                  <FileText className="h-5 w-5 mr-2" />
                  Your Rights Under PDPA
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center text-sm">
                  <CheckCircle className="h-4 w-4 text-green-600 mr-2" />
                  <span>Access your personal data</span>
                </div>
                <div className="flex items-center text-sm">
                  <CheckCircle className="h-4 w-4 text-green-600 mr-2" />
                  <span>Correct inaccurate information</span>
                </div>
                <div className="flex items-center text-sm">
                  <CheckCircle className="h-4 w-4 text-green-600 mr-2" />
                  <span>Request data deletion</span>
                </div>
                <div className="flex items-center text-sm">
                  <CheckCircle className="h-4 w-4 text-green-600 mr-2" />
                  <span>Withdraw consent</span>
                </div>
              </CardContent>
            </Card>

            <Card className="border border-amber-500/35 bg-amber-500/10">
              <CardHeader>
                <CardTitle className="flex items-center text-foreground">
                  <AlertTriangle className="h-5 w-5 mr-2" />
                  Important Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  <strong>Response Time:</strong> We respond to data requests within 21 days as required by PDPA.
                </p>
                <p className="text-sm text-muted-foreground">
                  <strong>Contact:</strong> For privacy concerns, email admin@sunrise-2025.com
                </p>
                <p className="text-sm text-muted-foreground">
                  <strong>Complaints:</strong> You can file complaints with the Personal Data Protection Department.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Delete Account Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center text-red-600">
              <Trash2 className="h-5 w-5 mr-2" />
              Delete Account
            </DialogTitle>
            <DialogDescription>
              This action cannot be undone. This will permanently delete your account and all associated data including:
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <div className="flex items-center text-sm">
              <Trash2 className="h-4 w-4 text-red-500 mr-2" />
              <span>All your contacts and event data</span>
            </div>
            <div className="flex items-center text-sm">
              <Trash2 className="h-4 w-4 text-red-500 mr-2" />
              <span>Communication history and logs</span>
            </div>
            <div className="flex items-center text-sm">
              <Trash2 className="h-4 w-4 text-red-500 mr-2" />
              <span>Account settings and preferences</span>
            </div>
            <div className="flex items-center text-sm">
              <Trash2 className="h-4 w-4 text-red-500 mr-2" />
              <span>Financial data and transaction history</span>
            </div>
          </div>
          
          <div className="space-y-4">
            <Field
              id="delete-confirmation"
              label='Type "DELETE_MY_DATA" to confirm'
              required
              error={deleteConfirmation && !isDeleteConfirmed ? 'Please type exactly "DELETE_MY_DATA" to confirm deletion' : undefined}
            >
              <Input
                type="text"
                autoComplete="off"
                value={deleteConfirmation}
                onChange={(e) => {
                  setDeleteConfirmation(e.target.value)
                  setIsDeleteConfirmed(e.target.value === "DELETE_MY_DATA")
                }}
                placeholder="DELETE_MY_DATA"
              />
            </Field>
          </div>
          
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setShowDeleteDialog(false)
                setDeleteConfirmation('')
                setIsDeleteConfirmed(false)
              }}
            >
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleDataDeletion}
              loading={isDeleting}
              disabled={!isDeleteConfirmed}
            >
              Permanently Delete Account
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Consent Management Dialog */}
      <Dialog open={showConsentDialog} onOpenChange={setShowConsentDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <Settings className="h-5 w-5 mr-2" />
              Manage Consent Settings
            </DialogTitle>
            <DialogDescription>
              Control how we process your personal data. You can change these settings at any time.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div>
                <h4 className="font-semibold">Marketing Communications</h4>
                <p className="text-sm text-muted-foreground">Receive promotional emails and updates about new features</p>
              </div>
              <Button
                variant={consentSettings?.marketing ? "default" : "outline"}
                onClick={() => updateConsent('marketing', !consentSettings?.marketing)}
                size="sm"
              >
                {consentSettings?.marketing ? "Enabled" : "Disabled"}
              </Button>
            </div>

            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div>
                <h4 className="font-semibold">Analytics & Performance</h4>
                <p className="text-sm text-muted-foreground">Help us improve our services through usage analytics</p>
              </div>
              <Button
                variant={consentSettings?.analytics ? "default" : "outline"}
                onClick={() => updateConsent('analytics', !consentSettings?.analytics)}
                size="sm"
              >
                {consentSettings?.analytics ? "Enabled" : "Disabled"}
              </Button>
            </div>

            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div>
                <h4 className="font-semibold">Third-Party Services</h4>
                <p className="text-sm text-muted-foreground">Allow data sharing with third-party service providers</p>
              </div>
              <Button
                variant={consentSettings?.thirdParty ? "default" : "outline"}
                onClick={() => updateConsent('thirdParty', !consentSettings?.thirdParty)}
                size="sm"
              >
                {consentSettings?.thirdParty ? "Enabled" : "Disabled"}
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setShowConsentDialog(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
} 