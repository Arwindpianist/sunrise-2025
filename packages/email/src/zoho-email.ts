import nodemailer from "nodemailer"

interface EmailOptions {
  to: string
  subject: string
  html: string
  from?: string
  /** Extra SMTP headers (e.g. List-Unsubscribe for bulk invites). */
  headers?: Record<string, string>
}

const DEFAULT_FROM_EMAIL =
  process.env.OUTGOING_EMAIL_FROM ||
  process.env.ZOHO_EMAIL_USER ||
  "marketing@sunrise-2025.com"

const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.ZOHO_SMTP_HOST || "smtp.zoho.com",
    port: parseInt(process.env.ZOHO_SMTP_PORT || "587"),
    secure: false,
    auth: {
      user: process.env.ZOHO_EMAIL_USER!,
      pass: process.env.ZOHO_EMAIL_PASSWORD!,
    },
  })
}

export async function sendEmail(options: EmailOptions): Promise<boolean> {
  try {
    const transporter = createTransporter()
    const info = await transporter.sendMail({
      from: options.from || DEFAULT_FROM_EMAIL,
      to: options.to,
      subject: options.subject,
      html: options.html,
      headers: options.headers,
    })
    console.log("Email sent successfully:", info.messageId)
    return true
  } catch (error) {
    console.error("Error sending email:", error)
    return false
  }
}

export { DEFAULT_FROM_EMAIL }

export type EmailBrandId = "sunrise" | "sunset"

type EmailBrandMeta = {
  name: string
  team: string
  supportEmail: string
  site: string
  welcomeMark: string
  tagline: string
  motto: string
  activity: string
  community: string
  headerGradient: string
  ctaGradient: string
  accent: string
}

const EMAIL_BRANDS: Record<EmailBrandId, EmailBrandMeta> = {
  sunrise: {
    name: "Sunrise",
    team: "The Sunrise Team",
    supportEmail: "support@sunrise-2025.com",
    site: "https://sunrise-2025.com",
    welcomeMark: " 🌅",
    tagline: "Sunrise - Event Management Platform",
    motto: "Create, connect, and celebrate with ease",
    activity: "creating amazing events and connecting with your contacts",
    community: "Sunrise community",
    headerGradient: "linear-gradient(135deg, #f97316 0%, #fb923c 55%, #fdba74 100%)",
    ctaGradient: "linear-gradient(135deg, #f97316 0%, #fb923c 100%)",
    accent: "#f97316",
  },
  sunset: {
    name: "Sunset",
    team: "The Sunset Team",
    supportEmail: "support@sunset-2025.com",
    site: "https://sunset-2025.com",
    welcomeMark: "",
    tagline: "Sunset - Memorials & Remembrance",
    motto: "Communicate with care and dignity",
    activity: "coordinating memorial notices and staying connected with family",
    community: "Sunset community",
    headerGradient: "linear-gradient(135deg, #4a5568 0%, #6272a4 55%, #8b7ec8 100%)",
    ctaGradient: "linear-gradient(135deg, #6272a4 0%, #8b7ec8 100%)",
    accent: "#6272a4",
  },
}

export function getEmailBrand(brand: EmailBrandId = "sunrise"): EmailBrandMeta {
  return EMAIL_BRANDS[brand] ?? EMAIL_BRANDS.sunrise
}

export function brandSiteUrl(brand: EmailBrandId): string {
  const meta = getEmailBrand(brand)
  return brand === "sunset" ? meta.site : process.env.NEXT_PUBLIC_SITE_URL || meta.site
}

export function escapeEmailHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

function footerNote(brand: EmailBrandId, reason: string): string {
  const meta = getEmailBrand(brand)
  const site = brandSiteUrl(brand)
  return `
        <div style="background: #f8f9fa; padding: 22px 24px; text-align: center; color: #666; font-size: 12px; border-top: 1px solid #eee;">
          <p style="margin: 0 0 8px 0; font-weight: 600; color: #444;">${meta.tagline}</p>
          <p style="margin: 0 0 8px 0;">${meta.motto}</p>
          <p style="margin: 0 0 8px 0;">
            ${reason}<br>
            Questions? Contact us at
            <a href="mailto:${meta.supportEmail}" style="color: ${meta.accent};">${meta.supportEmail}</a>
          </p>
          <p style="margin: 0;">
            <a href="${site}" style="color: ${meta.accent};">${site.replace(/^https?:\/\//, "")}</a>
          </p>
        </div>`
}

