import nodemailer from 'nodemailer'

interface EmailOptions {
  to: string
  subject: string
  html: string
  from?: string
}

const DEFAULT_FROM_EMAIL =
  process.env.OUTGOING_EMAIL_FROM ||
  process.env.ZOHO_EMAIL_USER ||
  "marketing@sunrise-2025.com"

// Create Zoho SMTP transporter
const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.ZOHO_SMTP_HOST || 'smtp.zoho.com',
    port: parseInt(process.env.ZOHO_SMTP_PORT || '587'),
    secure: false, // true for 465, false for other ports
    auth: {
      user: process.env.ZOHO_EMAIL_USER!,
      pass: process.env.ZOHO_EMAIL_PASSWORD!,
    },
  })
}

// Send email using Zoho
export async function sendEmail(options: EmailOptions): Promise<boolean> {
  try {
    const transporter = createTransporter()

    const mailOptions = {
      from: options.from || DEFAULT_FROM_EMAIL,
      to: options.to,
      subject: options.subject,
      html: options.html,
    }

    const info = await transporter.sendMail(mailOptions)
    console.log('Email sent successfully:', info.messageId)
    return true
  } catch (error) {
    console.error('Error sending email:', error)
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
  giftHeaderGradient: string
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
    giftHeaderGradient: "linear-gradient(135deg, #ff9a9e 0%, #fecfef 50%, #fecfef 100%)",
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
    giftHeaderGradient: "linear-gradient(135deg, #6272a4 0%, #bd93f9 100%)",
  },
}

export function getEmailBrand(brand: EmailBrandId = "sunrise"): EmailBrandMeta {
  return EMAIL_BRANDS[brand] ?? EMAIL_BRANDS.sunrise
}

function brandSiteUrl(brand: EmailBrandId): string {
  const meta = getEmailBrand(brand)
  return brand === "sunset" ? meta.site : process.env.NEXT_PUBLIC_SITE_URL || meta.site
}

function footerNote(brand: EmailBrandId, reason: string): string {
  const meta = getEmailBrand(brand)
  return `
        <div style="background: #f8f9fa; padding: 20px; text-align: center; color: #666; font-size: 12px;">
          <p style="margin: 0;">
            ${reason}<br>
            If you have any questions, please contact us at ${meta.supportEmail}
          </p>
        </div>`
}

