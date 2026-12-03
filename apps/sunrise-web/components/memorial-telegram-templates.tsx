// Sunset memorial Telegram templates. Calm, measured wording for memorial outreach.

import type { TelegramTemplateVars } from "@/components/telegram-templates"

export type MemorialTelegramTemplateVars = TelegramTemplateVars & {
  honoreeName?: string
}

export interface MemorialTelegramTemplate {
  key: string
  label: string
  template: (vars: MemorialTelegramTemplateVars) => string
}

export const memorialTelegramTemplates: MemorialTelegramTemplate[] = [
  {
    key: "service",
    label: "Memorial Service",
    template: ({ firstName, eventTitle, eventDescription, eventDate, eventLocation, hostName, honoreeName }) => `
🕊️ <b>${eventTitle || "Memorial Service"}</b>

Dear ${firstName || "friend"},

We invite you to join us in remembering ${honoreeName || "our loved one"}.

<b>When:</b> ${eventDate || "To be confirmed"}
<b>Where:</b> ${eventLocation || "To be confirmed"}

${eventDescription || "Your presence, in person or in thought, would mean a great deal to the family."}

With gratitude,
${hostName || "The Family"}
    `.trim(),
  },
  {
    key: "condolence",
    label: "Condolence Note",
    template: ({ firstName, eventTitle, customMessage, eventDescription, hostName, honoreeName }) => `
🕊️ <b>${eventTitle || `With sympathy${honoreeName ? ` - ${honoreeName}` : ""}`}</b>

Dear ${firstName || "friend"},

${customMessage || eventDescription || "We are deeply sorry for your loss. Please know we are holding you in our thoughts during this difficult time."}

Respectfully,
${hostName || "The Family"}
    `.trim(),
  },
  {
    key: "gathering",
    label: "Private Gathering",
    template: ({ firstName, eventTitle, eventDescription, eventDate, eventLocation, hostName, honoreeName }) => `
🕊️ <b>${eventTitle || "Private Family Gathering"}</b>

Dear ${firstName || "family"},

This message is for invited guests only. We will gather privately to honour ${honoreeName || "our loved one"}.

<b>When:</b> ${eventDate || "To be confirmed"}
<b>Where:</b> ${eventLocation || "To be confirmed"}

${eventDescription || "Please reply only if you received this note directly from the family."}

With love,
${hostName || "The Family"}
    `.trim(),
  },
  {
    key: "remembrance",
    label: "Celebration of Life",
    template: ({ firstName, eventTitle, eventDescription, eventDate, eventLocation, hostName, honoreeName }) => `
🌿 <b>${eventTitle || `Celebration of Life${honoreeName ? ` - ${honoreeName}` : ""}`}</b>

Dear ${firstName || "friend"},

Please join us as we share memories and celebrate the life of ${honoreeName || "our loved one"}.

<b>When:</b> ${eventDate || "To be confirmed"}
<b>Where:</b> ${eventLocation || "To be confirmed"}

${eventDescription || "Stories, photographs, and quiet company are all welcome."}

Warmly,
${hostName || "The Family"}
    `.trim(),
  },
  {
    key: "acknowledgement",
    label: "Acknowledgement & Thanks",
    template: ({ firstName, eventTitle, customMessage, eventDescription, hostName, honoreeName }) => `
🕊️ <b>${eventTitle || "With Heartfelt Thanks"}</b>

Dear ${firstName || "friend"},

${customMessage || eventDescription || `Thank you for your kindness, presence, and messages of support as we remembered ${honoreeName || "our loved one"}.`}

With sincere gratitude,
${hostName || "The Family"}
    `.trim(),
  },
  {
    key: "generic",
    label: "General Notice",
    template: ({ firstName, eventTitle, customMessage, eventDescription, eventDate, eventLocation, hostName }) => `
🕊️ <b>${eventTitle || "A Note From the Family"}</b>

Dear ${firstName || "friend"},

${customMessage || eventDescription || "We wanted to share this update with you directly."}

${eventDate || eventLocation ? `<b>When:</b> ${eventDate || "To be confirmed"}\n<b>Where:</b> ${eventLocation || "To be confirmed"}` : ""}

With appreciation,
${hostName || "The Family"}
    `.trim(),
  },
]

export const genericMemorialTelegramTemplate = memorialTelegramTemplates[5].template