function brandHeader(brand: EmailBrandId, title: string, subtitle?: string): string {
  const meta = getEmailBrand(brand)
  const site = brandSiteUrl(brand)
  // PNG for client compatibility (Gmail/Outlook ignore SVG images).
  const logoUrl =
    brand === "sunset" ? `${site}/email-logo-sunset.png` : `${site}/email-logo-sunrise.png`
  return `
        <div style="background: ${meta.headerGradient}; padding: 32px 28px; text-align: center; color: #ffffff;">
          <img src="${logoUrl}" alt="${meta.name}" width="40" height="40" style="display:inline-block;margin:0 0 12px 0;border:0;" />
          <p style="margin: 0 0 8px 0; font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; opacity: 0.92; font-family: Arial, sans-serif;">
            ${meta.name}${meta.welcomeMark}
          </p>
          <h1 style="margin: 0; font-size: 26px; font-weight: 700; line-height: 1.3; font-family: Georgia, 'Times New Roman', serif;">
            ${title}
          </h1>
          ${
            subtitle
              ? `<p style="margin: 12px 0 0 0; font-size: 15px; opacity: 0.95; font-family: Arial, sans-serif;">${subtitle}</p>`
              : ""
          }
        </div>`
}

function brandCta(brand: EmailBrandId, href: string, label: string): string {
  const meta = getEmailBrand(brand)
  return `
          <div style="text-align: center; margin: 28px 0;">
            <a href="${href}"
               style="background: ${meta.ctaGradient}; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 999px; display: inline-block; font-weight: 700; font-size: 14px; font-family: Arial, sans-serif;">
              ${label}
            </a>
          </div>`
}

function brandShell(
  brand: EmailBrandId,
  opts: {
    title: string
    subtitle?: string
    bodyHtml: string
    reason: string
  },
): string {
  return `
      <div style="font-family: Georgia, 'Times New Roman', serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #eee;">
        ${brandHeader(brand, opts.title, opts.subtitle)}
        <div style="padding: 32px 28px; font-family: Arial, Helvetica, sans-serif;">
          ${opts.bodyHtml}
        </div>
        ${footerNote(brand, opts.reason)}
      </div>`
}

/** Brand wrapper for bulk invitation HTML (logo header + recipient-facing footer). */
export function wrapInvitationEmailHtml(
  brand: EmailBrandId,
  opts: { eventTitle: string; bodyHtml: string },
): string {
  const meta = getEmailBrand(brand)
  const safeTitle = escapeEmailHtml(opts.eventTitle)
  // Recipients are contacts, not account holders — point opt-out at support, not /dashboard/settings.
  return brandShell(brand, {
    title: brand === "sunset" ? "Memorial notice" : "You're invited",
    subtitle: safeTitle,
    bodyHtml: opts.bodyHtml,
    reason: `You're receiving this because someone shared “${safeTitle}” via ${meta.name}. To stop receiving messages like this, reply to this email or contact <a href="mailto:${meta.supportEmail}" style="color: ${meta.accent};">${meta.supportEmail}</a> with subject “Unsubscribe”.`,
  })
}

function summaryBox(
  title: string,
  rows: Array<{ label: string; value: string }>,
  tone: "neutral" | "success" | "warn" | "info" = "neutral",
): string {
  const tones = {
    neutral: { bg: "#f8f9fa", border: "#e9ecef", color: "#495057" },
    success: { bg: "#d4edda", border: "#c3e6cb", color: "#155724" },
    warn: { bg: "#fff3cd", border: "#ffeeba", color: "#856404" },
    info: { bg: "#eef2ff", border: "#c7d2fe", color: "#3730a3" },
  }[tone]
  return `
          <div style="background: ${tones.bg}; border: 1px solid ${tones.border}; padding: 20px; border-radius: 10px; margin: 20px 0;">
            <p style="margin: 0 0 12px 0; color: ${tones.color}; font-size: 13px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase;">
              ${title}
            </p>
            ${rows
              .map(
                (row) => `
            <p style="margin: 6px 0; color: ${tones.color}; font-size: 15px;">
              <strong>${row.label}:</strong> ${row.value}
            </p>`,
              )
              .join("")}
          </div>`
}