// Email templates. Brand defaults to Sunrise so existing Sunrise sends are unchanged.
export const emailTemplates = {
  subscriptionConfirmation: (userName: string, tier: string, amount: number, brand: EmailBrandId = "sunrise") => {
    const meta = getEmailBrand(brand)
    return {
      subject: `Welcome to ${meta.name}! Your ${tier} subscription is active`,
      html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; color: white;">
          <h1 style="margin: 0; font-size: 28px;">Welcome to ${meta.name}!${meta.welcomeMark}</h1>
          <p style="margin: 10px 0 0 0; font-size: 16px;">Your subscription is now active</p>
        </div>

        <div style="padding: 30px; background: white;">
          <h2 style="color: #333; margin-bottom: 20px;">Hi ${userName},</h2>

          <p style="color: #666; line-height: 1.6; margin-bottom: 20px;">
            Thank you for subscribing to ${meta.name}! Your <strong>${tier}</strong> subscription has been successfully activated.
          </p>

          <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3 style="color: #333; margin: 0 0 15px 0;">Subscription Details</h3>
            <p style="margin: 5px 0; color: #666;">
              <strong>Plan:</strong> ${tier ? tier.charAt(0).toUpperCase() + tier.slice(1) : 'Unknown'}
            </p>
            <p style="margin: 5px 0; color: #666;">
              <strong>Amount:</strong> RM${amount.toFixed(2)}
            </p>
            <p style="margin: 5px 0; color: #666;">
              <strong>Status:</strong> Active
            </p>
          </div>

          <p style="color: #666; line-height: 1.6; margin-bottom: 20px;">
            You now have access to all the features included in your ${tier} plan. Start ${meta.activity}!
          </p>

          <div style="text-align: center; margin: 30px 0;">
            <a href="${brandSiteUrl(brand)}/dashboard"
               style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 12px 30px; text-decoration: none; border-radius: 25px; display: inline-block; font-weight: bold;">
              Go to Dashboard
            </a>
          </div>

          <p style="color: #666; line-height: 1.6; margin-bottom: 20px;">
            If you have any questions or need assistance, please don't hesitate to contact our support team.
          </p>

          <p style="color: #666; line-height: 1.6;">
            Best regards,<br>
            ${meta.team}
          </p>
        </div>

        ${footerNote(brand, `This email was sent to you because you subscribed to ${meta.name}.`)}
      </div>
    `,
    }
  },

  tokenLimitWarning: (userName: string, currentTier: string, currentBalance: number, limit: number, brand: EmailBrandId = "sunrise") => {
    const meta = getEmailBrand(brand)
    return {
      subject: `Token Limit Warning - Consider Upgrading to Pro`,
      html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: linear-gradient(135deg, #ff6b6b 0%, #ee5a24 100%); padding: 30px; text-align: center; color: white;">
          <h1 style="margin: 0; font-size: 28px;">Token Limit Warning</h1>
          <p style="margin: 10px 0 0 0; font-size: 16px;">You're approaching your token limit</p>
        </div>

        <div style="padding: 30px; background: white;">
          <h2 style="color: #333; margin-bottom: 20px;">Hi ${userName},</h2>

          <p style="color: #666; line-height: 1.6; margin-bottom: 20px;">
            We noticed you're approaching your token limit on your <strong>${currentTier}</strong> plan.
          </p>

          <div style="background: #fff3cd; border: 1px solid #ffeaa7; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3 style="color: #856404; margin: 0 0 15px 0;">Current Status</h3>
            <p style="margin: 5px 0; color: #856404;">
              <strong>Current Balance:</strong> ${currentBalance} tokens
            </p>
            <p style="margin: 5px 0; color: #856404;">
              <strong>Your Limit:</strong> ${limit} tokens
            </p>
            <p style="margin: 5px 0; color: #856404;">
              <strong>Remaining:</strong> ${limit - currentBalance} tokens
            </p>
          </div>

          <p style="color: #666; line-height: 1.6; margin-bottom: 20px;">
            To continue sending messages without interruption, consider upgrading to our <strong>Pro</strong> plan which includes unlimited tokens!
          </p>

          <div style="text-align: center; margin: 30px 0;">
            <a href="${brandSiteUrl(brand)}/pricing"
               style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 12px 30px; text-decoration: none; border-radius: 25px; display: inline-block; font-weight: bold;">
              Upgrade to Pro
            </a>
          </div>

          <p style="color: #666; line-height: 1.6;">
            Best regards,<br>
            ${meta.team}
          </p>
        </div>

        ${footerNote(brand, "This email was sent to you because you're approaching your token limit.")}
      </div>
    `,
    }
  },

  monthlyTokenCredit: (userName: string, tier: string, tokensCredited: number, newBalance: number, brand: EmailBrandId = "sunrise") => {
    const meta = getEmailBrand(brand)
    return {
      subject: `Your monthly tokens have been credited!`,
      html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: linear-gradient(135deg, #00b894 0%, #00a085 100%); padding: 30px; text-align: center; color: white;">
          <h1 style="margin: 0; font-size: 28px;">Monthly Tokens Credited!</h1>
          <p style="margin: 10px 0 0 0; font-size: 16px;">Your ${tier} plan tokens are ready</p>
        </div>

        <div style="padding: 30px; background: white;">
          <h2 style="color: #333; margin-bottom: 20px;">Hi ${userName},</h2>

          <p style="color: #666; line-height: 1.6; margin-bottom: 20px;">
            Good news! Your monthly token allocation has been credited to your account.
          </p>

          <div style="background: #d4edda; border: 1px solid #c3e6cb; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3 style="color: #155724; margin: 0 0 15px 0;">Token Credit Summary</h3>
            <p style="margin: 5px 0; color: #155724;">
              <strong>Plan:</strong> ${tier ? tier.charAt(0).toUpperCase() + tier.slice(1) : 'Unknown'}
            </p>
            <p style="margin: 5px 0; color: #155724;">
              <strong>Tokens Credited:</strong> ${tokensCredited} tokens
            </p>
            <p style="margin: 5px 0; color: #155724;">
              <strong>New Balance:</strong> ${newBalance} tokens
            </p>
          </div>

          <p style="color: #666; line-height: 1.6; margin-bottom: 20px;">
            You're all set to continue ${meta.activity}!
          </p>

          <div style="text-align: center; margin: 30px 0;">
            <a href="${brandSiteUrl(brand)}/dashboard"
               style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 12px 30px; text-decoration: none; border-radius: 25px; display: inline-block; font-weight: bold;">
              Go to Dashboard
            </a>
          </div>

          <p style="color: #666; line-height: 1.6;">
            Best regards,<br>
            ${meta.team}
          </p>
        </div>

        ${footerNote(brand, "This email was sent to you because your monthly tokens were credited.")}
      </div>
    `,
    }
  },

  complimentaryTokens: (userName: string, tokensCredited: number, newBalance: number, customMessage: string, brand: EmailBrandId = "sunrise") => {
    const meta = getEmailBrand(brand)
    const isSunset = brand === "sunset"
    return {
      subject: isSunset
        ? `Complimentary tokens added to your Sunset account`
        : `Special Gift: Complimentary Tokens from Sunrise!`,
      html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: ${meta.giftHeaderGradient}; padding: 30px; text-align: center; color: white;">
          <h1 style="margin: 0; font-size: 28px;">${isSunset ? "Complimentary Tokens Added" : "Special Gift from Sunrise!"}${meta.welcomeMark}</h1>
          <p style="margin: 10px 0 0 0; font-size: 16px;">We've added complimentary tokens to your account</p>
        </div>

        <div style="padding: 30px; background: white;">
          <h2 style="color: #333; margin-bottom: 20px;">Hi ${userName},</h2>

          <p style="color: #666; line-height: 1.6; margin-bottom: 20px;">
            We're pleased to share some good news with you! As a valued member of the ${meta.community}, we've added <strong>${tokensCredited} complimentary tokens</strong> to your account.
          </p>

          ${customMessage ? `
          <div style="background: #e3f2fd; border: 1px solid #bbdefb; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3 style="color: #1976d2; margin: 0 0 15px 0;">A Special Message</h3>
            <p style="margin: 0; color: #1976d2; font-style: italic;">"${customMessage}"</p>
          </div>
          ` : ''}

          <div style="background: #d4edda; border: 1px solid #c3e6cb; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3 style="color: #155724; margin: 0 0 15px 0;">Token Credit Summary</h3>
            <p style="margin: 5px 0; color: #155724;">
              <strong>Tokens Added:</strong> ${tokensCredited} tokens
            </p>
            <p style="margin: 5px 0; color: #155724;">
              <strong>New Balance:</strong> ${newBalance} tokens
            </p>
            <p style="margin: 5px 0; color: #155724;">
              <strong>Type:</strong> Complimentary Gift
            </p>
          </div>

          <p style="color: #666; line-height: 1.6; margin-bottom: 20px;">
            These tokens are yours to use for sending messages to your contacts. Continue ${meta.activity}!
          </p>

          <div style="text-align: center; margin: 30px 0;">
            <a href="${meta.site}/dashboard"
               style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 12px 30px; text-decoration: none; border-radius: 25px; display: inline-block; font-weight: bold;">
              Go to Dashboard
            </a>
          </div>

          <p style="color: #666; line-height: 1.6; margin-bottom: 20px;">
            Thank you for being part of the ${meta.community}. We're committed to helping you communicate with care.
          </p>

          <p style="color: #666; line-height: 1.6;">
            Best regards,<br>
            ${meta.team}${meta.welcomeMark}
          </p>
        </div>

        <div style="background: #f8f9fa; padding: 20px; text-align: center; color: #666; font-size: 12px;">
          <p style="margin: 0;">
            <strong>${meta.tagline}</strong><br>
            ${meta.motto}<br>
            Visit us at <a href="${meta.site}" style="color: #667eea;">${meta.site}</a><br>
            If you have any questions, please contact us at ${meta.supportEmail}
          </p>
        </div>
      </div>
    `,
    }
  }
}

// Send subscription confirmation email
export async function sendSubscriptionConfirmation(
  userEmail: string,
  userName: string,
  tier: string,
  amount: number,
  brand: EmailBrandId = "sunrise"
): Promise<boolean> {
  const template = emailTemplates.subscriptionConfirmation(userName, tier, amount, brand)
  return await sendEmail({
    to: userEmail,
    subject: template.subject,
    html: template.html
  })
}

// Send token limit warning email
export async function sendTokenLimitWarning(
  userEmail: string,
  userName: string,
  currentTier: string,
  currentBalance: number,
  limit: number,
  brand: EmailBrandId = "sunrise"
): Promise<boolean> {
  const template = emailTemplates.tokenLimitWarning(userName, currentTier, currentBalance, limit, brand)
  return await sendEmail({
    to: userEmail,
    subject: template.subject,
    html: template.html
  })
}

// Send monthly token credit email
export async function sendMonthlyTokenCredit(
  userEmail: string,
  userName: string,
  tier: string,
  tokensCredited: number,
  newBalance: number,
  brand: EmailBrandId = "sunrise"
): Promise<boolean> {
  const template = emailTemplates.monthlyTokenCredit(userName, tier, tokensCredited, newBalance, brand)
  return await sendEmail({
    to: userEmail,
    subject: template.subject,
    html: template.html
  })
}

// Send complimentary tokens email
export async function sendComplimentaryTokens(
  userEmail: string,
  userName: string,
  tokensCredited: number,
  newBalance: number,
  customMessage: string,
  brand: EmailBrandId = "sunrise"
): Promise<boolean> {
  const template = emailTemplates.complimentaryTokens(userName, tokensCredited, newBalance, customMessage, brand)
  return await sendEmail({
    to: userEmail,
    subject: template.subject,
    html: template.html
  })
}
