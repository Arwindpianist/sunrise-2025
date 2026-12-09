"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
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
} from "lucide-react"
import { useSupabase } from "@/components/providers/supabase-provider"
import { useSession } from "next-auth/react"
import { toast } from "@/components/ui/use-toast"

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

export default function ManageUsersPage() {
  const router = useRouter()
  const { data: session, status: sessionStatus } = useSession()
  const { user } = useSupabase()
  const [isAdmin, setIsAdmin] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [users, setUsers] = useState<User[]>([])
  const [selectedUserId, setSelectedUserId] = useState<string>("")
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [userSubscription, setUserSubscription] = useState<UserSubscription | null>(null)
  const [userBalance, setUserBalance] = useState<UserBalance | null>(null)
  const [isUpdating, setIsUpdating] = useState(false)
  const [bulkTokens, setBulkTokens] = useState("")
  const [bulkMessage, setBulkMessage] = useState("")
  const [isSendingBulk, setIsSendingBulk] = useState(false)

  // Form states for subscription update
  const [newTier, setNewTier] = useState("")
  const [stripeSubscriptionId, setStripeSubscriptionId] = useState("")
  const [newTokenBalance, setNewTokenBalance] = useState("")
  const [userSearch, setUserSearch] = useState("")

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

        await fetchUsers()
      } catch (error) {
        console.error("Error checking admin status:", error)
        router.push("/dashboard")
      } finally {
        setIsLoading(false)
      }
    }

    checkAdminStatus()
  }, [user, router, session, sessionStatus])

  const fetchUsers = async () => {
    try {
      const res = await fetch("/api/admin/users", { credentials: "include" })
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}))
        console.error("Error fetching users:", payload)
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
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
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
      <div className="flex items-center space-x-2">
        <Users className="h-8 w-8 text-primary" />
        <h1 className="text-3xl font-bold">Manage Users</h1>
      </div>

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
                <div className="space-y-2">
                  <Label htmlFor="user-search">Search users</Label>
                  <Input
                    id="user-search"
                    placeholder="Filter by email or name..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="user-select">Choose a user to manage</Label>
                  {users.length === 0 ? (
                    <p className="mt-2 text-sm text-muted-foreground">
                      No users loaded yet. Refresh the page or check admin API access.
                    </p>
                  ) : (
                    <Select value={selectedUserId || undefined} onValueChange={handleUserSelect}>
                      <SelectTrigger id="user-select">
                        <SelectValue placeholder="Select a user..." />
                      </SelectTrigger>
                      <SelectContent>
                        {users
                          .filter((user) => {
                            const q = userSearch.trim().toLowerCase()
                            if (!q) return true
                            return (
                              user.email.toLowerCase().includes(q) ||
                              (user.full_name || "").toLowerCase().includes(q)
                            )
                          })
                          .slice(0, 200)
                          .map((user) => (
                            <SelectItem key={user.id} value={user.id}>
                              <div className="flex items-center space-x-2">
                                <span>{user.email}</span>
                                {user.full_name && (
                                  <Badge variant="secondary">{user.full_name}</Badge>
                                )}
                              </div>
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  )}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {users.length} user{users.length === 1 ? "" : "s"} available
                    {userSearch.trim() ? " (filtered)" : ""}
                  </p>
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
                  <div>
                    <Label htmlFor="tier">New Tier</Label>
                    <Select value={newTier} onValueChange={setNewTier}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select tier..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="free">Free</SelectItem>
                        <SelectItem value="pro">Pro</SelectItem>
                        <SelectItem value="enterprise">Enterprise</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="stripe-id">Stripe Subscription ID *</Label>
                    <Input
                      id="stripe-id"
                      placeholder="sub_..."
                      value={stripeSubscriptionId}
                      onChange={(e) => setStripeSubscriptionId(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Required for subscription updates. Must be a valid Stripe subscription ID.
                    </p>
                  </div>

                  <Button 
                    onClick={updateSubscription} 
                    disabled={isUpdating || !newTier || !stripeSubscriptionId}
                    className="w-full"
                  >
                    {isUpdating ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Updating...
                      </>
                    ) : (
                      <>
                        <CreditCard className="h-4 w-4 mr-2" />
                        Update Subscription
                      </>
                    )}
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
                  <div>
                    <Label htmlFor="token-balance">New Token Balance</Label>
                    <Input
                      id="token-balance"
                      type="number"
                      placeholder="1000"
                      value={newTokenBalance}
                      onChange={(e) => setNewTokenBalance(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Current balance: {userBalance?.balance || 0} tokens
                    </p>
                  </div>

                  <Button 
                    onClick={updateTokenBalance} 
                    disabled={isUpdating || !newTokenBalance}
                    className="w-full"
                  >
                    {isUpdating ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Updating...
                      </>
                    ) : (
                      <>
                        <Coins className="h-4 w-4 mr-2" />
                        Update Balance
                      </>
                    )}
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
                onClick={sendBulkTokens} 
                disabled={isSendingBulk || !bulkTokens}
                className="w-full"
                variant="outline"
              >
                {isSendingBulk ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Sending Tokens & Emails...
                  </>
                ) : (
                  <>
                    <Gift className="h-4 w-4 mr-2" />
                    Send to All Users
                  </>
                )}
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
                onClick={deductBulkTokens} 
                disabled={isSendingBulk || !bulkTokens}
                className="w-full"
                variant="destructive"
              >
                {isSendingBulk ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Deducting Tokens...
                  </>
                ) : (
                  <>
                    <Coins className="h-4 w-4 mr-2" />
                    Deduct from All Users
                  </>
                )}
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
              >
                {isSendingNotify ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Sending test notifications...
                  </>
                ) : (
                  <>
                    <BellRing className="h-4 w-4 mr-2" />
                    Send test to selected users
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
} 