function greeting(userName: string): string {
  return `<p style="color: #333; font-size: 18px; margin: 0 0 16px 0;">Hi ${escapeEmailHtml(userName)},</p>`
}

function signOff(brand: EmailBrandId): string {
  const meta = getEmailBrand(brand)
  return `
          <p style="color: #555; line-height: 1.65; margin: 0; font-size: 15px;">
            Warm regards,<br>
            <strong>${meta.team}</strong>${meta.welcomeMark}
          </p>`
}

export const emailTemplates = {
  subscriptionConfirmation: (
    userName: string,
    tier: string,
    amount: number,
    brand: EmailBrandId = "sunrise",
  ) => {
    const meta = getEmailBrand(brand)
    const site = brandSiteUrl(brand)
    const tierLabel = tier ? tier.charAt(0).toUpperCase() + tier.slice(1) : "Unknown"
    return {
      subject: `Welcome to ${meta.name}! Your ${tierLabel} subscription is active`,
      html: brandShell(brand, {
        title: `Welcome to ${meta.name}!`,
        subtitle: "Your subscription is now active",
        reason: `This email was sent because you subscribed to ${meta.name}.`,
        bodyHtml: `
          ${greeting(userName)}
          <p style="color: #555; line-height: 1.65; margin: 0 0 16px 0; font-size: 15px;">
            Thank you for subscribing to ${meta.name}. Your <strong>${escapeEmailHtml(tierLabel)}</strong> plan is active.
          </p>
          ${summaryBox("Subscription details", [
            { label: "Plan", value: escapeEmailHtml(tierLabel) },
            { label: "Amount", value: `RM${amount.toFixed(2)}` },
            { label: "Status", value: "Active" },
          ], "info")}
          <p style="color: #555; line-height: 1.65; margin: 0 0 8px 0; font-size: 15px;">
            You now have access to the features included in your plan. Start ${meta.activity}.
          </p>
          ${brandCta(brand, `${site}/dashboard`, "Go to Dashboard")}
          ${signOff(brand)}
        `,
      }),
    }
  },

  tokenLimitWarning: (
    userName: string,
    currentTier: string,
    currentBalance: number,
    limit: number,
    brand: EmailBrandId = "sunrise",
  ) => {
    const meta = getEmailBrand(brand)
    const site = brandSiteUrl(brand)
    const remaining = Math.max(0, limit - currentBalance)
    return {
      subject: `${meta.name}: you're approaching your token limit`,
      html: brandShell(brand, {
        title: "Token limit warning",
        subtitle: "Consider topping up or upgrading soon",
        reason: `This email was sent because you're approaching your ${meta.name} token limit.`,
        bodyHtml: `
          ${greeting(userName)}
          <p style="color: #555; line-height: 1.65; margin: 0 0 16px 0; font-size: 15px;">
            You're approaching the included token allocation on your <strong>${escapeEmailHtml(currentTier)}</strong> plan.
          </p>
          ${summaryBox(
            "Current status",
            [
              { label: "Current balance", value: `${currentBalance} tokens` },
              { label: "Plan limit", value: `${limit} tokens` },
              { label: "Remaining", value: `${remaining} tokens` },
            ],
            "warn",
          )}
          <p style="color: #555; line-height: 1.65; margin: 0 0 8px 0; font-size: 15px;">
            To keep messaging without interruption, top up tokens or upgrade to a plan with a higher monthly allocation and clear top-up rates.
          </p>
          ${brandCta(brand, `${site}/pricing`, "View plans")}
          ${signOff(brand)}
        `,
      }),
    }
  },

  monthlyTokenCredit: (
    userName: string,
    tier: string,
    tokensCredited: number,
    newBalance: number,
    brand: EmailBrandId = "sunrise",
  ) => {
    const meta = getEmailBrand(brand)
    const site = brandSiteUrl(brand)
    const tierLabel = tier ? tier.charAt(0).toUpperCase() + tier.slice(1) : "Unknown"
    return {
      subject: `Your ${meta.name} monthly tokens have been credited`,
      html: brandShell(brand, {
        title: "Monthly tokens credited",
        subtitle: `Your ${tierLabel} plan allocation is ready`,
        reason: `This email was sent because your ${meta.name} monthly tokens were credited.`,
        bodyHtml: `
          ${greeting(userName)}
          <p style="color: #555; line-height: 1.65; margin: 0 0 16px 0; font-size: 15px;">
            Your monthly token allocation has been credited to your ${meta.name} wallet.
          </p>
          ${summaryBox(
            "Token credit summary",
            [
              { label: "Plan", value: escapeEmailHtml(tierLabel) },
              { label: "Tokens credited", value: `${tokensCredited} tokens` },
              { label: "New balance", value: `${newBalance} tokens` },
            ],
            "success",
          )}
          <p style="color: #555; line-height: 1.65; margin: 0 0 8px 0; font-size: 15px;">
            You're all set to continue ${meta.activity}.
          </p>
          ${brandCta(brand, `${site}/dashboard/balance`, "View your balance")}
          ${signOff(brand)}
        `,
      }),
    }
  },

  complimentaryTokens: (
    userName: string,
    tokensCredited: number,
    newBalance: number,
    customMessage: string,
    brand: EmailBrandId = "sunrise",
  ) => {
    const meta = getEmailBrand(brand)
    const site = brandSiteUrl(brand)
    const isSunset = brand === "sunset"
    const safeMessage = customMessage ? escapeEmailHtml(customMessage) : ""
    return {
      subject: isSunset
        ? `Complimentary tokens added to your Sunset account`
        : `Special gift: complimentary tokens from Sunrise`,
      html: brandShell(brand, {
        title: isSunset ? "Complimentary tokens added" : `Special gift from Sunrise!`,
        subtitle: "We've added complimentary tokens to your account",
        reason: `This email was sent because complimentary tokens were added to your ${meta.name} account.`,
        bodyHtml: `
          ${greeting(userName)}
          <p style="color: #555; line-height: 1.65; margin: 0 0 16px 0; font-size: 15px;">
            As a valued member of the ${meta.community}, we've added
            <strong>${tokensCredited} complimentary token${tokensCredited === 1 ? "" : "s"}</strong>
            to your account.
          </p>
          ${
            safeMessage
              ? `
          <div style="background: #eef6ff; border: 1px solid #bfdbfe; padding: 20px; border-radius: 10px; margin: 20px 0;">
            <p style="margin: 0 0 8px 0; color: #1e40af; font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em;">A special message</p>
            <p style="margin: 0; color: #1e3a8a; font-style: italic;">"${safeMessage}"</p>
          </div>`
              : ""
          }
          ${summaryBox(
            "Token credit summary",
            [
              { label: "Tokens added", value: `${tokensCredited} tokens` },
              { label: "New balance", value: `${newBalance} tokens` },
              { label: "Type", value: "Complimentary gift" },
            ],
            "success",
          )}
          <p style="color: #555; line-height: 1.65; margin: 0 0 8px 0; font-size: 15px;">
            These tokens are yours to use for messaging. Continue ${meta.activity}.
          </p>
          ${brandCta(brand, `${site}/dashboard`, "Go to Dashboard")}
          ${signOff(brand)}
        `,
      }),
    }
  },

  adminTokenBalanceUpdate: (
    userName: string,
    oldBalance: number,
    newBalance: number,
    brand: EmailBrandId = "sunrise",
  ) => {
    const meta = getEmailBrand(brand)
    const isSunset = brand === "sunset"
    const site = brandSiteUrl(brand)
    const delta = newBalance - oldBalance
    const increased = delta > 0
    const absDelta = Math.abs(delta)

    const headerTitle = increased
      ? isSunset
        ? "Your token balance was updated"
        : `Tokens added to your ${meta.name} wallet`
      : isSunset
        ? "Your token balance was adjusted"
        : `Your ${meta.name} token balance was updated`

    const lead = increased
      ? isSunset
        ? `We've carefully updated your account with <strong>${absDelta} additional token${absDelta === 1 ? "" : "s"}</strong> so you can continue coordinating notices with ease.`
        : `Great news — we've added <strong>${absDelta} token${absDelta === 1 ? "" : "s"}</strong> to your ${meta.name} wallet so you can keep ${meta.activity}.`
      : isSunset
        ? `Your wallet balance has been adjusted by our team. Your available tokens are shown below.`
        : `Your ${meta.name} wallet balance was updated by our team. Here's the latest summary.`

    return {
      subject: increased
        ? isSunset
          ? `Token balance updated on Sunset (+${absDelta})`
          : `Your Sunrise wallet received +${absDelta} token${absDelta === 1 ? "" : "s"}`
        : isSunset
          ? `Token balance adjusted on Sunset`
          : `Your Sunrise token balance was updated`,
      html: brandShell(brand, {
        title: headerTitle,
        subtitle: meta.motto,
        reason: `This email was sent because your ${meta.name} token balance was updated by our team.`,
        bodyHtml: `
          ${greeting(userName)}
          <p style="color: #555; line-height: 1.65; margin: 0 0 16px 0; font-size: 15px;">
            ${lead}
          </p>
          ${summaryBox(
            "Balance summary",
            [
              { label: "Previous balance", value: `${oldBalance} token${oldBalance === 1 ? "" : "s"}` },
              { label: "Change", value: `${increased ? "+" : "−"}${absDelta} token${absDelta === 1 ? "" : "s"}` },
              { label: "New balance", value: `${newBalance} token${newBalance === 1 ? "" : "s"}` },
            ],
            increased ? "success" : "warn",
          )}
          <p style="color: #555; line-height: 1.65; margin: 0 0 8px 0; font-size: 15px;">
            ${
              increased
                ? `You can use these tokens anytime for messaging on ${meta.name}. Continue ${meta.activity}.`
                : `You can review your wallet and recent activity anytime in your ${meta.name} dashboard.`
            }
          </p>
          ${brandCta(brand, `${site}/dashboard/balance`, "View your balance")}
          ${signOff(brand)}
        `,
      }),
    }
  },

  passwordReset: (resetUrl: string, brand: EmailBrandId = "sunrise") => {
    const meta = getEmailBrand(brand)
    return {
      subject: `Reset your ${meta.name} password`,
      html: brandShell(brand, {
        title: "Reset your password",
        subtitle: `A password reset was requested for your ${meta.name} account`,
        reason: `This email was sent because a password reset was requested for a ${meta.name} account.`,
        bodyHtml: `
          <p style="color: #555; line-height: 1.65; margin: 0 0 16px 0; font-size: 15px;">
            We received a request to reset your ${meta.name} account password. Use the button below to choose a new password.
          </p>
          ${brandCta(brand, resetUrl, "Reset password")}
          <p style="color: #666; line-height: 1.65; margin: 0 0 16px 0; font-size: 13px;">
            This link expires in 1 hour. If you did not request this, you can ignore this email.
          </p>
          <p style="color: #888; line-height: 1.5; margin: 0; font-size: 12px; word-break: break-all;">
            Or copy this link:<br>${escapeEmailHtml(resetUrl)}
          </p>
          ${signOff(brand)}
        `,
      }),
    }
  },

  supportReply: (
    userName: string,
    originalSubject: string,
    originalMessage: string,
    replyMessage: string,
    enquiryId: string,
    brand: EmailBrandId = "sunrise",
  ) => {
    const meta = getEmailBrand(brand)
    const site = brandSiteUrl(brand)
    return {
      subject: `Re: ${originalSubject}`,
      html: brandShell(brand, {
        title: `${meta.name} support response`,
        subtitle: "We've replied to your enquiry",
        reason: `This email was sent in response to your ${meta.name} support enquiry (ID: ${escapeEmailHtml(enquiryId)}).`,
        bodyHtml: `
          <p style="color: #333; font-size: 18px; margin: 0 0 16px 0;">
            Dear ${escapeEmailHtml(userName || "Valued Customer")},
          </p>
          <p style="color: #555; line-height: 1.65; margin: 0 0 16px 0; font-size: 15px;">
            Thank you for contacting ${meta.name} support. Here is our response to your enquiry:
          </p>
          <div style="background: #f8f9fa; border-left: 4px solid ${meta.accent}; padding: 16px 18px; border-radius: 0 8px 8px 0; margin: 20px 0;">
            <p style="margin: 0 0 8px 0; color: #333; font-weight: 700; font-size: 13px; text-transform: uppercase; letter-spacing: 0.04em;">Your original enquiry</p>
            <p style="margin: 0 0 8px 0; color: #555; font-size: 14px;"><strong>Subject:</strong> ${escapeEmailHtml(originalSubject)}</p>
            <p style="margin: 0; color: #555; font-size: 14px; white-space: pre-wrap;">${escapeEmailHtml(originalMessage)}</p>
          </div>
          <div style="background: #f0fdf4; border-left: 4px solid #16a34a; padding: 16px 18px; border-radius: 0 8px 8px 0; margin: 20px 0;">
            <p style="margin: 0 0 8px 0; color: #166534; font-weight: 700; font-size: 13px; text-transform: uppercase; letter-spacing: 0.04em;">Our response</p>
            <p style="margin: 0; color: #166534; font-size: 15px; line-height: 1.65; white-space: pre-wrap;">${escapeEmailHtml(replyMessage)}</p>
          </div>
          <p style="color: #555; line-height: 1.65; margin: 0 0 8px 0; font-size: 15px;">
            If you have any further questions, reply to this thread or contact us at ${meta.supportEmail}.
          </p>
          ${brandCta(brand, `${site}/dashboard`, "Open dashboard")}
          ${signOff(brand)}
        `,
      }),
    }
  },

  adminTestNotification: (
    userName: string,
    title: string,
    message: string,
    brand: EmailBrandId = "sunrise",
  ) => {
    const meta = getEmailBrand(brand)
    const site = brandSiteUrl(brand)
    return {
      subject: `[${meta.name} test] ${title}`,
      html: brandShell(brand, {
        title: "Test notification",
        subtitle: "Sent from the admin console",
        reason: `This is a test email from the ${meta.name} admin console.`,
        bodyHtml: `
          ${greeting(userName || "there")}
          <p style="color: #555; line-height: 1.65; margin: 0 0 16px 0; font-size: 15px;">
            This is a branded test notification from ${meta.name}.
          </p>
          ${summaryBox(
            "Test message",
            [
              { label: "Title", value: escapeEmailHtml(title) },
              { label: "Message", value: escapeEmailHtml(message) },
            ],
            "info",
          )}
          ${brandCta(brand, `${site}/dashboard/notifications`, "Open notifications")}
          ${signOff(brand)}
        `,
      }),
    }
  },
}

