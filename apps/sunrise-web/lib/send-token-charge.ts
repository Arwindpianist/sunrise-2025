import { CHANNEL_BURN_BY_TYPE } from "@/lib/financial-model"

export type SendChannelFlags = {
  sendEmail?: boolean
  sendTelegram?: boolean
  sendDiscord?: boolean
  sendSlack?: boolean
}

export type SendTokenCharge = {
  recipients: number
  tokens: number
  breakdown: {
    email: number
    telegram: number
    discord: number
    slack: number
  }
}

/**
 * Preview the wallet debit using the same burn rates `recordUsage` charges.
 * Email/Telegram bill per successful recipient. Discord and Slack bill one message each.
 */
export function estimateSendTokenCharge(
  flags: SendChannelFlags,
  counts: { emailRecipients?: number; telegramRecipients?: number },
): SendTokenCharge {
  const email = flags.sendEmail ? Math.max(0, counts.emailRecipients ?? 0) * CHANNEL_BURN_BY_TYPE.email : 0
  const telegram = flags.sendTelegram
    ? Math.max(0, counts.telegramRecipients ?? 0) * CHANNEL_BURN_BY_TYPE.telegram
    : 0
  const discord = flags.sendDiscord ? CHANNEL_BURN_BY_TYPE.discord : 0
  const slack = flags.sendSlack ? CHANNEL_BURN_BY_TYPE.slack : 0
  const tokens = email + telegram + discord + slack
  const recipients = Math.max(counts.emailRecipients ?? 0, counts.telegramRecipients ?? 0)
  return {
    recipients,
    tokens,
    breakdown: { email, telegram, discord, slack },
  }
}

export function formatSendConfirmCopy(charge: SendTokenCharge): string {
  const recipientLabel = charge.recipients === 1 ? "1 contact" : `${charge.recipients.toLocaleString("en-MY")} contacts`
  const tokenLabel = charge.tokens === 1 ? "1 token" : `${charge.tokens.toLocaleString("en-MY")} tokens`
  return `Send to ${recipientLabel}, using ${tokenLabel}.`
}
