// Sunset memorial Slack templates. Quiet Block Kit layout for workplaces and communities.

import type { SlackMessage, SlackTemplateVars } from "@/components/slack-templates"

export type MemorialSlackTemplateVars = SlackTemplateVars & {
  honoreeName?: string
}

export interface MemorialSlackTemplate {
  key: string
  label: string
  template: (vars: MemorialSlackTemplateVars) => SlackMessage
}

function notice(vars: MemorialSlackTemplateVars, opts: { emoji: string; body: string; showFields?: boolean }): SlackMessage {
  const title = vars.eventTitle || "A Note From the Family"
  const blocks: SlackMessage["blocks"] = [
    {
      type: "header",
      text: { type: "plain_text", text: `${opts.emoji} ${title}`, emoji: true },
    },
    {
      type: "section",
      text: { type: "mrkdwn", text: opts.body },
    },
  ]

  if (opts.showFields) {
    blocks.push({
      type: "section",
      fields: [
        { type: "mrkdwn", text: `*When:*\n${vars.eventDate || "To be confirmed"}` },
        { type: "mrkdwn", text: `*Where:*\n${vars.eventLocation || "To be confirmed"}` },
      ],
    })
  }

  blocks.push(
    {
      type: "section",
      text: { type: "mrkdwn", text: `*From:* ${vars.hostName || "The Family"}` },
    },
    { type: "divider" },
    {
      type: "context",
      elements: [{ type: "mrkdwn", text: "Please reply to the family directly with any questions." }],
    },
  )

  return { text: `${opts.emoji} *${title}*`, blocks }
}

export const memorialSlackTemplates: MemorialSlackTemplate[] = [
  {
    key: "service",
    label: "Memorial Service",
    template: (vars) =>
      notice(vars, {
        emoji: "🕊️",
        body: vars.eventDescription || `We invite you to join us in remembering ${vars.honoreeName || "our loved one"}.`,
        showFields: true,
      }),
  },
  {
    key: "condolence",
    label: "Condolence Note",
    template: (vars) =>
      notice(vars, {
        emoji: "🕊️",
        body:
          vars.customMessage ||
          vars.eventDescription ||
          "We are deeply sorry for your loss. Please know we are holding you in our thoughts during this difficult time.",
      }),
  },
  {
    key: "gathering",
    label: "Private Gathering",
    template: (vars) =>
      notice(vars, {
        emoji: "🕊️",
        body:
          vars.eventDescription ||
          `For invited guests only. We will gather privately to honour ${vars.honoreeName || "our loved one"}.`,
        showFields: true,
      }),
  },
  {
    key: "remembrance",
    label: "Celebration of Life",
    template: (vars) =>
      notice(vars, {
        emoji: "🌿",
        body:
          vars.eventDescription ||
          `Please join us to share memories and celebrate the life of ${vars.honoreeName || "our loved one"}.`,
        showFields: true,
      }),
  },
  {
    key: "acknowledgement",
    label: "Acknowledgement & Thanks",
    template: (vars) =>
      notice(vars, {
        emoji: "🕊️",
        body:
          vars.customMessage ||
          vars.eventDescription ||
          `Thank you for your kindness and support as we remembered ${vars.honoreeName || "our loved one"}.`,
      }),
  },
  {
    key: "generic",
    label: "General Notice",
    template: (vars) =>
      notice(vars, {
        emoji: "🕊️",
        body: vars.customMessage || vars.eventDescription || "We wanted to share this update with you directly.",
        showFields: Boolean(vars.eventDate || vars.eventLocation),
      }),
  },
]

export const genericMemorialSlackTemplate = memorialSlackTemplates[5].template
