"use client"

import { useState, useEffect } from "react"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { toast } from "@/components/ui/use-toast"
import { useSupabase } from "@/components/providers/supabase-provider"
import { Plus, Upload, Link as LinkIcon, Search, Edit2, Trash2, Settings, Phone, Mail, User, FileText, MoreVertical, Copy, AlertTriangle, MessageCircle, MessageSquare, ChevronDown, ChevronUp } from "lucide-react"
import { canCreateContactClient as canCreateContact, getLimitInfo, getLimitUpgradeRecommendation } from "@/lib/subscription-limits-client"
import { Textarea } from "@/components/ui/textarea"
import { DateTimeLocalPicker } from "@/components/ui/date-time-picker"
import CategoryManager from "@/components/category-manager"
import { format } from "date-fns"
import { Skeleton } from "@/components/ui/skeleton"
import { useBrand } from "@repo/ui/brand-provider"
import { PageHeader } from "@/components/ui/page-header"
import { EmptyState } from "@/components/ui/empty-state"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { PageSkeleton } from "@/components/ui/page-skeleton"

const PhoneImport = dynamic(() => import("@/components/phone-import"), {
  loading: () => (
    <Skeleton className="h-10 w-28 rounded-md" aria-label="Loading import" />
  ),
  ssr: false,
})
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface Contact {
  id: string
  first_name: string
  last_name?: string
  email: string
  phone: string
  telegram_chat_id?: string
  category: string
  categories?: Array<{
    id: string
    name: string
    color: string
  }>
  notes: string
  created_at: string
}

interface OnboardingLink {
  id: string
  token: string
  title: string
  description: string
  expires_at: string | null
  max_uses: number
  current_uses: number
  created_at: string
}

interface Category {
  id: string
  name: string
  color: string
  created_at: string
}

