// Sunset memorial email templates for memorial and remembrance events.
// Tone is dignified and measured. Same variable shape as Sunrise email templates,
// plus an optional honoree name for memorial notices.

import type { EmailTemplateVars } from "@/components/email-templates"

export type MemorialEmailTemplateVars = EmailTemplateVars & {
  honoreeName?: string
}

const serif = "Georgia, 'Times New Roman', serif"

export const memorialServiceTemplate = ({
  firstName,
  eventTitle,
  eventDescription,
  eventDate,
  eventLocation,
  hostName,
  honoreeName,
}: MemorialEmailTemplateVars) => `
  <div style="font-family: ${serif}; background: #f6f5f8; padding: 32px; border-radius: 12px; max-width: 600px; margin: auto; color: #2e2a36;">
    <h1 style="color: #4a4458; font-size: 2em; margin-bottom: 0.2em;">${eventTitle || "Memorial Service"}</h1>
    <p style="font-size: 1.1em; color: #3d3849;">${firstName ? `Dear ${firstName},` : "Dear friend,"}</p>
    <p style="font-size: 1.1em; color: #3d3849;">We invite you to join us in remembering ${honoreeName || "our loved one"}.</p>
    ${eventDescription ? `<p style="font-size: 1.05em; color: #5b556b; margin: 1em 0;">${eventDescription}</p>` : ""}
    <p style="margin: 1.5em 0; font-size: 1.05em;">
      <b>When:</b> ${eventDate || "To be confirmed"}<br/>
      <b>Where:</b> ${eventLocation || "To be confirmed"}
    </p>
    <p style="font-size: 1.05em; color: #5b556b;">Your presence, in person or in thought, would mean a great deal to the family.</p>
    <div style="margin-top: 2em; color: #7a738c; font-size: 0.95em;">With gratitude,<br/>${hostName || "The Family"}</div>
  </div>
`

export const condolenceTemplate = ({
  firstName,
  eventTitle,
  eventDescription,
  hostName,
  honoreeName,
  customMessage,
}: MemorialEmailTemplateVars) => `
  <div style="font-family: ${serif}; background: #f6f5f8; padding: 32px; border-radius: 12px; max-width: 600px; margin: auto; color: #2e2a36;">
    <h1 style="color: #4a4458; font-size: 1.9em; margin-bottom: 0.2em;">${eventTitle || `With sympathy${honoreeName ? ` - ${honoreeName}` : ""}`}</h1>
    <p style="font-size: 1.1em; color: #3d3849;">${firstName ? `Dear ${firstName},` : "Dear friend,"}</p>
    <p style="font-size: 1.05em; color: #5b556b;">${customMessage || eventDescription || "We are deeply sorry for your loss. Please know we are holding you in our thoughts during this difficult time."}</p>
    <p style="font-size: 1.05em; color: #5b556b;">If it would bring comfort, messages for the family may be shared by replying to this note.</p>
    <div style="margin-top: 2em; color: #7a738c; font-size: 0.95em;">Respectfully,<br/>${hostName || "The Family"}</div>
  </div>
`

export const privateGatheringTemplate = ({
  firstName,
  eventTitle,
  eventDescription,
  eventDate,
  eventLocation,
  hostName,
  honoreeName,
}: MemorialEmailTemplateVars) => `
  <div style="font-family: ${serif}; background: #f6f5f8; padding: 32px; border-radius: 12px; max-width: 600px; margin: auto; color: #2e2a36;">
    <h1 style="color: #4a4458; font-size: 1.9em; margin-bottom: 0.2em;">${eventTitle || "Private Family Gathering"}</h1>
    <p style="font-size: 1.1em; color: #3d3849;">${firstName ? `Dear ${firstName},` : "Dear family,"}</p>
    <p style="font-size: 1.05em; color: #5b556b;">This message is for invited guests only. We will gather privately to honour ${honoreeName || "our loved one"}.</p>
    ${eventDescription ? `<p style="font-size: 1.05em; color: #5b556b; margin: 1em 0;">${eventDescription}</p>` : ""}
    <p style="margin: 1.5em 0; font-size: 1.05em;">
      <b>When:</b> ${eventDate || "To be confirmed"}<br/>
      <b>Where:</b> ${eventLocation || "To be confirmed"}
    </p>
    <p style="font-size: 1.05em; color: #5b556b;">Please reply only if you received this note directly from the family.</p>
    <div style="margin-top: 2em; color: #7a738c; font-size: 0.95em;">With love,<br/>${hostName || "The Family"}</div>
  </div>
`

