import { sendEmail } from "@/lib/zoho-email"
import { db } from "@/lib/db"
import {
  canSendMarketingEmail,
  filterMarketingRecipients,
  listMarketingRecipients,
  loadMarketingRecipientByEmail,
  type MarketingRecipient,
} from "@/lib/marketing-consent"

/** Newsletter and promotional mail only. Transactional sends must not use this helper. */
export async function sendMarketingEmail(options: {
  to: string
  subject: string
  html: string
}): Promise<{ sent: boolean; skipped: boolean }> {
  const recipient = await loadMarketingRecipientByEmail(db, options.to)
  if (!canSendMarketingEmail(recipient)) {
    return { sent: false, skipped: true }
  }
  const sent = await sendEmail({
    to: options.to,
    subject: options.subject,
    html: options.html,
  })
  return { sent, skipped: false }
}

export async function selectMarketingAudience(
  candidates?: MarketingRecipient[],
): Promise<MarketingRecipient[]> {
  if (candidates) return filterMarketingRecipients(candidates)
  return listMarketingRecipients(db)
}
