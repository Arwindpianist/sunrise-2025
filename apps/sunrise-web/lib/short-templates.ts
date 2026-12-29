import type { BrandId } from "@repo/shared-types"
import { isIsoDate } from "./clash-logic"
import { clockTime, longDate, shortDate } from "./event-creator-copy"
import { normalizeSmsText } from "./sms-segments"

export type ShortVars = { first_name: string; event_title: string; date: string; time: string; venue: string }

export const SHORT_PLACEHOLDERS = ["{first_name}", "{event_title}", "{date}", "{time}", "{venue}"]
export const MAX_SHORT_MESSAGE = 480

/** Plain GSM-7 friendly copy. No links or phone numbers, which Malaysian carriers block. */
export const SHORT_TEMPLATES: Record<BrandId, Record<string, string>> = {
  sunrise: {
    birthday: "Hi {first_name}, come celebrate {event_title} on {date}, {time} at {venue}. Hope to see you there!",
    openHouse: "Hi {first_name}, you're welcome at our open house, {event_title}, on {date}, {time} at {venue}. Drop by!",
    wedding: "Dear {first_name}, you're invited to celebrate {event_title} on {date}, {time} at {venue}. We'd love to have you with us.",
    meeting: "Hi {first_name}, you're invited to {event_title} on {date}, {time} at {venue}. Please confirm with the organiser.",
    babyShower: "Hi {first_name}, join us for {event_title} on {date}, {time} at {venue}. We can't wait to see you!",
    generic: "Hi {first_name}, you're invited to {event_title} on {date}, {time} at {venue}. See you there!",
  },
  sunset: {
    service: "Dear {first_name}, {event_title} will be held on {date}, {time} at {venue}. Your presence would mean a great deal.",
    condolence: "Dear {first_name}, we are holding you in our thoughts. With deepest sympathy regarding {event_title}.",
    gathering: "Dear {first_name}, a private gathering, {event_title}, will take place on {date}, {time} at {venue}.",
    remembrance: "Dear {first_name}, please join us for {event_title} on {date}, {time} at {venue} as we remember together.",
    acknowledgement: "Dear {first_name}, thank you for your kindness and support. With gratitude from the family regarding {event_title}.",
    generic: "Dear {first_name}, {event_title} will take place on {date}, {time} at {venue}.",
  },
}

export function isTemplateKey(brand: BrandId, key: unknown): key is string {
  return typeof key === "string" && Object.prototype.hasOwnProperty.call(SHORT_TEMPLATES[brand], key)
}

export function shortTemplate(brand: BrandId, key?: string | null): string {
  return SHORT_TEMPLATES[brand][isTemplateKey(brand, key) ? key : "generic"]
}

/** Splits a datetime-local value into its wall-clock parts. */
export function localParts(value: unknown): { local_date: string; local_time: string } | null {
  const match = typeof value === "string" ? /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(value) : null
  return match && isIsoDate(match[1]) ? { local_date: match[1], local_time: match[2] } : null
}

/** "Saturday, 20 March 2027, 7:00 PM" */
export function describeEventTime(date: string, time: string) {
  return `${longDate(date)} ${date.slice(0, 4)}, ${clockTime(time)}`
}

export function shortVars(input: { firstName?: string | null; title: string; date: string; time: string; venue?: string | null }): ShortVars {
  return {
    first_name: input.firstName?.trim() || "there",
    event_title: input.title.trim(),
    date: isIsoDate(input.date) ? shortDate(input.date) : input.date,
    time: clockTime(input.time) || input.time,
    venue: input.venue?.trim() || "",
  }
}

export function fillShortTemplate(template: string, vars: ShortVars): string {
  // Drop the venue clause cleanly when there is none.
  const text = vars.venue ? template : template.replace(/,?\s+(?:at|@)\s*\{venue\}/g, "")
  return normalizeSmsText(
    text.replace(/\{(first_name|event_title|date|time|venue)\}/g, (_, key: keyof ShortVars) => vars[key] || "TBA"),
  ).trim()
}
