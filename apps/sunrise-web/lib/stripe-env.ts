const STRIPE_API_VERSION = "2025-06-30.basil" as "2025-08-27.basil"

export const PREVIEW_PAYMENTS_DISABLED = "Payments disabled on preview"

export function isPreviewDeployment() {
  return process.env.VERCEL_ENV === "preview"
}

function previewTestSecret() {
  return process.env.STRIPE_TEST_SECRET_KEY?.trim() || ""
}

function previewTestPublishable() {
  return process.env.NEXT_PUBLIC_STRIPE_TEST_PUBLISHABLE_KEY?.trim() || ""
}

function previewTestWebhook() {
  return process.env.STRIPE_TEST_WEBHOOK_SECRET?.trim() || ""
}

/** Preview may charge only when dedicated test-mode keys are present. */
export function previewStripeTestReady() {
  return (
    previewTestSecret().startsWith("sk_test_") &&
    previewTestPublishable().startsWith("pk_test_") &&
    previewTestWebhook().startsWith("whsec_")
  )
}

export function previewPaymentsBlocked() {
  if (!isPreviewDeployment()) return false
  if (previewStripeTestReady()) return false
  return true
}

export function getStripeSecretKey(): string | null {
  if (isPreviewDeployment()) {
    if (!previewStripeTestReady()) return null
    const key = previewTestSecret()
    return key.startsWith("sk_live_") ? null : key
  }
  return process.env.STRIPE_SECRET_KEY?.trim() || null
}

export function getStripePublishableKey(): string | null {
  if (isPreviewDeployment()) {
    if (!previewStripeTestReady()) return null
    const key = previewTestPublishable()
    return key.startsWith("pk_live_") ? null : key
  }
  return process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim() || null
}

export function getStripeWebhookSecret(): string | null {
  if (isPreviewDeployment()) {
    if (!previewStripeTestReady()) return null
    return previewTestWebhook()
  }
  return process.env.STRIPE_WEBHOOK_SECRET?.trim() || null
}

export function stripeApiVersion() {
  return STRIPE_API_VERSION
}