export default function ContactsPage() {
  const isSunset = useBrand() === "sunset"
  const router = useRouter()
  const { user } = useSupabase()
  const [contacts, setContacts] = useState<Contact[]>([])
  const [filteredContacts, setFilteredContacts] = useState<Contact[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [isLoading, setIsLoading] = useState(true)
  const [pendingDelete, setPendingDelete] = useState<
    | { kind: "contact"; id: string }
    | { kind: "batch" }
    | { kind: "link"; id: string }
    | null
  >(null)
  const [confirmLoading, setConfirmLoading] = useState(false)
  const [shareableLink, setShareableLink] = useState("")
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    telegram_chat_id: "",
    category: "__no_category__",
    categories: [] as string[],
    notes: "",
  })
  const [editingContact, setEditingContact] = useState<Contact | null>(null)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState(false)
  const [onboardingLinks, setOnboardingLinks] = useState<OnboardingLink[]>([])
  const [isOnboardingDialogOpen, setIsOnboardingDialogOpen] = useState(false)
  const [onboardingFormData, setOnboardingFormData] = useState({
    title: "",
    description: "",
    expires_at: "",
    max_uses: 100,
  })
  const [editingLink, setEditingLink] = useState<OnboardingLink | null>(null)
  const [selectedContacts, setSelectedContacts] = useState<Set<string>>(new Set())
  const [isBatchEditDialogOpen, setIsBatchEditDialogOpen] = useState(false)
  const [batchEditCategory, setBatchEditCategory] = useState<string>("__no_category__")
  const [isBatchDeleting, setIsBatchDeleting] = useState(false)
  const [isEditLinkDialogOpen, setIsEditLinkDialogOpen] = useState(false)
  const [isDeletingLink, setIsDeletingLink] = useState(false)
  const [isCreateFormOpen, setIsCreateFormOpen] = useState(false)
  const [contactLimitCheck, setContactLimitCheck] = useState<{ 
    allowed: boolean; 
    currentCount: number; 
    maxAllowed: number; 
    tier: string;
  } | null>(null)

  useEffect(() => {
    if (!user) {
      router.push('/login')
      return
    }

    // Check for OAuth callback errors
    const searchParams = new URLSearchParams(window.location.search)
    const error = searchParams.get('error')
    const imported = searchParams.get('imported')

    if (error) {
      let errorMessage = 'An error occurred while importing contacts'
      switch (error) {
        case 'session_expired':
          errorMessage = 'Your session has expired. Please log in again.'
          break
        case 'missing_parameters':
          errorMessage = 'Missing required parameters for Google import.'
          break
        case 'token_exchange_failed':
          errorMessage = 'Failed to authenticate with Google.'
          break
        case 'contacts_fetch_failed':
          errorMessage = 'Failed to fetch contacts from Google.'
          break
        case 'insert_failed':
          errorMessage = 'Failed to save imported contacts.'
          break
        case 'internal_error':
          errorMessage = 'An internal error occurred.'
          break
      }
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      })
    } else if (imported) {
      const count = parseInt(imported)
      if (count > 0) {
        toast({
          title: "Success",
          description: `Successfully imported ${count} contacts from Google.`,
        })
      } else {
        toast({
          title: "No Contacts",
          description: "No contacts were found to import from Google.",
        })
      }
    }

    fetchContacts()
    fetchCategories()
    fetchOnboardingLinks()
    generateShareableLink()
    checkContactLimit()
  }, [user, router])

  const fetchContacts = async () => {
    try {
      const response = await fetch("/api/contacts", { credentials: "include" })
      if (!response.ok) throw new Error("Failed to fetch contacts")
      const data = await response.json()
      setContacts(data)
      setFilteredContacts(data)
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to load contacts",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const fetchCategories = async () => {
    try {
      const response = await fetch("/api/contacts/categories")
      if (!response.ok) throw new Error("Failed to fetch categories")
      const data = await response.json()
      setCategories(data)
    } catch (error: any) {
      console.error('Error fetching categories:', error)
    }
  }

  const fetchOnboardingLinks = async () => {
    try {
      const response = await fetch("/api/onboarding-links")
      if (!response.ok) throw new Error("Failed to fetch onboarding links")
      const data = await response.json()
      setOnboardingLinks(data)
    } catch (error: any) {
      console.error('Error fetching onboarding links:', error)
    }
  }

  const checkContactLimit = async () => {
    try {
      if (!user) return
      const limitCheck = await canCreateContact()
      setContactLimitCheck(limitCheck)
    } catch (error) {
      console.error('Error checking contact limit:', error)
    }
  }

  const handleEditLink = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingLink) return

    try {
      const response = await fetch(`/api/onboarding-links/manage/${editingLink.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(onboardingFormData),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to update onboarding link")
      }

      toast({
        title: "Success",
        description: "Onboarding link updated successfully",
      })

      setIsEditLinkDialogOpen(false)
      setEditingLink(null)
      setOnboardingFormData({
        title: "",
        description: "",
        expires_at: "",
        max_uses: 100,
      })
      fetchOnboardingLinks()
    } catch (error: any) {
      console.error("Error updating onboarding link:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to update onboarding link",
        variant: "destructive",
      })
    }
  }

  const handleDeleteLink = async (linkId: string) => {
    setIsDeletingLink(true)
    try {
      const response = await fetch(`/api/onboarding-links/manage/${linkId}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to delete onboarding link")
      }

      toast({
        title: "Success",
        description: "Onboarding link deleted successfully",
      })

      fetchOnboardingLinks()
    } catch (error: any) {
      console.error("Error deleting onboarding link:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to delete onboarding link",
        variant: "destructive",
      })
    } finally {
      setIsDeletingLink(false)
    }
  }

  const openEditLinkDialog = (link: OnboardingLink) => {
    setEditingLink(link)
    setOnboardingFormData({
      title: link.title,
      description: link.description,
      expires_at: link.expires_at ? new Date(link.expires_at).toISOString().slice(0, 16) : "",
      max_uses: link.max_uses,
    })
    setIsEditLinkDialogOpen(true)
  }

  const generateShareableLink = () => {
    if (!user) return
    const baseUrl = window.location.origin
    setShareableLink(`${baseUrl}/contact-form/${user.id}`)
  }

  const handleSearch = (query: string) => {
    setSearchQuery(query)
    filterContacts(query, selectedCategory)
  }

  const handleFilterCategoryChange = (category: string) => {
    setSelectedCategory(category)
    filterContacts(searchQuery, category)
  }

  const filterContacts = (query: string, category: string) => {
    let filtered = contacts

    if (query) {
      const searchLower = query.toLowerCase()
      filtered = filtered.filter(
        contact =>
          contact.first_name.toLowerCase().includes(searchLower) ||
          contact.last_name?.toLowerCase().includes(searchLower) ||
          contact.email.toLowerCase().includes(searchLower)
      )
    }

    if (category === "__no_category__") {
      // Show contacts with no categories
      filtered = filtered.filter(contact => 
        (!contact.categories || contact.categories.length === 0) && 
        (!contact.category || contact.category === "")
      )
    } else if (category !== "all") {
      // Show contacts that have this category (either in new categories array or old category field)
      const categoryObj = categories.find(c => c.name === category)
      filtered = filtered.filter(contact => 
        (contact.categories && contact.categories.some(c => c.name === category)) ||
        contact.category === category ||
        (categoryObj && contact.categories && contact.categories.some(c => c.id === categoryObj.id))
      )
    }

    setFilteredContacts(filtered)
  }



  const handleDeleteContact = async (contactId: string) => {
    try {
      const response = await fetch(`/api/contacts/${contactId}`, {
        method: "DELETE",
      })
      if (!response.ok) throw new Error("Failed to delete contact")
      
      toast({
        title: "Success",
        description: "Contact deleted successfully",
      })
      fetchContacts()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to delete contact",
        variant: "destructive",
      })
    }
  }

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    try {
      const contactData = {
        ...formData,
        category: formData.category === "__no_category__" ? "" : formData.category,
        categories: formData.categories,
      }

      const response = await fetch("/api/contacts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(contactData),
      })

      if (!response.ok) {
        const errorData = await response.json()
        if (errorData.limitReached) {
          const upgradeRec = getLimitUpgradeRecommendation(errorData.tier, 'contacts')
          throw new Error(`${errorData.error} ${upgradeRec ? upgradeRec.reason : ''}`)
        }
        throw new Error(errorData.error || "Failed to add contact")
      }

      toast({
        title: "Success",
        description: "Contact added successfully",
      })

      setFormData({
        first_name: "",
        last_name: "",
        email: "",
        phone: "",
        telegram_chat_id: "",
        category: "__no_category__",
        categories: [],
        notes: "",
      })
      setIsAddDialogOpen(false)
      fetchContacts()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to add contact",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleCategoryChange = (value: string) => {
    setFormData(prev => ({ ...prev, category: value }))
  }

  const handleEditContact = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingContact) return
    setIsSubmitting(true)

    try {
      const contactData = {
        ...formData,
        category: formData.category === "__no_category__" ? "" : formData.category,
        categories: formData.categories,
      }

      console.log("Updating contact with data:", contactData)
      console.log("Contact ID:", editingContact.id)

      const response = await fetch(`/api/contacts/${editingContact.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(contactData),
      })

      console.log("Update response status:", response.status)

      if (!response.ok) {
        const errorData = await response.json()
        console.error("Update error data:", errorData)
        throw new Error(errorData.message || "Failed to update contact")
      }

      const updatedContact = await response.json()
      console.log("Updated contact:", updatedContact)

      toast({
        title: "Success",
        description: "Contact updated successfully",
      })

      setIsEditDialogOpen(false)
      setEditingContact(null)
      fetchContacts()
    } catch (error: any) {
      console.error("Error updating contact:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to update contact",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const openEditDialog = (contact: Contact) => {
    setEditingContact(contact)
    setFormData({
      first_name: contact.first_name,
      last_name: contact.last_name || "",
      email: contact.email,
      phone: contact.phone || "",
      telegram_chat_id: contact.telegram_chat_id || "",
      category: contact.category || "__no_category__",
      categories: contact.categories?.map(c => c.id) || [],
      notes: contact.notes || "",
    })
    setIsEditDialogOpen(true)
  }

  const handleSelectContact = (contactId: string) => {
    const newSelected = new Set(selectedContacts)
    if (newSelected.has(contactId)) {
      newSelected.delete(contactId)
    } else {
      newSelected.add(contactId)
    }
    setSelectedContacts(newSelected)
  }

  const handleSelectAll = () => {
    if (selectedContacts.size === filteredContacts.length) {
      setSelectedContacts(new Set())
    } else {
      setSelectedContacts(new Set(filteredContacts.map(c => c.id)))
    }
  }

  const handleBatchEditCategory = async () => {
    if (selectedContacts.size === 0) return

    setIsSubmitting(true)
    try {
      const categoryValue = batchEditCategory === "__no_category__" ? null : batchEditCategory
      
      const res = await fetch("/api/contacts/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          op: "update_category",
          ids: Array.from(selectedContacts),
          category: categoryValue,
        }),
      })
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(payload?.error || "Failed to update contacts")
      }

      toast({
        title: "Success",
        description: `Updated category for ${selectedContacts.size} contact${selectedContacts.size > 1 ? 's' : ''}`,
      })

      setSelectedContacts(new Set())
      setIsBatchEditDialogOpen(false)
      fetchContacts()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update contacts",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleBatchDelete = async () => {
    if (selectedContacts.size === 0) return

    setIsBatchDeleting(true)
    try {
      const res = await fetch("/api/contacts/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          op: "delete",
          ids: Array.from(selectedContacts),
        }),
      })
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(payload?.error || "Failed to delete contacts")
      }

      toast({
        title: "Success",
        description: `Deleted ${selectedContacts.size} contact${selectedContacts.size > 1 ? 's' : ''}`,
      })

      setSelectedContacts(new Set())
      fetchContacts()
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to delete contacts",
        variant: "destructive",
      })
    } finally {
      setIsBatchDeleting(false)
    }
  }

  if (!user) return null

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-card/20 to-background">
      <div className="container mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6">
        {/* Header */}
        <PageHeader
          title="Contacts"
          description={isSunset ? "Manage memorial contacts and categories" : "Manage your event contacts and categories"}
        />
        <div className="mb-4 sm:mb-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4">
            <div className="min-w-0 flex-1">
            {contactLimitCheck && (
              <div className="flex items-center gap-2 text-xs sm:text-sm">
                <span className="text-muted-foreground">
                  {contactLimitCheck.currentCount}/{contactLimitCheck.maxAllowed === -1 ? '∞' : contactLimitCheck.maxAllowed} contacts
                </span>
                {contactLimitCheck.maxAllowed !== -1 && (
                  <div className="w-16 sm:w-20 bg-muted rounded-full h-2">
                    <div 
                      className={`h-2 rounded-full transition-all ${
                        (contactLimitCheck.currentCount / contactLimitCheck.maxAllowed) > 0.8 ? 'bg-red-500' :
                        (contactLimitCheck.currentCount / contactLimitCheck.maxAllowed) > 0.6 ? 'bg-amber-500' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.min(100, (contactLimitCheck.currentCount / contactLimitCheck.maxAllowed) * 100)}%` }}
                    />
                  </div>
                )}
                {!contactLimitCheck.allowed && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-primary/40 text-primary hover:bg-primary/10 text-xs sm:text-sm"
                    onClick={() => window.open('/pricing', '_blank')}
                  >
                    Upgrade
                  </Button>
                )}
              </div>
            )}
            </div>
          </div>
        </div>

        {/* Action Buttons - Mobile Responsive */}
        <div className="mb-4 sm:mb-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3">
            <Dialog>
              <DialogTrigger asChild>
                <Button size="sm" className="h-12 border-0 bg-primary text-xs text-primary-foreground transition-all duration-200 hover:bg-primary/90 sm:h-10 sm:text-sm">
                  <User className="h-4 w-4 mr-2" />
                  <span className="hidden md:inline">Invite Contacts</span>
                  <span className="md:hidden">Invite</span>
                </Button>
              </DialogTrigger>
              <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto mx-auto border-border bg-popover text-popover-foreground">
                <DialogHeader className="px-4 sm:px-0">
                  <DialogTitle className="text-lg sm:text-xl">📋 Invite Contacts</DialogTitle>
                                      <DialogDescription className="text-sm">
                      Share this form to invite people to join your contact list. Perfect for collecting contact information from events, social media, or your website.
                    </DialogDescription>
                </DialogHeader>
                
                <div className="space-y-4 px-4 sm:px-0">
                  {/* Quick Overview */}
                  <div className="rounded-lg border border-primary/35 bg-primary/10 p-3 sm:p-4">
                    <h3 className="mb-2 font-semibold text-foreground">📋 Quick Overview</h3>
                    <p className="mb-3 text-sm text-muted-foreground">
                      A simple form that lets people add themselves to your contact list. Perfect for collecting contacts from events, social media, or your website.
                    </p>
                    <div className="text-xs text-muted-foreground">
                      <p>✅ No account needed • Secure • Optional Telegram integration</p>
                    </div>
                  </div>

                  {/* Share Link */}
                  <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-3 sm:p-4">
                    <h3 className="mb-2 font-semibold text-foreground">🔗 Share Your Form</h3>
                    <div className="flex flex-col sm:flex-row gap-2 mb-3">
                      <Input value={shareableLink} readOnly className="text-xs" />
                      <Button
                        size="sm"
                        onClick={() => {
                          navigator.clipboard.writeText(shareableLink)
                          toast({
                            title: "Copied!",
                            description: "Link copied to clipboard",
                          })
                        }}
                        className="text-xs sm:text-sm"
                      >
                        Copy Link
                      </Button>
                    </div>
                    
                    {/* Pre-formatted Message */}
                    <div className="mb-3">
                      <h4 className="mb-2 text-sm font-medium text-foreground">📝 Pre-formatted Message</h4>
                      <div className="rounded border border-emerald-500/40 bg-card p-3 text-xs">
                        <p className="text-foreground mb-2">Copy this message to share with your contacts:</p>
                        <div className="rounded border border-border bg-muted/50 p-2 font-mono text-xs leading-relaxed text-foreground">
                          Hi, I'm {user?.user_metadata?.full_name || 'updating my contact list'}. I'm updating my contact list and would appreciate it if you could fill in this short form with your details (email, phone number, and telegram id).<br/><br/>
                          {shareableLink}<br/><br/>
                          Your info will stay private and only be used if I need to contact you. Thank You {user?.user_metadata?.full_name || ''}
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const message = `Hi, I'm ${user?.user_metadata?.full_name || 'updating my contact list'}. I'm updating my contact list and would appreciate it if you could fill in this short form with your details (email, phone number, and telegram id).

${shareableLink}

Your info will stay private and only be used if I need to contact you. Thank You ${user?.user_metadata?.full_name || ''}`
                            navigator.clipboard.writeText(message)
                            toast({
                              title: "Copied!",
                              description: "Message copied to clipboard",
                            })
                          }}
                          className="mt-2 text-xs"
                        >
                          Copy Message
                        </Button>
                      </div>
                    </div>
                    
                    <div className="text-xs text-muted-foreground">
                      <p className="mb-1 font-medium text-foreground">Share this link on:</p>
                      <div className="grid grid-cols-2 gap-1">
                        <span>📱 Social Media</span>
                        <span>💬 Messaging Apps</span>
                        <span>📧 Email</span>
                        <span>🌐 Your Website</span>
                      </div>
                    </div>
                  </div>

                  {/* Quick Tips */}
                  <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 sm:p-4">
                    <h3 className="mb-2 font-semibold text-foreground">Quick Tips</h3>
                    <div className="space-y-1 text-xs text-muted-foreground">
                      <p>• Tell people what they'll receive (updates, invites)</p>
                      <p>• Set expectations for contact frequency</p>
                      <p>• Mention that their info is secure and private</p>
                    </div>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            <PhoneImport 
              categories={categories} 
              onImportComplete={fetchContacts}
            />
            
            <Dialog open={isCategoryManagerOpen} onOpenChange={setIsCategoryManagerOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="h-12 border-border text-foreground hover:bg-muted/50 sm:h-10 sm:text-xs sm:text-sm">
                  <Settings className="h-4 w-4 mr-2" />
                  <span className="hidden md:inline">Categories</span>
                  <span className="md:hidden">Categories</span>
                </Button>
              </DialogTrigger>
              <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto mx-auto border-border bg-popover text-popover-foreground">
                <DialogHeader className="px-4 sm:px-0">
                  <DialogTitle className="text-lg sm:text-xl">Manage Contact Categories</DialogTitle>
                  <DialogDescription className="text-sm">
                    Create and manage custom categories to organize your contacts.
                  </DialogDescription>
                </DialogHeader>
                <CategoryManager onCategoryChange={(newCategories) => {
                  setCategories(newCategories)
                  fetchContacts()
                }} />
              </DialogContent>
            </Dialog>





            <Dialog open={isOnboardingDialogOpen} onOpenChange={setIsOnboardingDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="h-12 border-border text-foreground hover:bg-muted/50 sm:h-10 sm:text-xs sm:text-sm">
                  <MessageCircle className="h-4 w-4 mr-2" />
                  <span className="hidden md:inline">Telegram Setup</span>
                  <span className="md:hidden">Telegram</span>
                </Button>
              </DialogTrigger>
              <DialogContent className="w-[95vw] max-w-2xl max-h-[95vh] overflow-y-auto mx-auto border-border bg-popover text-popover-foreground p-4 sm:p-6">
                <DialogHeader className="mb-4">
                  <DialogTitle className="text-lg sm:text-xl">📱 Telegram Setup Links</DialogTitle>
                  <DialogDescription className="text-sm">
                    Create links for contacts to add themselves with Telegram Chat ID.
                  </DialogDescription>
                </DialogHeader>
                
                <div className="space-y-4">
                  {/* Onboarding Links List */}
                  <div>
                    <h3 className="mb-3 text-base font-semibold text-foreground sm:text-lg">Your Telegram Setup Links</h3>
                    <div className="space-y-3 max-h-64 overflow-y-auto">
                      {onboardingLinks.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No onboarding links created yet.</p>
                      ) : (
                        onboardingLinks.map((link) => (
                          <div key={link.id} className="rounded-lg border border-border bg-muted/40 p-3">
                            <div className="space-y-2">
                              <div className="flex-1">
                                <h4 className="text-base font-medium text-foreground">{link.title}</h4>
                                <p className="text-sm text-muted-foreground mt-1">{link.description}</p>
                                <p className="text-xs text-muted-foreground mt-1">
                                  {link.current_uses} of {link.max_uses} uses • 
                                  Created {new Date(link.created_at).toLocaleDateString()}
                                  {link.expires_at && (
                                    <span> • Expires {new Date(link.expires_at).toLocaleDateString()}</span>
                                  )}
                                </p>
                              </div>
                              <div className="flex flex-col sm:flex-row gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    const url = `${window.location.origin}/onboarding/${link.token}`
                                    const message = `Hi, I'm ${user?.user_metadata?.full_name || 'updating my contact list'}. I'm updating my contact list and would appreciate it if you could fill in this short form with your details (email, phone number, and telegram id).

${url}

Your info will stay private and only be used if I need to contact you. Thank You ${user?.user_metadata?.full_name || ''}`
                                    navigator.clipboard.writeText(message)
                                    toast({
                                      title: "Copied!",
                                      description: "Message copied to clipboard",
                                    })
                                  }}
                                  className="flex-1 sm:flex-none"
                                >
                                  <MessageSquare className="h-4 w-4 mr-2" />
                                  Copy Message
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => openEditLinkDialog(link)}
                                  className="flex-1 sm:flex-none"
                                >
                                  <Edit2 className="h-4 w-4 mr-2" />
                                  Edit
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setPendingDelete({ kind: "link", id: link.id })}
                                  disabled={isDeletingLink}
                                  className="text-red-600 hover:text-red-700 hover:bg-red-50 flex-1 sm:flex-none"
                                >
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  {isDeletingLink ? "..." : "Delete"}
                                </Button>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Create New Link Form */}
                  <div className="border-t pt-4">
                    {onboardingLinks.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setIsCreateFormOpen(!isCreateFormOpen)}
                        className="mb-3 flex w-full items-center justify-between rounded-lg p-2 text-left transition-colors hover:bg-muted/50"
                      >
                        <h3 className="text-lg font-semibold">Create New Telegram Setup Link</h3>
                        {isCreateFormOpen ? (
                          <ChevronUp className="h-5 w-5 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="h-5 w-5 text-muted-foreground" />
                        )}
                      </button>
                    ) : (
                      <h3 className="text-lg font-semibold mb-4">Create New Telegram Setup Link</h3>
                    )}
                    
                    {(onboardingLinks.length === 0 || isCreateFormOpen) && (
                      <form onSubmit={async (e) => {
                        e.preventDefault()
                        try {
                          const response = await fetch("/api/onboarding-links", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify(onboardingFormData),
                          })
                          
                          if (!response.ok) throw new Error("Failed to create link")
                          
                          toast({
                            title: "Success!",
                            description: "Onboarding link created successfully",
                          })
                          
                          setOnboardingFormData({
                            title: "",
                            description: "",
                            expires_at: "",
                            max_uses: 100,
                          })
                          
                          setIsCreateFormOpen(false)
                          fetchOnboardingLinks()
                        } catch (error: any) {
                          toast({
                            title: "Error",
                            description: error.message || "Failed to create link",
                            variant: "destructive",
                          })
                        }
                      }} className="space-y-3">
                        <div className="space-y-3">
                          <div className="space-y-2">
                            <Label htmlFor="title">Title</Label>
                            <Input
                              id="title"
                              value={onboardingFormData.title}
                              onChange={(e) => setOnboardingFormData(prev => ({ ...prev, title: e.target.value }))}
                              placeholder={isSunset ? "e.g., Join the Family List" : "e.g., Join My Events"}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="max_uses">Max Uses</Label>
                            <Input
                              id="max_uses"
                              type="number"
                              value={onboardingFormData.max_uses}
                              onChange={(e) => setOnboardingFormData(prev => ({ ...prev, max_uses: parseInt(e.target.value) || 100 }))}
                              min="1"
                              max="1000"
                            />
                          </div>
                        </div>
                        
                        <div className="space-y-2">
                          <Label htmlFor="description">Description</Label>
                          <Textarea
                            id="description"
                            value={onboardingFormData.description}
                            onChange={(e) => setOnboardingFormData(prev => ({ ...prev, description: e.target.value }))}
                            placeholder={isSunset ? "e.g., Join my contact list to receive memorial notices and remembrance updates" : "e.g., Join my contact list to receive event invitations and updates"}
                            rows={3}
                          />
                        </div>
                        
                        <div className="space-y-2">
                          <Label htmlFor="expires_at">Expires At (Optional)</Label>
                          <DateTimeLocalPicker
                            id="expires_at"
                            value={onboardingFormData.expires_at}
                            onChange={(next) =>
                              setOnboardingFormData((prev) => ({ ...prev, expires_at: next }))
                            }
                            min={format(new Date(), "yyyy-MM-dd'T'HH:mm")}
                            allowClear
                          />
                        </div>
                        
                        <Button type="submit" className="w-full h-11">
                          <LinkIcon className="mr-2 h-4 w-4" />
                          Create Onboarding Link
                        </Button>
                      </form>
                    )}
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            {/* Edit Onboarding Link Dialog */}
            <Dialog open={isEditLinkDialogOpen} onOpenChange={setIsEditLinkDialogOpen}>
              <DialogContent className="w-[95vw] max-w-2xl mx-auto border-border bg-popover text-popover-foreground p-4 sm:p-6">
                <DialogHeader className="mb-6">
                  <DialogTitle className="text-lg sm:text-xl">Edit Onboarding Link</DialogTitle>
                  <DialogDescription className="text-sm">
                    Update the onboarding link details below.
                  </DialogDescription>
                </DialogHeader>
                
                <form onSubmit={handleEditLink} className="space-y-4">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="edit_title">Title</Label>
                      <Input
                        id="edit_title"
                        value={onboardingFormData.title}
                        onChange={(e) => setOnboardingFormData(prev => ({ ...prev, title: e.target.value }))}
                        placeholder={isSunset ? "e.g., Join the Family List" : "e.g., Join My Events"}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit_max_uses">Max Uses</Label>
                      <Input
                        id="edit_max_uses"
                        type="number"
                        value={onboardingFormData.max_uses}
                        onChange={(e) => setOnboardingFormData(prev => ({ ...prev, max_uses: parseInt(e.target.value) || 100 }))}
                        min="1"
                        max="1000"
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="edit_description">Description</Label>
                    <Textarea
                      id="edit_description"
                      value={onboardingFormData.description}
                      onChange={(e) => setOnboardingFormData(prev => ({ ...prev, description: e.target.value }))}
                      placeholder={isSunset ? "e.g., Join my contact list to receive memorial notices and remembrance updates" : "e.g., Join my contact list to receive event invitations and updates"}
                      rows={3}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="edit_expires_at">Expires At (Optional)</Label>
                    <DateTimeLocalPicker
                      id="edit_expires_at"
                      value={onboardingFormData.expires_at}
                      onChange={(next) =>
                        setOnboardingFormData((prev) => ({ ...prev, expires_at: next }))
                      }
                      min={format(new Date(), "yyyy-MM-dd'T'HH:mm")}
                      allowClear
                    />
                  </div>
                  
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1 h-12 text-sm sm:text-base"
                      onClick={() => {
                        setIsEditLinkDialogOpen(false)
                        setEditingLink(null)
                        setOnboardingFormData({
                          title: "",
                          description: "",
                          expires_at: "",
                          max_uses: 100,
                        })
                      }}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" className="flex-1 h-12 text-sm sm:text-base">
                      <Edit2 className="mr-2 h-4 w-4" />
                      Update Link
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Search and Filter */}
        <Card className="mb-4 sm:mb-6">
          <CardContent className="p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                  <Input
                    placeholder="Search contacts..."
                    value={searchQuery}
                    onChange={(e) => handleSearch(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              <Select
                value={selectedCategory}
                onValueChange={handleFilterCategoryChange}
              >
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  <SelectItem value="__no_category__">No Category</SelectItem>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.name}>
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: category.color }}
                        />
                        {category.name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            {/* Select All Checkbox */}
            {filteredContacts.length > 0 && (
              <div className="flex items-center gap-2 mt-3 sm:mt-4 pt-3 sm:pt-4 border-t">
                <input
                  type="checkbox"
                  id="select-all"
                  checked={selectedContacts.size === filteredContacts.length && filteredContacts.length > 0}
                  onChange={handleSelectAll}
                  className="h-4 w-4 rounded border-border bg-muted text-primary accent-primary focus:ring-2 focus:ring-primary"
                />
                <label htmlFor="select-all" className="text-xs sm:text-sm text-foreground cursor-pointer">
                  Select all ({filteredContacts.length} contacts)
                </label>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Batch Operations */}
        {selectedContacts.size > 0 && (
          <Card className="mb-4 border border-primary/35 bg-primary/10 sm:mb-6">
            <CardContent className="p-4 sm:p-6">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4">
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full bg-primary"></div>
                  <span className="text-xs font-medium text-foreground sm:text-sm">
                    {selectedContacts.size} contact{selectedContacts.size > 1 ? 's' : ''} selected
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsBatchEditDialogOpen(true)}
                    className="border-primary/40 text-primary hover:bg-primary/10 text-xs sm:text-sm"
                  >
                    <Edit2 className="h-4 w-4 mr-2" />
                    Edit Category
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setPendingDelete({ kind: "batch" })}
                    disabled={isBatchDeleting}
                    className="text-xs sm:text-sm"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    {isBatchDeleting ? "Deleting..." : "Delete Selected"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Contacts Grid - Mobile Card Layout */}
        {isLoading ? (
          <PageSkeleton />
        ) : filteredContacts.length === 0 ? (
          <EmptyState
            icon={<User />}
            title={searchQuery || selectedCategory !== "all" ? "No contacts match" : "No contacts yet"}
            description={
              searchQuery || selectedCategory !== "all"
                ? "Try adjusting your search or filter criteria."
                : isSunset
                  ? "Add your first contact to start sending memorial notices."
                  : "Add your first contact to start sending invitations."
            }
            action={
              !searchQuery && selectedCategory === "all" ? (
                <Button onClick={() => setIsAddDialogOpen(true)} variant="brand">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Your First Contact
                </Button>
              ) : null
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {filteredContacts.map((contact) => (
              <Card
                key={contact.id}
                className={`transition-shadow hover:shadow-md ${selectedContacts.has(contact.id) ? "bg-primary/10 ring-2 ring-primary" : ""}`}
              >
                <CardContent className="p-3 sm:p-4">
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={selectedContacts.has(contact.id)}
                        onChange={() => handleSelectContact(contact.id)}
                        className="mt-1 h-4 w-4 flex-shrink-0 rounded border-border bg-muted text-primary accent-primary focus:ring-2 focus:ring-primary"
                      />
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-foreground truncate">
                          {contact.first_name} {contact.last_name}
                        </h3>
                        {contact.categories && contact.categories.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {contact.categories.map((category) => (
                              <span 
                                key={category.id}
                                className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium text-white"
                                style={{ 
                                  backgroundColor: category.color || '#6B7280'
                                }}
                              >
                                {category.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEditDialog(contact)}>
                          <Edit2 className="h-4 w-4 mr-2" />
                          Edit
                        </DropdownMenuItem>
                        {!contact.telegram_chat_id && (
                          <DropdownMenuItem onClick={() => {
                            setIsOnboardingDialogOpen(true)
                            toast({
                              title: "Get Telegram Chat ID",
                              description: "Create an onboarding link to help this contact get their Telegram Chat ID",
                            })
                          }}>
                            <LinkIcon className="h-4 w-4 mr-2" />
                            Get Telegram ID
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem 
                          onClick={() => setPendingDelete({ kind: "contact", id: contact.id })}
                          className="text-red-600"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <div className="space-y-2">
                    {contact.email && (
                      <div className="flex items-center text-sm text-muted-foreground">
                        <Mail className="h-4 w-4 mr-2 flex-shrink-0" />
                        <span className="truncate">{contact.email}</span>
                      </div>
                    )}
                    {contact.phone && (
                      <div className="flex items-center text-sm text-muted-foreground">
                        <Phone className="h-4 w-4 mr-2 flex-shrink-0" />
                        <span className="truncate">{contact.phone}</span>
                      </div>
                    )}
                    {contact.telegram_chat_id ? (
                      <div className="flex items-center text-sm text-muted-foreground">
                        <LinkIcon className="h-4 w-4 mr-2 flex-shrink-0" />
                        <span className="truncate">Telegram: {contact.telegram_chat_id}</span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between">
                        <div className="flex items-center text-sm text-muted-foreground">
                          <LinkIcon className="h-4 w-4 mr-2 flex-shrink-0" />
                          <span>No Telegram ID</span>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-6 px-2 text-xs"
                          onClick={() => {
                            openEditDialog(contact)
                            toast({
                              title: "Add Telegram Chat ID",
                              description: "You can now add the Telegram Chat ID for this contact",
                            })
                          }}
                        >
                          Add ID
                        </Button>
                      </div>
                    )}
                    {contact.notes && (
                      <div className="flex items-start text-sm text-muted-foreground">
                        <FileText className="h-4 w-4 mr-2 flex-shrink-0 mt-0.5" />
                        <span className="line-clamp-2">{contact.notes}</span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Edit Contact Dialog - Mobile Optimized */}
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="w-[95vw] max-w-md max-h-[90vh] mx-auto border-border bg-popover text-popover-foreground overflow-y-auto">
            <DialogHeader className="px-4 sm:px-0 pb-2">
              <DialogTitle className="text-lg sm:text-xl">Edit Contact</DialogTitle>
              <DialogDescription className="text-sm">
                Update the contact details below.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleEditContact} className="space-y-4 px-4 sm:px-0 pb-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label htmlFor="edit_first_name" className="text-sm font-medium">
                    First Name *
                  </label>
                  <Input
                    id="edit_first_name"
                    name="first_name"
                    value={formData.first_name}
                    onChange={handleFormChange}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="edit_last_name" className="text-sm font-medium">
                    Last Name
                  </label>
                  <Input
                    id="edit_last_name"
                    name="last_name"
                    value={formData.last_name}
                    onChange={handleFormChange}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="edit_email" className="text-sm font-medium">
                  Email *
                </label>
                <Input
                  id="edit_email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleFormChange}
                  required
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="edit_phone" className="text-sm font-medium">
                  Phone
                </label>
                <Input
                  id="edit_phone"
                  name="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={handleFormChange}
                  placeholder="+60 12-345 6789"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="edit_telegram_chat_id" className="text-sm font-medium">
                  Telegram Chat ID
                </label>
                <Input
                  id="edit_telegram_chat_id"
                  name="telegram_chat_id"
                  value={formData.telegram_chat_id}
                  onChange={handleFormChange}
                  placeholder="e.g., 123456789"
                />
                <p className="text-xs text-muted-foreground">
                  Optional: Allows sending Telegram messages to this contact. 
                  <Button
                    type="button"
                    variant="link"
                    className="h-auto p-0 text-xs text-primary hover:text-primary/90"
                    onClick={() => {
                      // Open onboarding link dialog to help user get chat ID
                      setIsOnboardingDialogOpen(true)
                    }}
                  >
                    Need help getting Chat ID?
                  </Button>
                </p>
              </div>

              <div className="space-y-2">
                <label htmlFor="edit_categories" className="text-sm font-medium">
                  Categories
                </label>
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {categories.map((category) => (
                    <label key={category.id} className="flex items-center space-x-2 cursor-pointer py-1">
                      <Checkbox
                        checked={formData.categories.includes(category.id)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setFormData(prev => ({
                              ...prev,
                              categories: [...prev.categories, category.id]
                            }))
                          } else {
                            setFormData(prev => ({
                              ...prev,
                              categories: prev.categories.filter(id => id !== category.id)
                            }))
                          }
                        }}
                      />
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full flex-shrink-0"
                          style={{ backgroundColor: category.color }}
                        />
                        <span className="text-sm">{category.name}</span>
                      </div>
                    </label>
                  ))}
                  {categories.length === 0 && (
                    <p className="text-sm text-muted-foreground">No categories available. Create some categories first.</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="edit_notes" className="text-sm font-medium">
                  Notes
                </label>
                <Textarea
                  id="edit_notes"
                  name="notes"
                  value={formData.notes}
                  onChange={handleFormChange}
                  rows={3}
                  className="resize-none"
                  placeholder="Add any additional notes about this contact..."
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full sm:flex-1 h-11 sm:h-12 text-sm sm:text-base"
                  onClick={() => {
                    setIsEditDialogOpen(false)
                    setEditingContact(null)
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" className="w-full sm:flex-1 h-11 sm:h-12 text-sm sm:text-base" disabled={isSubmitting}>
                  {isSubmitting ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Batch Edit Category Dialog - Mobile Optimized */}
        <Dialog open={isBatchEditDialogOpen} onOpenChange={setIsBatchEditDialogOpen}>
          <DialogContent className="w-[95vw] max-w-md max-h-[90vh] mx-auto border-border bg-popover text-popover-foreground overflow-y-auto">
            <DialogHeader className="px-4 sm:px-0 pb-2">
              <DialogTitle className="text-lg sm:text-xl">Edit Category for {selectedContacts.size} Contact{selectedContacts.size > 1 ? 's' : ''}</DialogTitle>
              <DialogDescription className="text-sm">
                Select a new category for the selected contacts.
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4 px-4 sm:px-0 pb-4">
              <div className="space-y-2">
                <Label htmlFor="batch_category">Category</Label>
                <Select
                  value={batchEditCategory}
                  onValueChange={setBatchEditCategory}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__no_category__">No category</SelectItem>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.name}>
                        <div className="flex items-center gap-2">
                          <div
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: category.color }}
                          />
                          {category.name}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full sm:flex-1 h-11 sm:h-12 text-sm sm:text-base"
                  onClick={() => setIsBatchEditDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button 
                  onClick={handleBatchEditCategory} 
                  className="w-full sm:flex-1 h-11 sm:h-12 text-sm sm:text-base"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Updating..." : "Update Category"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Add Contact Dialog - Mobile Optimized */}
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogContent className="w-[95vw] max-w-md max-h-[90vh] mx-auto border-border bg-popover text-popover-foreground overflow-y-auto">
            <DialogHeader className="px-4 sm:px-0 pb-2">
              <DialogTitle className="text-lg sm:text-xl">Add New Contact</DialogTitle>
              <DialogDescription className="text-sm">
                Enter the contact details below.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleAddContact} className="space-y-4 px-4 sm:px-0 pb-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label htmlFor="add_first_name" className="text-sm font-medium">
                    First Name *
                  </label>
                  <Input
                    id="add_first_name"
                    name="first_name"
                    autoComplete="given-name"
                    value={formData.first_name}
                    onChange={handleFormChange}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="add_last_name" className="text-sm font-medium">
                    Last Name
                  </label>
                  <Input
                    id="add_last_name"
                    name="last_name"
                    autoComplete="family-name"
                    value={formData.last_name}
                    onChange={handleFormChange}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="add_email" className="text-sm font-medium">
                  Email *
                </label>
                <Input
                  id="add_email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={formData.email}
                  onChange={handleFormChange}
                  required
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="add_phone" className="text-sm font-medium">
                  Phone
                </label>
                <Input
                  id="add_phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  value={formData.phone}
                  onChange={handleFormChange}
                  placeholder="+60 12-345 6789"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="add_telegram_chat_id" className="text-sm font-medium">
                  Telegram Chat ID
                </label>
                <Input
                  id="add_telegram_chat_id"
                  name="telegram_chat_id"
                  value={formData.telegram_chat_id}
                  onChange={handleFormChange}
                  placeholder="e.g., 123456789"
                />
                <p className="text-xs text-muted-foreground">
                  Optional: Allows sending Telegram messages to this contact.
                </p>
              </div>

              <div className="space-y-2">
                <label htmlFor="add_categories" className="text-sm font-medium">
                  Categories
                </label>
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {categories.map((category) => (
                    <label key={category.id} className="flex items-center space-x-2 cursor-pointer py-1">
                      <Checkbox
                        checked={formData.categories.includes(category.id)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setFormData(prev => ({
                              ...prev,
                              categories: [...prev.categories, category.id]
                            }))
                          } else {
                            setFormData(prev => ({
                              ...prev,
                              categories: prev.categories.filter(id => id !== category.id)
                            }))
                          }
                        }}
                      />
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full flex-shrink-0"
                          style={{ backgroundColor: category.color }}
                        />
                        <span className="text-sm">{category.name}</span>
                      </div>
                    </label>
                  ))}
                  {categories.length === 0 && (
                    <p className="text-sm text-muted-foreground">No categories available. Create some categories first.</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="add_notes" className="text-sm font-medium">
                  Notes
                </label>
                <Textarea
                  id="add_notes"
                  name="notes"
                  value={formData.notes}
                  onChange={handleFormChange}
                  rows={3}
                  className="resize-none"
                  placeholder="Add any additional notes about this contact..."
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full sm:flex-1 h-11 sm:h-12 text-sm sm:text-base"
                  onClick={() => {
                    setIsAddDialogOpen(false)
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" className="w-full sm:flex-1 h-11 sm:h-12 text-sm sm:text-base" disabled={isSubmitting}>
                  {isSubmitting ? "Adding..." : "Add Contact"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
        <ConfirmDialog
          open={pendingDelete !== null}
          onOpenChange={(open) => {
            if (!open && !confirmLoading) setPendingDelete(null)
          }}
          title={
            pendingDelete?.kind === "link"
              ? "Delete this onboarding link?"
              : pendingDelete?.kind === "batch"
                ? `Delete ${selectedContacts.size} contact${selectedContacts.size === 1 ? "" : "s"}?`
                : "Delete this contact?"
          }
          description={
            pendingDelete?.kind === "link"
              ? "This onboarding link will stop working. This cannot be undone."
              : "This cannot be undone."
          }
          confirmLabel="Delete"
          destructive
          loading={confirmLoading}
          onConfirm={async () => {
            if (!pendingDelete) return
            setConfirmLoading(true)
            try {
              if (pendingDelete.kind === "contact") await handleDeleteContact(pendingDelete.id)
              if (pendingDelete.kind === "batch") await handleBatchDelete()
              if (pendingDelete.kind === "link") await handleDeleteLink(pendingDelete.id)
              setPendingDelete(null)
            } finally {
              setConfirmLoading(false)
            }
          }}
        />
      </div>
    </div>
  )
} 