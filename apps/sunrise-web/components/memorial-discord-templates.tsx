// Sunset memorial Discord templates. Uses muted embeds suited to community servers.

import type { DiscordEmbed, DiscordTemplateVars } from "@/components/discord-templates"

export type MemorialDiscordTemplateVars = DiscordTemplateVars & {
  honoreeName?: string
}

export interface MemorialDiscordTemplate {
  key: string
  label: string
  template: (vars: MemorialDiscordTemplateVars) => DiscordEmbed
}

const MEMORIAL_COLOR = 0x6272a4
const REMEMBRANCE_COLOR = 0x8a7f5c

function fields(eventTitle: string, eventDate?: string, eventLocation?: string) {
  return [
    { name: "Service", value: eventTitle, inline: true },
    { name: "When", value: eventDate || "To be confirmed", inline: true },
    { name: "Where", value: eventLocation || "To be confirmed", inline: true },
  ]
}

export const memorialDiscordTemplates: MemorialDiscordTemplate[] = [
  {
    key: "service",
    label: "Memorial Service",
    template: ({ eventTitle, eventDescription, eventDate, eventLocation, hostName, honoreeName }) => ({
      embeds: [
        {
          title: `🕊️ ${eventTitle || "Memorial Service"}`,
          description:
            eventDescription || `We invite you to join us in remembering ${honoreeName || "our loved one"}.`,
          color: MEMORIAL_COLOR,
          fields: fields(eventTitle || "Memorial Service", eventDate, eventLocation),
          footer: { text: `With gratitude, ${hostName || "The Family"}` },
          timestamp: new Date().toISOString(),
        },
      ],
    }),
  },
  {
    key: "condolence",
    label: "Condolence Note",
    template: ({ eventTitle, eventDescription, customMessage, hostName, honoreeName }) => ({
      embeds: [
        {
          title: `🕊️ ${eventTitle || `With sympathy${honoreeName ? ` - ${honoreeName}` : ""}`}`,
          description:
            customMessage ||
            eventDescription ||
            "We are deeply sorry for your loss. Please know we are holding you in our thoughts.",
          color: MEMORIAL_COLOR,
          footer: { text: `Respectfully, ${hostName || "The Family"}` },
          timestamp: new Date().toISOString(),
        },
      ],
    }),
  },
  {
    key: "gathering",
    label: "Private Gathering",
    template: ({ eventTitle, eventDescription, eventDate, eventLocation, hostName, honoreeName }) => ({
      embeds: [
        {
          title: `🕊️ ${eventTitle || "Private Family Gathering"}`,
          description:
            eventDescription ||
            `For invited guests only. We will gather privately to honour ${honoreeName || "our loved one"}.`,
          color: MEMORIAL_COLOR,
          fields: fields(eventTitle || "Private Gathering", eventDate, eventLocation),
          footer: { text: `With love, ${hostName || "The Family"}` },
          timestamp: new Date().toISOString(),
        },
      ],
    }),
  },
  {
    key: "remembrance",
    label: "Celebration of Life",
    template: ({ eventTitle, eventDescription, eventDate, eventLocation, hostName, honoreeName }) => ({
      embeds: [
        {
          title: `🌿 ${eventTitle || `Celebration of Life${honoreeName ? ` - ${honoreeName}` : ""}`}`,
          description:
            eventDescription ||
            `Please join us to share memories and celebrate the life of ${honoreeName || "our loved one"}.`,
          color: REMEMBRANCE_COLOR,
          fields: fields(eventTitle || "Celebration of Life", eventDate, eventLocation),
          footer: { text: `Warmly, ${hostName || "The Family"}` },
          timestamp: new Date().toISOString(),
        },
      ],
    }),
  },
  {
    key: "acknowledgement",
    label: "Acknowledgement & Thanks",
    template: ({ eventTitle, eventDescription, customMessage, hostName, honoreeName }) => ({
      embeds: [
        {
          title: `🕊️ ${eventTitle || "With Heartfelt Thanks"}`,
          description:
            customMessage ||
            eventDescription ||
            `Thank you for your kindness and support as we remembered ${honoreeName || "our loved one"}.`,
          color: MEMORIAL_COLOR,
          footer: { text: `With sincere gratitude, ${hostName || "The Family"}` },
          timestamp: new Date().toISOString(),
        },
      ],
    }),
  },
  {
    key: "generic",
    label: "General Notice",
    template: ({ eventTitle, eventDescription, customMessage, eventDate, eventLocation, hostName }) => ({
      embeds: [
        {
          title: `🕊️ ${eventTitle || "A Note From the Family"}`,
          description: customMessage || eventDescription || "We wanted to share this update with you directly.",
          color: MEMORIAL_COLOR,
          fields: fields(eventTitle || "General Notice", eventDate, eventLocation),
          footer: { text: `With appreciation, ${hostName || "The Family"}` },
          timestamp: new Date().toISOString(),
        },
      ],
    }),
  },
]

export const genericMemorialDiscordTemplate = memorialDiscordTemplates[5].template
