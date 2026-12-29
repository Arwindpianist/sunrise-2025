import type { ContactCategory } from "@/components/events/create/types"
import {
  addDays,
  buildClashResponse,
  todayInMalaysia,
  type ClashGuest,
  type ClashResponse,
  type Commitment,
} from "@/lib/clash-logic"
import { MEMORIAL_DEMO_CONTACTS } from "@repo/marketing"

export const SUNSET_DEMO_CATEGORIES: ContactCategory[] = [
  { id: "cat-family", name: "Immediate family", color: "#6272a4" },
  { id: "cat-extended", name: "Extended family & friends", color: "#bd93f9" },
  { id: "cat-community", name: "Community / workplace", color: "#8be9fd" },
  { id: "cat-service", name: "Service providers", color: "#94a3b8" },
]

export function countSunsetDemoRecipients(categoryId: string) {
  if (categoryId === "all") return MEMORIAL_DEMO_CONTACTS.length
  return MEMORIAL_DEMO_CONTACTS.filter((contact) => contact.categoryIds.includes(categoryId)).length
}

function demoGuests(audience: string): ClashGuest[] {
  const contacts =
    !audience || audience === "all"
      ? MEMORIAL_DEMO_CONTACTS
      : MEMORIAL_DEMO_CONTACTS.filter((contact) => contact.categoryIds.includes(audience))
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
    { contactId: "2", start: clashDay, end: clashDay, category: "event", source: "sunrise_event" },
    { contactId: "3", start: travelDay, end: travelDay, category: "travel", source: "self_declared" },
    { contactId: "4", start: eventDay, end: eventDay, category: "event", source: "calendar" },
    { contactId: "5", start: clashDay, end: clashDay, category: "busy", source: "calendar" },
  ]
}

/** Local sample clashes for the signed-out Sunset demo. Never calls the live clashes API. */
export function buildSunsetDemoClashResponse(input: {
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