export async function sendSubscriptionConfirmation(
  userEmail: string,
  userName: string,
  tier: string,
  amount: number,
  brand: EmailBrandId = "sunrise",
): Promise<boolean> {
  const template = emailTemplates.subscriptionConfirmation(userName, tier, amount, brand)
  return await sendEmail({ to: userEmail, subject: template.subject, html: template.html })
}

export async function sendTokenLimitWarning(
  userEmail: string,
  userName: string,
  currentTier: string,
  currentBalance: number,
  limit: number,
  brand: EmailBrandId = "sunrise",
): Promise<boolean> {
  const template = emailTemplates.tokenLimitWarning(
    userName,
    currentTier,
    currentBalance,
    limit,
    brand,
  )
  return await sendEmail({ to: userEmail, subject: template.subject, html: template.html })
}

export async function sendMonthlyTokenCredit(
  userEmail: string,
  userName: string,
  tier: string,
  tokensCredited: number,
  newBalance: number,
  brand: EmailBrandId = "sunrise",
): Promise<boolean> {
  const template = emailTemplates.monthlyTokenCredit(
    userName,
    tier,
    tokensCredited,
    newBalance,
    brand,
  )
  return await sendEmail({ to: userEmail, subject: template.subject, html: template.html })
}

export async function sendComplimentaryTokens(
  userEmail: string,
  userName: string,
  tokensCredited: number,
  newBalance: number,
  customMessage: string,
  brand: EmailBrandId = "sunrise",
): Promise<boolean> {
  const template = emailTemplates.complimentaryTokens(
    userName,
    tokensCredited,
    newBalance,
    customMessage,
    brand,
  )
  return await sendEmail({ to: userEmail, subject: template.subject, html: template.html })
}

