"use client"

import { useState, useEffect, useMemo } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { 
  Users, 
  Crown, 
  Coins, 
  User, 
  CreditCard,
  Gift,
  AlertTriangle,
  Loader2,
  BellRing,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"
import { useSupabase } from "@/components/providers/supabase-provider"
import { useSession } from "next-auth/react"
import { toast } from "@/components/ui/use-toast"
import { PageHeader } from "@/components/ui/page-header"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { TablePageSkeleton } from "@/components/ui/page-skeleton"
import { ErrorState } from "@/components/ui/error-state"
import { EmptyState } from "@/components/ui/empty-state"
import { Field } from "@/components/ui/field"

interface User {
  id: string
  email: string
  full_name: string | null
  created_at: string
  user_metadata?: any
}

interface UserSubscription {
  id: string
  user_id: string
  tier: string
  status: string
  current_period_start: string
  current_period_end: string
  created_at: string
  updated_at: string
}

interface UserBalance {
  user_id: string
  balance: number
  updated_at: string
}

const USER_PAGE_SIZE = 20

export default function ManageUsersPage() {
  const router = useRouter()
  const { data: session, status: sessionStatus } = useSession()
  const { user } = useSupabase()
  const [isAdmin, setIsAdmin] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [usersLoading, setUsersLoading] = useState(true)
  const [usersError, setUsersError] = useState<string | null>(null)
  const [users, setUsers] = useState<User[]>([])
  const [selectedUserId, setSelectedUserId] = useState<string>("")
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [userSubscription, setUserSubscription] = useState<UserSubscription | null>(null)
  const [userBalance, setUserBalance] = useState<UserBalance | null>(null)
  const [isUpdating, setIsUpdating] = useState(false)
  const [bulkTokens, setBulkTokens] = useState("")
  const [bulkMessage, setBulkMessage] = useState("")
  const [isSendingBulk, setIsSendingBulk] = useState(false)
  const [pendingBulk, setPendingBulk] = useState<"add" | "deduct" | "balance" | "subscription" | null>(null)

  // Form states for subscription update
  const [newTier, setNewTier] = useState("")
  const [stripeSubscriptionId, setStripeSubscriptionId] = useState("")
  const [newTokenBalance, setNewTokenBalance] = useState("")
  const [userSearch, setUserSearch] = useState("")
  const [userListPage, setUserListPage] = useState(1)

  // Test notifications
  const [notifyUserIds, setNotifyUserIds] = useState<string[]>([])
  const [notifyChannels, setNotifyChannels] = useState<string[]>(["email", "in_app"])
  const [notifyTitle, setNotifyTitle] = useState("Test notification")
  const [notifyMessage, setNotifyMessage] = useState(
    "This is a test notification from the admin console.",
  )
  const [isSendingNotify, setIsSendingNotify] = useState(false)
  const [notifyResults, setNotifyResults] = useState<string | null>(null)
  const [notifyDetails, setNotifyDetails] = useState<string[]>([])

  const NOTIFY_CHANNELS = [
    { id: "email", label: "Email" },
    { id: "push", label: "Web push" },
    { id: "in_app", label: "In-app" },
    { id: "discord", label: "Discord" },
    { id: "slack", label: "Slack" },
  ] as const

  const toggleNotifyUser = (userId: string) => {
    setNotifyUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    )
  }

  const toggleNotifyChannel = (channel: string) => {
    setNotifyChannels((prev) =>
      prev.includes(channel) ? prev.filter((c) => c !== channel) : [...prev, channel],
    )
  }

  const sendTestNotifications = async () => {
    if (notifyUserIds.length === 0 || notifyChannels.length === 0) {
      toast({
        title: "Missing selection",
        description: "Choose at least one user and one channel.",
        variant: "destructive",
      })
      return
    }
    if (!notifyTitle.trim() || !notifyMessage.trim()) {
      toast({
        title: "Missing content",
        description: "Title and message are required.",
        variant: "destructive",
      })
      return
    }

    try {
      setIsSendingNotify(true)
      setNotifyResults(null)
      setNotifyDetails([])
      const response = await fetch("/api/admin/test-notifications", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userIds: notifyUserIds,
          channels: notifyChannels,
          title: notifyTitle.trim(),
          message: notifyMessage.trim(),
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data.error || "Failed to send test notifications")
      }

      const summary = `Sent across ${data.totals?.users || 0} user(s): ${data.totals?.successes || 0} ok, ${data.totals?.failures || 0} failed.`
      const details: string[] = Array.isArray(data.results)
        ? data.results.flatMap((userResult: any) =>
            (userResult.channels || []).map(
              (channel: any) =>
                `${userResult.email || userResult.userId}: ${channel.channel} — ${channel.ok ? "ok" : "failed"} (${channel.detail})`,
            ),
          )
        : []
      setNotifyResults(summary)
      setNotifyDetails(details)
      toast({
        title: "Test notifications sent",
        description: summary,
      })
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to send test notifications",
        variant: "destructive",
      })
    } finally {
      setIsSendingNotify(false)
    }
  }

  useEffect(() => {
    const checkAdminStatus = async () => {
      if (sessionStatus === "loading") {
        return
      }
      if (!user || !session?.user) {
        router.push('/login')
        return
      }

      try {
        const res = await fetch("/api/admin/check-user", { credentials: "include" })
        const payload = await res.json().catch(() => ({}))
        const isUserAdmin = Boolean(res.ok && payload?.isAdmin)
        setIsAdmin(isUserAdmin)

        if (!isUserAdmin) {
          router.push("/dashboard")
          return
        }

        void fetchUsers()
      } catch (error) {
        console.error("Error checking admin status:", error)
        router.push("/dashboard")
      } finally {
        setIsLoading(false)
      }
    }

    checkAdminStatus()
  }, [user, router, session, sessionStatus])

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase()
    if (!q) return users
    return users.filter(
      (entry) =>
        entry.email.toLowerCase().includes(q) ||
        (entry.full_name || "").toLowerCase().includes(q),
    )
  }, [users, userSearch])

  const totalUserPages = Math.max(1, Math.ceil(filteredUsers.length / USER_PAGE_SIZE))

  const paginatedUsers = useMemo(() => {
    const safePage = Math.min(userListPage, totalUserPages)
    const start = (safePage - 1) * USER_PAGE_SIZE
    return filteredUsers.slice(start, start + USER_PAGE_SIZE)
  }, [filteredUsers, userListPage, totalUserPages])

  useEffect(() => {
    setUserListPage(1)
  }, [userSearch])

  useEffect(() => {
    if (userListPage > totalUserPages) {
      setUserListPage(totalUserPages)
    }
  }, [userListPage, totalUserPages])

  const fetchUsers = async () => {
    setUsersLoading(true)
    setUsersError(null)
    try {
      const res = await fetch("/api/admin/users", { credentials: "include" })
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}))
        console.error("Error fetching users:", payload)
        setUsersError(payload?.error || "Failed to fetch users")
        toast({
          title: "Error",
          description: payload?.error || "Failed to fetch users",
          variant: "destructive",
        })
        return
      }
      const usersData = await res.json()
      setUsers(Array.isArray(usersData) ? usersData : [])
    } catch (error) {
      console.error('Error fetching users:', error)
      setUsersError("Failed to fetch users")
    } finally {
      setUsersLoading(false)
    }
  }

  const fetchUserDetails = async (userId: string) => {
    try {
      const response = await fetch(`/api/admin/get-user-details?userId=${userId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch user details')
      }

      setSelectedUser(data.user)
      setUserSubscription(data.subscription)
      setUserBalance(data.balance)
    } catch (error: any) {
      console.error('Error fetching user details:', error)
      toast({
        title: "Error",
        description: error.message || "Failed to fetch user details",
        variant: "destructive",
      })
    }
  }

  const handleUserSelect = async (userId: string) => {
    setSelectedUserId(userId)
    
    if (userId) {
      await fetchUserDetails(userId)
    } else {
      setSelectedUser(null)
      setUserSubscription(null)
      setUserBalance(null)
    }
  }

  const updateSubscription = async () => {
    if (!selectedUserId || !newTier || !stripeSubscriptionId) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      })
      return
    }

    setIsUpdating(true)

    try {
      const response = await fetch('/api/admin/update-subscription', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: selectedUserId,
          tier: newTier,
          stripeSubscriptionId: stripeSubscriptionId,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to update subscription')
      }

      toast({
        title: "Success",
        description: "Subscription updated successfully",
      })

      // Refresh user details
      await fetchUserDetails(selectedUserId)
      
      // Reset form
      setNewTier("")
      setStripeSubscriptionId("")
    } catch (error: any) {
      console.error('Error updating subscription:', error)
      toast({
        title: "Error",
        description: error.message || "Failed to update subscription",
        variant: "destructive",
      })
    } finally {
      setIsUpdating(false)
    }
  }

  const updateTokenBalance = async () => {
    if (!selectedUserId || !newTokenBalance) {
      toast({
        title: "Error",
        description: "Please enter a token balance",
        variant: "destructive",
      })
      return
    }

    const balance = parseInt(newTokenBalance)
    if (isNaN(balance) || balance < 0) {
      toast({
        title: "Error",
        description: "Please enter a valid positive number",
        variant: "destructive",
      })
      return
    }

    setIsUpdating(true)

    try {
      const response = await fetch('/api/admin/update-token-balance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: selectedUserId,
          balance: balance,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to update token balance')
      }

      toast({
        title: "Success",
        description: data.emailSent
          ? "Token balance updated and the user was emailed."
          : "Token balance updated successfully.",
      })

      // Refresh user details
      await fetchUserDetails(selectedUserId)
      
      // Reset form
      setNewTokenBalance("")
    } catch (error: any) {
      console.error('Error updating token balance:', error)
      toast({
        title: "Error",
        description: error.message || "Failed to update token balance",
        variant: "destructive",
      })
    } finally {
      setIsUpdating(false)
    }
  }

  const sendBulkTokens = async () => {
    if (!bulkTokens || !bulkMessage) {
      toast({
        title: "Error",
        description: "Please fill in all fields",
        variant: "destructive",
      })
      return
    }

    const tokens = parseInt(bulkTokens)
    if (isNaN(tokens) || tokens <= 0) {
      toast({
        title: "Error",
        description: "Please enter a valid positive number of tokens",
        variant: "destructive",
      })
      return
    }

    setIsSendingBulk(true)

    try {
      const response = await fetch('/api/admin/send-bulk-tokens', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tokens: tokens,
          message: bulkMessage,
          action: 'add', // Explicitly set action to add
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to send bulk tokens')
      }

      toast({
        title: "Success",
        description: `Sent ${tokens} tokens to ${data.updatedCount} users. ${data.emailSentCount} email notifications sent.`,
      })

      // Reset form
      setBulkTokens("")
      setBulkMessage("")
    } catch (error: any) {
      console.error('Error sending bulk tokens:', error)
      toast({
        title: "Error",
        description: error.message || "Failed to send bulk tokens",
        variant: "destructive",
      })
    } finally {
      setIsSendingBulk(false)
    }
  }

  const deductBulkTokens = async () => {
    if (!bulkTokens || !bulkMessage) {
      toast({
        title: "Error",
        description: "Please fill in all fields",
        variant: "destructive",
      })
      return
    }

    const tokens = parseInt(bulkTokens)
    if (isNaN(tokens) || tokens <= 0) {
      toast({
        title: "Error",
        description: "Please enter a valid positive number of tokens",
        variant: "destructive",
      })
      return
    }

    setIsSendingBulk(true)

    try {
      const response = await fetch('/api/admin/send-bulk-tokens', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tokens: tokens,
          message: bulkMessage,
          action: 'deduct', // Set action to deduct
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to deduct bulk tokens')
      }

      toast({
        title: "Success",
        description: `Deducted ${tokens} tokens from ${data.updatedCount} users.`,
      })

      // Reset form
      setBulkTokens("")
      setBulkMessage("")
    } catch (error: any) {
      console.error('Error deducting bulk tokens:', error)
      toast({
        title: "Error",
        description: error.message || "Failed to deduct bulk tokens",
        variant: "destructive",
      })
    } finally {
      setIsSendingBulk(false)
    }
  }

  if (isLoading) {
    return <TablePageSkeleton />
  }

  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Alert className="max-w-md">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            You don't have permission to access this page.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <PageHeader title="Manage Users" description="Search users, update plans, and review token balances." />

      <Tabs defaultValue="user-management" className="space-y-6">
        <TabsList className="flex h-auto w-full justify-start gap-1 overflow-x-auto p-1">
          <TabsTrigger value="user-management" className="shrink-0">User Management</TabsTrigger>
          <TabsTrigger value="bulk-operations" className="shrink-0">Bulk Operations</TabsTrigger>
          <TabsTrigger value="test-notifications" className="shrink-0">Test Notifications</TabsTrigger>
        </TabsList>

        <TabsContent value="user-management" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <User className="h-5 w-5" />
                <span>Select User</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <Field id="user-search" label="Search users">
                  <Input
                    placeholder="Filter by email or name..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                  />
                </Field>
                <div className="space-y-3">
                  <Label id="user-list-label">Choose a user to manage</Label>
                  {usersError ? (
                    <ErrorState title="Could not load users" description={usersError} onRetry={() => void fetchUsers()} />
                  ) : usersLoading ? (
                    <div className="space-y-2" aria-busy="true" aria-labelledby="user-list-label">
                      {Array.from({ length: 6 }).map((_, index) => (
                        <Skeleton key={index} className="h-10 w-full rounded-md" />
                      ))}
                    </div>
                  ) : filteredUsers.length === 0 ? (
                    <EmptyState
                      title={users.length === 0 ? "No users found" : "No users match your search"}
                      description={
                        users.length === 0
                          ? "Refresh the page or check admin API access."
                          : "Clear the search to see every account."
                      }
                      action={
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            if (users.length === 0) void fetchUsers()
                            else setUserSearch("")
                          }}
                        >
                          {users.length === 0 ? "Refresh users" : "Clear search"}
                        </Button>
                      }
                    />
                  ) : (
                    <>
                      <div className="rounded-lg border border-border">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Email</TableHead>
                              <TableHead>Name</TableHead>
                              <TableHead className="hidden sm:table-cell">Joined</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {paginatedUsers.map((entry) => {
                              const isSelected = entry.id === selectedUserId
                              return (
                                <TableRow
                                  key={entry.id}
                                  data-state={isSelected ? "selected" : undefined}
                                  className="cursor-pointer"
                                  onClick={() => handleUserSelect(entry.id)}
                                >
                                  <TableCell className="font-medium">{entry.email}</TableCell>
                                  <TableCell>
                                    {entry.full_name ? (
                                      <Badge variant="secondary">{entry.full_name}</Badge>
                                    ) : (
                                      <span className="text-muted-foreground text-sm">—</span>
                                    )}
                                  </TableCell>
                                  <TableCell className="hidden text-muted-foreground text-sm sm:table-cell">
                                    {new Date(entry.created_at).toLocaleDateString()}
                                  </TableCell>
                                </TableRow>
                              )
                            })}
                          </TableBody>
                        </Table>
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs text-muted-foreground">
                          Showing {(userListPage - 1) * USER_PAGE_SIZE + 1}–
                          {Math.min(userListPage * USER_PAGE_SIZE, filteredUsers.length)} of{" "}
                          {filteredUsers.length} user{filteredUsers.length === 1 ? "" : "s"}
                          {userSearch.trim() ? " (filtered)" : ""}
                        </p>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={userListPage <= 1}
                            onClick={() => setUserListPage((page) => Math.max(1, page - 1))}
                          >
                            <ChevronLeft className="h-4 w-4" />
                            Previous
                          </Button>
                          <span className="text-xs text-muted-foreground">
                            Page {userListPage} of {totalUserPages}
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={userListPage >= totalUserPages}
                            onClick={() =>
                              setUserListPage((page) => Math.min(totalUserPages, page + 1))
                            }
                          >
                            Next
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      <div className="sm:hidden">
                        <Label htmlFor="user-select-mobile" className="sr-only">
                          Quick select user
                        </Label>
                        <Select value={selectedUserId || undefined} onValueChange={handleUserSelect}>
                          <SelectTrigger id="user-select-mobile">
                            <SelectValue placeholder="Or pick from list..." />
                          </SelectTrigger>
                          <SelectContent>
                            {filteredUsers.slice(0, 200).map((entry) => (
                              <SelectItem key={entry.id} value={entry.id}>
                                {entry.email}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </>
                  )}
                  {!usersLoading ? (
                    <p className="text-xs text-muted-foreground">
                      {users.length} user{users.length === 1 ? "" : "s"} loaded total
                    </p>
                  ) : null}
                </div>

                {selectedUser && (
                  <div className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-muted/40 p-4 md:grid-cols-2">
                    <div>
                      <h3 className="font-semibold text-sm text-muted-foreground">User Info</h3>
                      <p className="text-sm"><strong>Email:</strong> {selectedUser.email}</p>
                      <p className="text-sm"><strong>Name:</strong> {selectedUser.full_name || 'Not provided'}</p>
                      <p className="text-sm"><strong>Joined:</strong> {new Date(selectedUser.created_at).toLocaleDateString()}</p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-sm text-muted-foreground">Current Status</h3>
                      <p className="text-sm">
                        <strong>Plan:</strong> 
                        <Badge variant={userSubscription?.tier === 'pro' ? 'default' : 'secondary'} className="ml-2">
                          {userSubscription?.tier || 'free'}
                        </Badge>
                      </p>
                      <p className="text-sm">
                        <strong>Tokens:</strong> 
                        <Badge variant="outline" className="ml-2">
                          {userBalance?.balance || 0}
                        </Badge>
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {selectedUser && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Subscription Management */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Crown className="h-5 w-5" />
                    <span>Update Subscription</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Field id="tier" label="New tier">
                    <Select value={newTier} onValueChange={setNewTier}>
                      <SelectTrigger id="tier">
                        <SelectValue placeholder="Select tier..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="free">Free</SelectItem>
                        <SelectItem value="pro">Pro</SelectItem>
                        <SelectItem value="enterprise">Enterprise</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field
                    id="stripe-id"
                    label="Stripe subscription ID"
                    required
                    helper="Required for subscription updates. Must be a valid Stripe subscription ID."
                  >
                    <Input
                      placeholder="sub_..."
                      value={stripeSubscriptionId}
                      onChange={(e) => setStripeSubscriptionId(e.target.value)}
                    />
                  </Field>

                  <Button 
                    onClick={() => setPendingBulk("subscription")} 
                    disabled={!newTier || !stripeSubscriptionId}
                    loading={isUpdating}
                    className="w-full"
                  >
                    <CreditCard className="h-4 w-4 mr-2" />
                    Update Subscription
                  </Button>
                </CardContent>
              </Card>

              {/* Token Balance Management */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Coins className="h-5 w-5" />
                    <span>Update Token Balance</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Field
                    id="token-balance"
                    label="New token balance"
                    helper={`Current balance: ${userBalance?.balance || 0} tokens`}
                  >
                    <Input
                      type="number"
                      placeholder="1000"
                      value={newTokenBalance}
                      onChange={(e) => setNewTokenBalance(e.target.value)}
                    />
                  </Field>

                  <Button 
                    onClick={() => setPendingBulk("balance")} 
                    disabled={isUpdating || !newTokenBalance}
                    loading={isUpdating}
                    className="w-full"
                  >
                    <Coins className="h-4 w-4 mr-2" />
                    {isUpdating ? "Updating..." : "Update Balance"}
                  </Button>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        <TabsContent value="bulk-operations" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Gift className="h-5 w-5" />
                <span>Send Complimentary Tokens</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert>
                <Gift className="h-4 w-4" />
                <AlertDescription>
                  This will send complimentary tokens to all active users and notify them via email using Zoho SMTP. Use this feature sparingly for special occasions or promotions.
                </AlertDescription>
              </Alert>
       
              <div>
                <Label htmlFor="bulk-tokens">Number of Tokens</Label>
                <Input
                  id="bulk-tokens"
                  type="number"
                  placeholder="100"
                  value={bulkTokens}
                  onChange={(e) => setBulkTokens(e.target.value)}
                />
              </div>
       
              <div>
                <Label htmlFor="bulk-message">Message (Optional)</Label>
                <Textarea
                  id="bulk-message"
                  placeholder="Happy holidays! Here are some complimentary tokens..."
                  value={bulkMessage}
                  onChange={(e) => setBulkMessage(e.target.value)}
                  rows={4}
                />
                <div className="mt-2 space-y-2">
                  <p className="text-xs text-muted-foreground">
                    This message will be included in the email notification sent to all users.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setBulkMessage("Happy holidays! 🎉 We're excited to share some complimentary tokens with you as a special gift. Enjoy creating amazing events and connecting with your contacts!")}
                    >
                      Holiday Message
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setBulkMessage("Thank you for being part of the Sunrise community! 🌅 We're sending you some complimentary tokens as a token of our appreciation. Keep creating amazing events!")}
                    >
                      Appreciation Message
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setBulkMessage("Special promotion alert! 🎁 We've added complimentary tokens to your account. Use them to reach more contacts and grow your events!")}
                    >
                      Promotion Message
                    </Button>
                  </div>
                </div>
              </div>
       
              <Button 
                onClick={() => setPendingBulk("add")} 
                disabled={isSendingBulk || !bulkTokens}
                loading={isSendingBulk}
                className="w-full"
                variant="outline"
              >
                <Gift className="h-4 w-4 mr-2" />
                {isSendingBulk ? "Sending Tokens & Emails..." : "Send to All Users"}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Coins className="h-5 w-5 text-red-500" />
                <span>Deduct Tokens</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  This will deduct tokens from all users. Use this feature carefully, especially to correct previous bulk token distributions that had issues.
                </AlertDescription>
              </Alert>
       
              <div>
                <Label htmlFor="deduct-tokens">Number of Tokens to Deduct</Label>
                <Input
                  id="deduct-tokens"
                  type="number"
                  placeholder="10"
                  value={bulkTokens}
                  onChange={(e) => setBulkTokens(e.target.value)}
                />
              </div>
       
              <div>
                <Label htmlFor="deduct-message">Reason (Optional)</Label>
                <Textarea
                  id="deduct-message"
                  placeholder="Correcting previous bulk distribution..."
                  value={bulkMessage}
                  onChange={(e) => setBulkMessage(e.target.value)}
                  rows={4}
                />
                <div className="mt-2 space-y-2">
                  <p className="text-xs text-muted-foreground">
                    This message will be recorded in the transaction history.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setBulkMessage("Correcting previous bulk token distribution that was sent without proper email notifications.")}
                    >
                      Correction Message
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setBulkMessage("Removing tokens from previous bulk distribution due to technical issues.")}
                    >
                      Technical Issue Message
                    </Button>
                  </div>
                </div>
              </div>
       
              <Button 
                onClick={() => setPendingBulk("deduct")} 
                disabled={isSendingBulk || !bulkTokens}
                loading={isSendingBulk}
                className="w-full"
                variant="destructive"
              >
                <Coins className="h-4 w-4 mr-2" />
                {isSendingBulk ? "Deducting Tokens..." : "Deduct from All Users"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="test-notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <BellRing className="h-5 w-5" />
                <span>Send test notifications</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <Alert>
                <BellRing className="h-4 w-4" />
                <AlertDescription>
                  Send a branded test message to selected users over email, web push, in-app
                  notifications, Discord, and Slack (when those channels are configured for the user).
                </AlertDescription>
              </Alert>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label>Recipients</Label>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setNotifyUserIds(users.map((u) => u.id))}
                    >
                      Select all
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setNotifyUserIds([])}
                    >
                      Clear
                    </Button>
                  </div>
                </div>
                <div className="max-h-64 overflow-y-auto rounded-lg border border-border p-3 space-y-2">
                  {users.map((u) => {
                    const checked = notifyUserIds.includes(u.id)
                    return (
                      <label
                        key={u.id}
                        className="flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-muted/50 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-primary"
                          checked={checked}
                          onChange={() => toggleNotifyUser(u.id)}
                        />
                        <span className="text-sm flex-1 truncate">{u.email}</span>
                        {u.full_name ? (
                          <Badge variant="secondary" className="shrink-0">
                            {u.full_name}
                          </Badge>
                        ) : null}
                      </label>
                    )
                  })}
                </div>
                <p className="text-xs text-muted-foreground">
                  {notifyUserIds.length} user{notifyUserIds.length === 1 ? "" : "s"} selected
                </p>
              </div>

              <div className="space-y-2">
                <Label>Channels</Label>
                <div className="flex flex-wrap gap-3">
                  {NOTIFY_CHANNELS.map((channel) => {
                    const checked = notifyChannels.includes(channel.id)
                    return (
                      <label
                        key={channel.id}
                        className="flex items-center gap-2 rounded-md border border-border px-3 py-2 cursor-pointer hover:bg-muted/40"
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-primary"
                          checked={checked}
                          onChange={() => toggleNotifyChannel(channel.id)}
                        />
                        <span className="text-sm">{channel.label}</span>
                      </label>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="notify-title">Title</Label>
                <Input
                  id="notify-title"
                  value={notifyTitle}
                  onChange={(e) => setNotifyTitle(e.target.value)}
                  placeholder="Test notification"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="notify-message">Message</Label>
                <Textarea
                  id="notify-message"
                  value={notifyMessage}
                  onChange={(e) => setNotifyMessage(e.target.value)}
                  rows={4}
                  placeholder="This is a test notification from the admin console."
                />
              </div>

              {notifyResults ? (
                <Alert>
                  <AlertDescription>
                    <p>{notifyResults}</p>
                    {notifyDetails.length > 0 ? (
                      <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-xs text-muted-foreground">
                        {notifyDetails.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    ) : null}
                  </AlertDescription>
                </Alert>
              ) : null}

              <Button
                onClick={sendTestNotifications}
                disabled={
                  isSendingNotify ||
                  notifyUserIds.length === 0 ||
                  notifyChannels.length === 0 ||
                  !notifyTitle.trim() ||
                  !notifyMessage.trim()
                }
                className="w-full"
                loading={isSendingNotify}
              >
                <BellRing className="h-4 w-4 mr-2" />
                {isSendingNotify ? "Sending test notifications..." : "Send test to selected users"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      <ConfirmDialog
        open={pendingBulk !== null}
        onOpenChange={(open) => {
          if (!open && !isSendingBulk && !isUpdating) setPendingBulk(null)
        }}
        title={
          pendingBulk === "deduct"
            ? "Deduct tokens from all users?"
            : pendingBulk === "add"
              ? "Send tokens to all users?"
              : pendingBulk === "subscription"
                ? "Update this user's subscription?"
                : "Update this user's token balance?"
        }
        description={
          pendingBulk === "deduct"
            ? `This will deduct ${bulkTokens || "0"} tokens from every user.`
            : pendingBulk === "add"
              ? `This will add ${bulkTokens || "0"} tokens to every user.`
              : pendingBulk === "subscription"
                ? `This will set the selected user's tier to ${newTier || "the chosen plan"}.`
                : `This will set the selected user's balance to ${newTokenBalance || "0"} tokens.`
        }
        confirmLabel={pendingBulk === "deduct" ? "Deduct tokens" : "Confirm"}
        destructive={pendingBulk === "deduct"}
        costly={pendingBulk === "add" || pendingBulk === "balance" || pendingBulk === "subscription"}
        loading={isSendingBulk || isUpdating}
        onConfirm={async () => {
          if (pendingBulk === "add") await sendBulkTokens()
          if (pendingBulk === "deduct") await deductBulkTokens()
          if (pendingBulk === "balance") await updateTokenBalance()
          if (pendingBulk === "subscription") await updateSubscription()
          setPendingBulk(null)
        }}
      />
    </div>
  )
} 