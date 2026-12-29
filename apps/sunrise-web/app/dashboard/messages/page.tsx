"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useSupabase } from "@/components/providers/supabase-provider"
import { useSubscription } from "@/components/providers/subscription-provider"
import { SUBSCRIPTION_FEATURES } from "@/lib/subscription"
import { PageHeader } from "@/components/ui/page-header"
import { EmptyState } from "@/components/ui/empty-state"
import { TablePageSkeleton } from "@/components/ui/page-skeleton"
import { ErrorState } from "@/components/ui/error-state"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { toast } from "@/components/ui/use-toast"
import { useBrand } from "@repo/ui/brand-provider"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Mail, 
  Send, 
  TrendingUp, 
  Calendar, 
  Users, 
  CheckCircle, 
  AlertCircle, 
  Clock,
  RefreshCw,
  Eye,
  BarChart3,
  MessageSquare,
  MessageCircle,
  DollarSign
} from "lucide-react"
import { CHANNEL_LABELS, channelRate } from "@/lib/channel-rates"

const PHONE_CHANNELS = ["whatsapp", "sms"] as const
type PhoneStats = Partial<Record<(typeof PHONE_CHANNELS)[number], { total: number; sent: number; failed: number }>>
interface Message {
  id: string
  event_id: string
  event_title: string
  channel: 'email' | 'telegram' | 'whatsapp' | 'sms' | 'discord' | 'slack'
  status: 'sent' | 'delivered' | 'failed' | 'pending'
  recipient_count: number
  sent_at: string
  tokens_used: number
  cost: number
}

interface EventMessage {
  event_id: string
  event_title: string
  sent_at: string
  email_recipients: number
  telegram_recipients: number
  discord_recipients: number
  slack_recipients: number
  email_status: {
    sent: number
    delivered: number
    failed: number
    pending: number
  }
  telegram_status: {
    sent: number
    delivered: number
    failed: number
    pending: number
  }
  discord_status: {
    sent: number
    delivered: number
    failed: number
    pending: number
  }
  slack_status: {
    sent: number
    delivered: number
    failed: number
    pending: number
  }
  phone?: PhoneStats
  total_recipients: number
  total_tokens: number
  total_cost: number
}

interface MessageStats {
  totalMessages: number
  totalRecipients: number
  totalTokens: number
  totalSavings: number
  byChannel: {
    email: { count: number; recipients: number; tokens: number }
    telegram: { count: number; recipients: number; tokens: number }
    whatsapp: { count: number; recipients: number; tokens: number }
    sms: { count: number; recipients: number; tokens: number }
    discord: { count: number; recipients: number; tokens: number }
    slack: { count: number; recipients: number; tokens: number }
  }
  byStatus: {
    sent: number
    delivered: number
    failed: number
    pending: number
  }
}