export async function sendAdminTokenBalanceUpdate(
  userEmail: string,
  userName: string,
  oldBalance: number,
  newBalance: number,
  brand: EmailBrandId = "sunrise",
): Promise<boolean> {
  if (oldBalance === newBalance) return true
  const template = emailTemplates.adminTokenBalanceUpdate(
    userName,
    oldBalance,
    newBalance,
    brand,
  )
  return await sendEmail({ to: userEmail, subject: template.subject, html: template.html })
}

export async function sendPasswordResetEmail(
  userEmail: string,
  resetUrl: string,
  brand: EmailBrandId = "sunrise",
): Promise<boolean> {
  const template = emailTemplates.passwordReset(resetUrl, brand)
  return await sendEmail({ to: userEmail, subject: template.subject, html: template.html })
}

export async function sendSupportReplyEmail(
  userEmail: string,
  userName: string,
  originalSubject: string,
  originalMessage: string,
  replyMessage: string,
  enquiryId: string,
  brand: EmailBrandId = "sunrise",
  subjectOverride?: string,
): Promise<boolean> {
  const template = emailTemplates.supportReply(
    userName,
    originalSubject,
    originalMessage,
    replyMessage,
    enquiryId,
    brand,
  )
  return await sendEmail({
    to: userEmail,
    subject: subjectOverride || template.subject,
    html: template.html,
  })
}

