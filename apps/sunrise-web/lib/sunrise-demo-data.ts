import type { ContactCategory } from "@/components/events/create/types"
import {
  addDays,
  buildClashResponse,
  todayInMalaysia,
  type ClashGuest,
  type ClashResponse,
  type Commitment,
} from "@/lib/clash-logic"

export const DEMO_CATEGORIES: ContactCategory[] = [
  { id: "cat-family", name: "Family", color: "#f97316" },
  { id: "cat-friends", name: "Friends", color: "#e11d48" },
  { id: "cat-work", name: "Work", color: "#6366f1" },
  { id: "cat-vendors", name: "Vendors", color: "#0d9488" },
]

export type DemoContact = {
  id: string
  name: string
  email: string
  categoryIds: string[]
}

export const DEMO_CONTACTS: DemoContact[] = [
  { id: "1", name: "Aisha Rahman", email: "aisha@example.com", categoryIds: ["cat-family"] },
  { id: "2", name: "Marcus Lee", email: "marcus@example.com", categoryIds: ["cat-friends", "cat-work"] },
  { id: "3", name: "Priya Nair", email: "priya@example.com", categoryIds: ["cat-friends"] },
  { id: "4", name: "James Wong", email: "james@example.com", categoryIds: ["cat-work"] },
  { id: "5", name: "Bloom Florist", email: "hello@bloom.example.com", categoryIds: ["cat-vendors"] },
  { id: "6", name: "Nadia Ibrahim", email: "nadia@example.com", categoryIds: ["cat-family", "cat-friends"] },
]

export function countDemoRecipients(categoryId: string) {
  if (categoryId === "all") return DEMO_CONTACTS.length
  return DEMO_CONTACTS.filter((c) => c.categoryIds.includes(categoryId)).length
}

export function categoryById(id: string) {
  return DEMO_CATEGORIES.find((c) => c.id === id)
}

function demoGuests(audience: string): ClashGuest[] {
  const contacts =
    !audience || audience === "all"
      ? DEMO_CONTACTS
      : DEMO_CONTACTS.filter((contact) => contact.categoryIds.includes(audience))
  return contacts.map((contact) => {
    const [first, ...rest] = contact.name.split(" ")
    return { id: contact.id, firstName: first, lastName: rest.join(" ") || null }
  })
}

function demoCommitments(today: string): Commitment[] {
  const clashDay = addDays(today, 14)
  const travelDay = addDays(today, 16)
  const eventDay = addDays(today, 18)
  return [
    { contactId: "1", start: clashDay, end: clashDay, category: "busy", source: "self_declared" },
    { contactId: "2", start: clashDay, end: clashDay, category: "wedding", source: "sunrise_event" },
    { contactId: "3", start: travelDay, end: travelDay, category: "travel", source: "self_declared" },
    { contactId: "4", start: eventDay, end: eventDay, category: "event", source: "sunrise_event" },
    { contactId: "5", start: clashDay, end: clashDay, category: "busy", source: "calendar" },
  ]
}

/** Local sample clashes for signed-out demos. Never calls the live clashes API. */
export function buildDemoClashResponse(input: {
  date: string
  month: string
  audience: string
  today?: string
}): ClashResponse {
  const today = input.today || todayInMalaysia()
  return buildClashResponse({
    date: input.date,
    month: input.month,
    today,
    guests: demoGuests(input.audience),
    commitments: demoCommitments(today),
  })
}