export const celebrationOfLifeTemplate = ({
  firstName,
  eventTitle,
  eventDescription,
  eventDate,
  eventLocation,
  hostName,
  honoreeName,
}: MemorialEmailTemplateVars) => `
  <div style="font-family: ${serif}; background: #f8f6f1; padding: 32px; border-radius: 12px; max-width: 600px; margin: auto; color: #33302a;">
    <h1 style="color: #5a5344; font-size: 2em; margin-bottom: 0.2em;">${eventTitle || `Celebration of Life${honoreeName ? ` - ${honoreeName}` : ""}`}</h1>
    <p style="font-size: 1.1em; color: #45403a;">${firstName ? `Dear ${firstName},` : "Dear friend,"}</p>
    <p style="font-size: 1.05em; color: #5f594f;">Please join us as we gather to share memories and celebrate the life of ${honoreeName || "our loved one"}.</p>
    ${eventDescription ? `<p style="font-size: 1.05em; color: #5f594f; margin: 1em 0;">${eventDescription}</p>` : ""}
    <p style="margin: 1.5em 0; font-size: 1.05em;">
      <b>When:</b> ${eventDate || "To be confirmed"}<br/>
      <b>Where:</b> ${eventLocation || "To be confirmed"}
    </p>
    <p style="font-size: 1.05em; color: #5f594f;">Stories, photographs, and quiet company are all welcome.</p>
    <div style="margin-top: 2em; color: #857e70; font-size: 0.95em;">Warmly,<br/>${hostName || "The Family"}</div>
  </div>
`

export const acknowledgementTemplate = ({
  firstName,
  eventTitle,
  eventDescription,
  hostName,
  honoreeName,
  customMessage,
}: MemorialEmailTemplateVars) => `
  <div style="font-family: ${serif}; background: #f6f5f8; padding: 32px; border-radius: 12px; max-width: 600px; margin: auto; color: #2e2a36;">
    <h1 style="color: #4a4458; font-size: 1.9em; margin-bottom: 0.2em;">${eventTitle || "With Heartfelt Thanks"}</h1>
    <p style="font-size: 1.1em; color: #3d3849;">${firstName ? `Dear ${firstName},` : "Dear friend,"}</p>
    <p style="font-size: 1.05em; color: #5b556b;">${customMessage || eventDescription || `Thank you for your kindness, your presence, and your messages of support as we remembered ${honoreeName || "our loved one"}.`}</p>
    <p style="font-size: 1.05em; color: #5b556b;">Every call, visit, and note has been felt and appreciated more than words can say.</p>
    <div style="margin-top: 2em; color: #7a738c; font-size: 0.95em;">With sincere gratitude,<br/>${hostName || "The Family"}</div>
  </div>
`

export const memorialGenericTemplate = ({
  firstName,
  eventTitle,
  eventDescription,
  eventDate,
  eventLocation,
  hostName,
  customMessage,
}: MemorialEmailTemplateVars) => `
  <div style="font-family: ${serif}; background: #f6f5f8; padding: 32px; border-radius: 12px; max-width: 600px; margin: auto; color: #2e2a36;">
    <h1 style="color: #4a4458; font-size: 1.9em; margin-bottom: 0.2em;">${eventTitle || "A Note From the Family"}</h1>
    <p style="font-size: 1.1em; color: #3d3849;">${firstName ? `Dear ${firstName},` : "Dear friend,"}</p>
    <p style="font-size: 1.05em; color: #5b556b;">${customMessage || eventDescription || "We wanted to share this update with you directly."}</p>
    ${eventDate || eventLocation ? `<p style="margin: 1.5em 0; font-size: 1.05em;"><b>When:</b> ${eventDate || "To be confirmed"}<br/><b>Where:</b> ${eventLocation || "To be confirmed"}</p>` : ""}
    <div style="margin-top: 2em; color: #7a738c; font-size: 0.95em;">With appreciation,<br/>${hostName || "The Family"}</div>
  </div>
`

export const memorialEmailTemplates = [
  { key: "service", label: "Memorial Service", template: memorialServiceTemplate },
  { key: "condolence", label: "Condolence Note", template: condolenceTemplate },
  { key: "gathering", label: "Private Gathering", template: privateGatheringTemplate },
  { key: "remembrance", label: "Celebration of Life", template: celebrationOfLifeTemplate },
  { key: "acknowledgement", label: "Acknowledgement & Thanks", template: acknowledgementTemplate },
  { key: "generic", label: "General Notice", template: memorialGenericTemplate },
]