export async function sendAdminTestNotificationEmail(
  userEmail: string,
  userName: string,
  title: string,
  message: string,
  brand: EmailBrandId = "sunrise",
): Promise<boolean> {
  const template = emailTemplates.adminTestNotification(userName, title, message, brand)
  return await sendEmail({ to: userEmail, subject: template.subject, html: template.html })
}

// Guest availability (opt-in confirmation and withdrawal link)
export async function sendAvailabilityEmail(opts: {
  to: string
  name: string
  organiserName: string
  url: string
  kind: "confirm" | "manage"
  brand?: EmailBrandId
}): Promise<boolean> {
  const brand = opts.brand ?? "sunrise"
  const meta = getEmailBrand(brand)
  const confirm = opts.kind === "confirm"
  const title = confirm ? "Confirm sharing your availability" : "Your availability settings"
  const name = escapeEmailHtml(opts.name || "there")
  const organiser = escapeEmailHtml(opts.organiserName || "the organiser")
  const lead = confirm
    ? `Hi ${name}, please confirm that you want to share your availability with ${organiser}. They will only see the dates and a general category. If this wasn't you, ignore this email and nothing will be shared.`
    : `Hi ${name}, you are sharing your availability with ${organiser}. Keep this email. Use the link below to edit your dates, or to withdraw consent and delete your availability.`
  const note = confirm
    ? "This link expires in 48 hours."
    : "Anyone with this link can change your availability settings, so please keep it private."

  return sendEmail({
    to: opts.to,
    subject: `${title} | ${meta.name}`,
    html: brandShell(brand, {
      title,
      bodyHtml: `<p style="color:#555;line-height:1.65;margin:0;font-size:15px;">${lead}</p>
      ${brandCta(brand, escapeEmailHtml(opts.url), confirm ? "Review and confirm" : "Manage or withdraw")}
      <p style="color:#777;line-height:1.6;margin:0;font-size:13px;">${note}</p>`,
      reason: `You received this because availability sharing was requested on ${meta.name}.`,
    }),
  })
}