export default function MessagesPage() {
  const router = useRouter()
  const { user } = useSupabase()
  const isSunset = useBrand() === "sunset"
  const [mounted, setMounted] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [eventMessages, setEventMessages] = useState<EventMessage[]>([])
  const [stats, setStats] = useState<MessageStats>({
    totalMessages: 0,
    totalRecipients: 0,
    totalTokens: 0,
    totalSavings: 0,
    byChannel: {
      email: { count: 0, recipients: 0, tokens: 0 },
      telegram: { count: 0, recipients: 0, tokens: 0 },
      whatsapp: { count: 0, recipients: 0, tokens: 0 },
      sms: { count: 0, recipients: 0, tokens: 0 },
      discord: { count: 0, recipients: 0, tokens: 0 },
      slack: { count: 0, recipients: 0, tokens: 0 }
    },
    byStatus: {
      sent: 0,
      delivered: 0,
      failed: 0,
      pending: 0
    }
  })
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [resending, setResending] = useState<string | null>(null)
  const [pendingResendId, setPendingResendId] = useState<string | null>(null)
  const { subscription } = useSubscription()
  const tokenPrice =
    subscription?.features?.tokenPrice ??
    SUBSCRIPTION_FEATURES[subscription?.tier ?? "free"]?.tokenPrice ??
    SUBSCRIPTION_FEATURES.free.tokenPrice

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!user) {
      router.push('/login')
    } else {
      fetchMessages()
    }
  }, [user, router, tokenPrice])

  const fetchMessages = async () => {
    try {
      setLoading(true)
      setLoadError(null)

      const res = await fetch("/api/dashboard/messages", { credentials: "include" })
      if (res.status === 401) {
        router.push("/login")
        return
      }
      if (!res.ok) {
        throw new Error("Failed to load message data")
      }

      const payload = await res.json()
      const userEvents = (payload.userEvents || []) as { id: string; title: string }[]
      const emailLogs = (payload.emailLogs || []) as Record<string, unknown>[]
      const telegramLogs = (payload.telegramLogs || []) as Record<string, unknown>[]
      const discordLogs = (payload.discordLogs || []) as Record<string, unknown>[]
      const slackLogs = (payload.slackLogs || []) as Record<string, unknown>[]

      if (!userEvents.length) {
        setMessages([])
        setEventMessages([])
        calculateStats([])
        return
      }

      const eventMap = new Map(userEvents.map((e) => [e.id, e.title]))

      // Process email logs into messages - each log entry represents one recipient
      const emailMessages: Message[] = emailLogs.map((log) => ({
        id: log.id as string,
        event_id: log.event_id as string,
        event_title: eventMap.get(log.event_id as string) || "Unknown Event",
        channel: 'email' as const,
        status: log.status as 'sent' | 'delivered' | 'failed' | 'pending',
        recipient_count: 1, // Each log entry = 1 recipient
        sent_at: String(log.sent_at ?? ""),
        tokens_used: 1, // 1 token per email
        cost: tokenPrice,
      }))

      // Process telegram logs into messages - each log entry represents one recipient
      const telegramMessages: Message[] = telegramLogs.map((log) => ({
        id: log.id as string,
        event_id: log.event_id as string,
        event_title: eventMap.get(log.event_id as string) || "Unknown Event",
        channel: 'telegram' as const,
        status: log.status as 'sent' | 'delivered' | 'failed' | 'pending',
        recipient_count: 1, // Each log entry = 1 recipient
        sent_at: String(log.sent_at ?? ""),
        tokens_used: 1, // 1 token per telegram message
        cost: tokenPrice,
      }))

      // Process discord logs - webhook messages (not per contact)
      const discordMessages: Message[] = discordLogs.map((log) => ({
        id: log.id as string,
        event_id: 'webhook', // Discord doesn't have event_id
        event_title: 'Discord Webhook',
        channel: 'discord' as const,
        status: log.status as 'sent' | 'delivered' | 'failed' | 'pending',
        recipient_count: 1, // Webhook message to one channel
        sent_at: String(log.created_at ?? ""),
        tokens_used: 1, // 1 token per webhook message
        cost: tokenPrice,
      }))

      // Process slack logs - webhook messages (not per contact)
      const slackMessages: Message[] = slackLogs.map((log) => ({
        id: log.id as string,
        event_id: 'webhook', // Slack doesn't have event_id
        event_title: 'Slack Webhook',
        channel: 'slack' as const,
        status: log.status as 'sent' | 'delivered' | 'failed' | 'pending',
        recipient_count: 1, // Webhook message to one channel
        sent_at: String(log.created_at ?? ""),
        tokens_used: 1, // 1 token per webhook message
        cost: tokenPrice,
      }))

      const phoneMessages: Message[] = PHONE_CHANNELS.flatMap((channel) =>
        ((payload[`${channel}Logs`] || []) as Record<string, unknown>[]).map((log) => {
          const tokens = log.status === 'sent' || log.status === 'delivered'
            ? Number(log.segments || 1) * channelRate(channel, subscription?.tier)
            : 0
          return {
            id: log.id as string,
            event_id: log.event_id as string,
            event_title: eventMap.get(log.event_id as string) || "Unknown Event",
            channel,
            status: log.status as Message['status'],
            recipient_count: 1,
            sent_at: String(log.sent_at ?? ""),
            tokens_used: tokens,
            cost: tokens * tokenPrice,
          }
        }),
      )

      // Combine all messages and sort by sent_at
      const allMessages = [...phoneMessages, ...emailMessages, ...telegramMessages, ...discordMessages, ...slackMessages]
        .sort((a, b) => new Date(b.sent_at).getTime() - new Date(a.sent_at).getTime())

      setMessages(allMessages)
      
      // Group messages by event (for event-based messages) and by channel (for webhook messages)
      const eventMessageMap = new Map<string, EventMessage>()
      const webhookMessages: EventMessage[] = []
      
      allMessages.forEach(message => {
        if (message.event_id === 'webhook') {
          // Handle webhook messages separately
          const webhookMessage: EventMessage = {
            event_id: message.id,
            event_title: message.event_title,
            sent_at: message.sent_at,
            email_recipients: message.channel === 'email' ? message.recipient_count : 0,
            telegram_recipients: message.channel === 'telegram' ? message.recipient_count : 0,
            discord_recipients: message.channel === 'discord' ? message.recipient_count : 0,
            slack_recipients: message.channel === 'slack' ? message.recipient_count : 0,
            email_status: {
              sent: message.channel === 'email' && message.status === 'sent' ? 1 : 0,
              delivered: message.channel === 'email' && message.status === 'delivered' ? 1 : 0,
              failed: message.channel === 'email' && message.status === 'failed' ? 1 : 0,
              pending: message.channel === 'email' && message.status === 'pending' ? 1 : 0
            },
            telegram_status: {
              sent: message.channel === 'telegram' && message.status === 'sent' ? 1 : 0,
              delivered: message.channel === 'telegram' && message.status === 'delivered' ? 1 : 0,
              failed: message.channel === 'telegram' && message.status === 'failed' ? 1 : 0,
              pending: message.channel === 'telegram' && message.status === 'pending' ? 1 : 0
            },
            discord_status: {
              sent: message.channel === 'discord' && message.status === 'sent' ? 1 : 0,
              delivered: message.channel === 'discord' && message.status === 'delivered' ? 1 : 0,
              failed: message.channel === 'discord' && message.status === 'failed' ? 1 : 0,
              pending: message.channel === 'discord' && message.status === 'pending' ? 1 : 0
            },
            slack_status: {
              sent: message.channel === 'slack' && message.status === 'sent' ? 1 : 0,
              delivered: message.channel === 'slack' && message.status === 'delivered' ? 1 : 0,
              failed: message.channel === 'slack' && message.status === 'failed' ? 1 : 0,
              pending: message.channel === 'slack' && message.status === 'pending' ? 1 : 0
            },
            total_recipients: message.recipient_count,
            total_tokens: message.tokens_used,
            total_cost: message.cost
          }
          webhookMessages.push(webhookMessage)
        } else {
          // Handle event-based messages
          const eventId = message.event_id
          const existing = eventMessageMap.get(eventId)
          
          if (existing) {
            // Update existing event message
            if (message.channel === 'email') {
              existing.email_recipients += message.recipient_count
              existing.email_status[message.status]++
            } else if (message.channel === 'telegram') {
              existing.telegram_recipients += message.recipient_count
              existing.telegram_status[message.status]++
            } else if (message.channel === 'discord') {
              existing.discord_recipients += message.recipient_count
              existing.discord_status[message.status]++
            } else if (message.channel === 'slack') {
              existing.slack_recipients += message.recipient_count
              existing.slack_status[message.status]++
            }
            existing.total_recipients += message.recipient_count
            existing.total_tokens += message.tokens_used
            existing.total_cost += message.cost
          } else {
            // Create new event message
            const newEventMessage: EventMessage = {
              event_id: eventId,
              event_title: message.event_title,
              sent_at: message.sent_at,
              email_recipients: message.channel === 'email' ? message.recipient_count : 0,
              telegram_recipients: message.channel === 'telegram' ? message.recipient_count : 0,
              discord_recipients: message.channel === 'discord' ? message.recipient_count : 0,
              slack_recipients: message.channel === 'slack' ? message.recipient_count : 0,
              email_status: {
                sent: message.channel === 'email' && message.status === 'sent' ? 1 : 0,
                delivered: message.channel === 'email' && message.status === 'delivered' ? 1 : 0,
                failed: message.channel === 'email' && message.status === 'failed' ? 1 : 0,
                pending: message.channel === 'email' && message.status === 'pending' ? 1 : 0
              },
              telegram_status: {
                sent: message.channel === 'telegram' && message.status === 'sent' ? 1 : 0,
                delivered: message.channel === 'telegram' && message.status === 'delivered' ? 1 : 0,
                failed: message.channel === 'telegram' && message.status === 'failed' ? 1 : 0,
                pending: message.channel === 'telegram' && message.status === 'pending' ? 1 : 0
              },
              discord_status: {
                sent: message.channel === 'discord' && message.status === 'sent' ? 1 : 0,
                delivered: message.channel === 'discord' && message.status === 'delivered' ? 1 : 0,
                failed: message.channel === 'discord' && message.status === 'failed' ? 1 : 0,
                pending: message.channel === 'discord' && message.status === 'pending' ? 1 : 0
              },
              slack_status: {
                sent: message.channel === 'slack' && message.status === 'sent' ? 1 : 0,
                delivered: message.channel === 'slack' && message.status === 'delivered' ? 1 : 0,
                failed: message.channel === 'slack' && message.status === 'failed' ? 1 : 0,
                pending: message.channel === 'slack' && message.status === 'pending' ? 1 : 0
              },
              total_recipients: message.recipient_count,
              total_tokens: message.tokens_used,
              total_cost: message.cost
            }
            eventMessageMap.set(eventId, newEventMessage)
          }
        }
      })
      
      for (const m of phoneMessages) {
        const group = eventMessageMap.get(m.event_id)!
        group.phone ??= {}
        const s = (group.phone[m.channel as 'whatsapp' | 'sms'] ??= { total: 0, sent: 0, failed: 0 })
        s.total++
        if (m.status === 'failed') s.failed++
        else if (m.status !== 'pending') s.sent++
      }

      // Convert map to array and combine with webhook messages, then sort by sent_at
      const eventMessagesArray = [...Array.from(eventMessageMap.values()), ...webhookMessages]
        .sort((a, b) => new Date(b.sent_at).getTime() - new Date(a.sent_at).getTime())
      
      setEventMessages(eventMessagesArray)
      calculateStats(allMessages)
    } catch (error) {
      console.error('Error fetching messages:', error)
      setLoadError(error instanceof Error ? error.message : "Could not load messages")
    } finally {
      setLoading(false)
    }
  }

  const calculateStats = (messages: Message[]) => {
    // No invented "list price" savings — only show spend at the user's real plan rate.
    const stats: MessageStats = {
      totalMessages: messages.length,
      totalRecipients: messages.reduce((sum, m) => sum + m.recipient_count, 0),
      totalTokens: messages.reduce((sum, m) => sum + m.tokens_used, 0),
      totalSavings: 0,
      byChannel: {
        email: { count: 0, recipients: 0, tokens: 0 },
        telegram: { count: 0, recipients: 0, tokens: 0 },
        whatsapp: { count: 0, recipients: 0, tokens: 0 },
        sms: { count: 0, recipients: 0, tokens: 0 },
        discord: { count: 0, recipients: 0, tokens: 0 },
        slack: { count: 0, recipients: 0, tokens: 0 }
      },
      byStatus: {
        sent: 0,
        delivered: 0,
        failed: 0,
        pending: 0
      }
    }

    messages.forEach(message => {
      // Count by channel
      stats.byChannel[message.channel].count++
      stats.byChannel[message.channel].recipients += message.recipient_count
      stats.byChannel[message.channel].tokens += message.tokens_used

      // Count by status
      stats.byStatus[message.status]++
    })

    setStats(stats)
  }

  const handleResendEvent = async (eventId: string) => {
    try {
      setResending(eventId)
      
      // Check user balance first
      const balRes = await fetch("/api/user/wallet", { credentials: "include" })
      const balJson = balRes.ok ? await balRes.json() : { balance: 0 }
      const balance = typeof balJson.balance === "number" ? balJson.balance : 0

      if (balance < 1) {
        toast({
          title: "Not enough tokens",
          description: "Add tokens before you resend this message.",
          variant: "destructive",
        })
        return
      }

      // Navigate to event page with resend flag
      router.push(`/dashboard/events/${eventId}?resend=true`)
    } catch (error) {
      console.error('Error preparing resend:', error)
      toast({
        title: "Could not prepare resend",
        description: "Please try again.",
        variant: "destructive",
      })
    } finally {
      setResending(null)
    }
  }

  const getChannelIcon = (channel: string) => {
    switch (channel) {
      case 'email': return <Mail className="h-4 w-4" />
      case 'telegram': return <Send className="h-4 w-4" />
      case 'whatsapp': return <MessageCircle className="h-4 w-4" />
      case 'sms': return <TrendingUp className="h-4 w-4" />
      case 'discord': return <MessageSquare className="h-4 w-4" />
      case 'slack': return <MessageSquare className="h-4 w-4" />
      default: return <Mail className="h-4 w-4" />
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'delivered':
        return (
          <Badge className="border-transparent bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/15">
            Delivered
          </Badge>
        )
      case 'sent':
        return (
          <Badge className="border-transparent bg-sky-500/15 text-sky-600 hover:bg-sky-500/15">
            Sent
          </Badge>
        )
      case 'failed':
        return (
          <Badge className="border-transparent bg-red-500/15 text-red-600 hover:bg-red-500/15">
            Failed
          </Badge>
        )
      case 'pending':
        return (
          <Badge className="border-transparent bg-amber-500/15 text-amber-600 hover:bg-amber-500/15">
            Pending
          </Badge>
        )
      default:
        return <Badge className="bg-muted text-foreground">{status}</Badge>
    }
  }

  const getChannelColor = (channel: string) => {
    switch (channel) {
      case 'email': return 'text-blue-600'
      case 'telegram': return 'text-blue-500'
      case 'sms': return 'text-green-600'
      case 'discord': return 'text-indigo-600'
      case 'slack': return 'text-purple-600'
      default: return 'text-muted-foreground'
    }
  }

  if (!user || !mounted) {
    return <TablePageSkeleton />
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-card/20 to-background">
      <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <Card className="border border-border/80 bg-card shadow-lg">
            <CardContent className="pt-6 pb-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <PageHeader
                    className="mb-0"
                    title="Message Analytics"
                    description="View all messages sent across all channels with detailed analytics."
                  />
                </div>
                <Button
                  onClick={fetchMessages}
                  loading={loading}
                  variant="outline"
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Refresh
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Stats Overview */}
        <div className="grid gap-4 sm:gap-6 grid-cols-2 lg:grid-cols-4 mb-6 sm:mb-8">
          <Card className="border border-border/80 bg-card">
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center justify-between mb-2">
                <Send className="h-5 w-5 text-primary" />
                <TrendingUp className="h-4 w-4 text-green-500" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-primary">
                {stats.totalMessages}
              </p>
              <p className="text-sm text-muted-foreground mt-1">Total Messages</p>
            </CardContent>
          </Card>

          <Card className="border border-border/80 bg-card">
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center justify-between mb-2">
                <Users className="h-5 w-5 text-primary" />
                <TrendingUp className="h-4 w-4 text-green-500" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-primary">
                {stats.totalRecipients}
              </p>
              <p className="text-sm text-muted-foreground mt-1">Total Recipients</p>
            </CardContent>
          </Card>

          <Card className="border border-border/80 bg-card">
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center justify-between mb-2">
                <CheckCircle className="h-5 w-5 text-primary" />
                <TrendingUp className="h-4 w-4 text-green-500" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-primary">
                {stats.totalTokens}
              </p>
              <p className="text-sm text-muted-foreground mt-1">Tokens Used</p>
            </CardContent>
          </Card>

          <Card className="border border-border/80 bg-card">
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center justify-between mb-2">
                <DollarSign className="h-5 w-5 text-primary" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-primary">
                RM{(stats.totalTokens * tokenPrice).toFixed(2)}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                Est. spend at RM{tokenPrice.toFixed(2)}/token
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Channel Breakdown */}
        <div className="grid gap-6 sm:gap-8 grid-cols-1 md:grid-cols-2 xl:grid-cols-4 mb-6 sm:mb-8">
          <Card className="border border-border/80 bg-card shadow-lg">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-blue-600" />
                Email Messages
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Messages:</span>
                  <span className="font-semibold">{stats.byChannel.email.count}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Recipients:</span>
                  <span className="font-semibold">{stats.byChannel.email.recipients}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tokens:</span>
                  <span className="font-semibold">{stats.byChannel.email.tokens}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border/80 bg-card shadow-lg">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2">
                <Send className="h-5 w-5 text-blue-500" />
                Telegram Messages
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Messages:</span>
                  <span className="font-semibold">{stats.byChannel.telegram.count}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Recipients:</span>
                  <span className="font-semibold">{stats.byChannel.telegram.recipients}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tokens:</span>
                  <span className="font-semibold">{stats.byChannel.telegram.tokens}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border/80 bg-card shadow-lg">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2">
                <MessageCircle className="h-5 w-5 text-primary" />
                WhatsApp Messages
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {([["Messages", "count"], ["Recipients", "recipients"], ["Tokens", "tokens"]] as const).map(([label, key]) => (
                  <div key={key} className="flex justify-between">
                    <span className="text-muted-foreground">{label}:</span>
                    <span className="font-semibold">{stats.byChannel.whatsapp[key]}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          <Card className="border border-border/80 bg-card shadow-lg">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-green-600" />
                SMS Messages
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Messages:</span>
                  <span className="font-semibold">{stats.byChannel.sms.count}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Recipients:</span>
                  <span className="font-semibold">{stats.byChannel.sms.recipients}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tokens:</span>
                  <span className="font-semibold">{stats.byChannel.sms.tokens}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Additional Channel Breakdown */}
        <div className="grid gap-6 sm:gap-8 grid-cols-1 lg:grid-cols-2 mb-6 sm:mb-8">
          <Card className="border border-border/80 bg-card shadow-lg">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-indigo-600" />
                Discord Messages
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Messages:</span>
                  <span className="font-semibold">{stats.byChannel.discord.count}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Recipients:</span>
                  <span className="font-semibold">{stats.byChannel.discord.recipients}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tokens:</span>
                  <span className="font-semibold">{stats.byChannel.discord.tokens}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border/80 bg-card shadow-lg">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-purple-600" />
                Slack Messages
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Messages:</span>
                  <span className="font-semibold">{stats.byChannel.slack.count}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Recipients:</span>
                  <span className="font-semibold">{stats.byChannel.slack.recipients}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tokens:</span>
                  <span className="font-semibold">{stats.byChannel.slack.tokens}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Messages List */}
        <Card className="border border-border/80 bg-card shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5 text-primary" />
              Message History
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <TablePageSkeleton />
            ) : loadError ? (
              <ErrorState
                title="Could not load messages"
                description={loadError}
                onRetry={() => {
                  void fetchMessages()
                }}
              />
            ) : eventMessages.length === 0 ? (
              <EmptyState
                icon={<Send />}
                title="No messages sent yet"
                description={
                  isSunset
                    ? "Create a memorial notice to start sending updates."
                    : "Create your first event to start sending invitations."
                }
                action={
                  <Button variant="brand" onClick={() => router.push("/dashboard/events/create")}>
                    {isSunset ? "Create Your First Memorial Notice" : "Create Your First Event"}
                  </Button>
                }
              />
            ) : (
              <div className="space-y-4">
                {eventMessages.map((eventMessage) => (
                  <div
                    key={eventMessage.event_id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between rounded-lg border border-border/60 bg-muted/40 p-4 hover:bg-muted/55 transition-colors"
                  >
                    <div className="flex-1 min-w-0 mb-3 sm:mb-0">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="flex gap-1">
                          {eventMessage.email_recipients > 0 && (
                            <div className="text-blue-600">
                              <Mail className="h-4 w-4" />
                            </div>
                          )}
                          {eventMessage.telegram_recipients > 0 && (
                            <div className="text-blue-500">
                              <MessageSquare className="h-4 w-4" />
                            </div>
                          )}
                          {eventMessage.discord_recipients > 0 && (
                            <div className="text-indigo-600">
                              <MessageSquare className="h-4 w-4" />
                            </div>
                          )}
                          {eventMessage.slack_recipients > 0 && (
                            <div className="text-purple-600">
                              <MessageSquare className="h-4 w-4" />
                            </div>
                          )}
                        </div>
                        <h2 className="font-medium text-foreground truncate">
                          {eventMessage.event_title}
                        </h2>
                        <div className="flex gap-1">
                          {eventMessage.email_recipients > 0 && (
                            <Badge variant="outline" className="text-xs">
                              Email: {eventMessage.email_recipients}
                            </Badge>
                          )}
                          {eventMessage.telegram_recipients > 0 && (
                            <Badge variant="outline" className="text-xs">
                              Telegram: {eventMessage.telegram_recipients}
                            </Badge>
                          )}
                          {eventMessage.discord_recipients > 0 && (
                            <Badge variant="outline" className="text-xs">
                              Discord: {eventMessage.discord_recipients}
                            </Badge>
                          )}
                          {PHONE_CHANNELS.map((c) => eventMessage.phone?.[c] && (
                            <Badge key={c} variant="outline" className="text-xs">
                              {CHANNEL_LABELS[c]}: {eventMessage.phone[c]!.total}
                            </Badge>
                          ))}
                          {eventMessage.slack_recipients > 0 && (
                            <Badge variant="outline" className="text-xs">
                              Slack: {eventMessage.slack_recipients}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          {eventMessage.total_recipients} total recipients
                        </span>
                        <span className="flex items-center gap-1">
                          <CheckCircle className="h-3 w-3" />
                          {eventMessage.total_tokens} tokens
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {new Date(eventMessage.sent_at).toLocaleDateString()}
                        </span>
                        <span className="flex items-center gap-1">
                          <DollarSign className="h-3 w-3" />
                          RM{eventMessage.total_cost.toFixed(2)}
                        </span>
                      </div>
                      {/* Status breakdown */}
                      <div className="flex flex-wrap gap-2 mt-2">
                        {eventMessage.email_recipients > 0 && (
                          <div className="text-xs text-muted-foreground">
                            Email: {eventMessage.email_status.sent + eventMessage.email_status.delivered} sent, {eventMessage.email_status.failed} failed
                          </div>
                        )}
                        {eventMessage.telegram_recipients > 0 && (
                          <div className="text-xs text-muted-foreground">
                            Telegram: {eventMessage.telegram_status.sent + eventMessage.telegram_status.delivered} sent, {eventMessage.telegram_status.failed} failed
                          </div>
                        )}
                        {eventMessage.discord_recipients > 0 && (
                          <div className="text-xs text-muted-foreground">
                            Discord: {eventMessage.discord_status.sent + eventMessage.discord_status.delivered} sent, {eventMessage.discord_status.failed} failed
                          </div>
                        )}
                        {PHONE_CHANNELS.map((c) => eventMessage.phone?.[c] && (
                          <div key={c} className="text-xs text-muted-foreground">
                            {CHANNEL_LABELS[c]}: {eventMessage.phone[c]!.sent} sent, {eventMessage.phone[c]!.failed} failed
                          </div>
                        ))}
                        {eventMessage.slack_recipients > 0 && (
                          <div className="text-xs text-muted-foreground">
                            Slack: {eventMessage.slack_status.sent + eventMessage.slack_status.delivered} sent, {eventMessage.slack_status.failed} failed
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {eventMessage.event_id !== 'webhook' ? (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            className="border-primary text-primary hover:bg-primary/10"
                            onClick={() => router.push(`/dashboard/events/${eventMessage.event_id}`)}
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            View Event
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="border-green-600 text-green-600 hover:bg-green-500/10 dark:border-green-500 dark:text-green-400"
                            onClick={() => setPendingResendId(eventMessage.event_id)}
                            disabled={resending === eventMessage.event_id}
                            loading={resending === eventMessage.event_id}
                          >
                            <RefreshCw className="h-4 w-4 mr-1" />
                            Re-send
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-border text-muted-foreground hover:bg-muted"
                          disabled
                        >
                          <MessageSquare className="h-4 w-4 mr-1" />
                          Webhook Message
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      <ConfirmDialog
        open={pendingResendId !== null}
        onOpenChange={(open) => {
          if (!open && !resending) setPendingResendId(null)
        }}
        title="Resend this event?"
        description="You will open the event and confirm the send. Tokens are charged only for successful sends."
        confirmLabel="Continue"
        costly
        loading={Boolean(resending)}
        onConfirm={async () => {
          if (!pendingResendId) return
          await handleResendEvent(pendingResendId)
          setPendingResendId(null)
        }}
      />
    </div>
  )
} 