import { SubscriptionTier, SUBSCRIPTION_FEATURES } from './subscription'

export interface TokenLimitInfo {
  currentBalance: number
  currentLimit: number
  remainingTokens: number
  percentageUsed: number
  isNearLimit: boolean
  isAtLimit: boolean
  wouldExceedLimit: boolean
  recommendedUpgrade?: SubscriptionTier
  tokensUsed?: number // Actual tokens used for sending emails
}

export interface TokenPurchaseValidation {
  canPurchase: boolean
  reason?: string
  suggestedAmount?: number
  limitInfo: TokenLimitInfo
}

export type BulkGuidance = {
  shouldRecommendBulk: boolean
  recommendedProgram?: "commit_s" | "commit_m" | "commit_l"
  reason?: string
}

// Get token limit for a tier
export function getTokenLimit(tier: SubscriptionTier): number {
  const features = SUBSCRIPTION_FEATURES[tier] || SUBSCRIPTION_FEATURES.free;
  return features.maxTokens;
}

// Get actual tokens used (for free tier) or purchased (for paid tiers)
export function getTokensUsed(tier: SubscriptionTier, currentBalance: number, totalTokensPurchased: number = 0): number {
  if (tier === 'free') {
    // For free users, tokens used = initial balance (15) - current balance
    const initialBalance = SUBSCRIPTION_FEATURES.free.maxTokens
    const tokensUsed = Math.max(0, initialBalance - currentBalance)
    return tokensUsed
  } else {
    // For paid tiers, use totalTokensPurchased
    return totalTokensPurchased
  }
}

// Check if user can purchase tokens
export function canPurchaseTokens(
  tier: SubscriptionTier,
  currentBalance: number,
  purchaseAmount: number
): TokenPurchaseValidation {
  const limit = getTokenLimit(tier)
  const newBalance = currentBalance + purchaseAmount
  const limitInfo = getTokenLimitInfo(tier, currentBalance)
  
  // Free users cannot purchase tokens
  if (tier === 'free') {
    return {
      canPurchase: false,
      reason: 'Free users cannot purchase tokens. Please upgrade to a paid plan.',
      limitInfo
    }
  }
  
  // Check if purchase would exceed limit
  if (limit !== -1 && newBalance > limit) {
    const overBy = newBalance - limit
    const suggestedAmount = Math.max(0, limit - currentBalance)
    
    return {
      canPurchase: false,
      reason: `This purchase would exceed your ${tier} plan limit of ${limit} tokens by ${overBy} tokens.`,
      suggestedAmount: suggestedAmount > 0 ? suggestedAmount : 0,
      limitInfo
    }
  }
  
  return {
    canPurchase: true,
    limitInfo
  }
}

// Get detailed token limit information
export function getTokenLimitInfo(tier: SubscriptionTier, currentBalance: number, totalTokensPurchased: number = 0): TokenLimitInfo {
  const limit = getTokenLimit(tier)
  const tokensUsed = getTokensUsed(tier, currentBalance, totalTokensPurchased)
  const remainingTokens = limit === -1 ? -1 : Math.max(0, limit - tokensUsed)
  
  // Fix percentage calculation: for free tier, percentage should be based on tokens used vs limit
  let percentageUsed = 0
  if (limit !== -1) {
    if (tier === 'free') {
      // For free tier: percentage = (tokens used / total limit) * 100
      percentageUsed = (tokensUsed / limit) * 100
    } else {
      // For paid tiers: percentage = (tokens purchased / limit) * 100
      percentageUsed = (totalTokensPurchased / limit) * 100
    }
  }
  
  // Consider "near limit" when 80% or more is used
  const isNearLimit = limit !== -1 && percentageUsed >= 80
  const isAtLimit = limit !== -1 && tokensUsed >= limit
  
  return {
    currentBalance,
    currentLimit: limit,
    remainingTokens,
    percentageUsed,
    isNearLimit,
    isAtLimit,
    wouldExceedLimit: false,
    recommendedUpgrade: getRecommendedUpgrade(tier, tokensUsed, limit),
    tokensUsed
  }
}

// Get recommended upgrade tier
export function getRecommendedUpgrade(
  tier: SubscriptionTier, 
  tokensUsed: number, 
  limit: number
): SubscriptionTier | undefined {
  if (tier === 'free') return 'basic'
  if (tier === 'basic' && (limit === -1 || tokensUsed >= limit * 0.8)) return 'pro'
  if (tier === 'pro' && (limit === -1 || tokensUsed >= limit * 0.8)) return 'enterprise'
  return undefined
}

// Check if user should be warned about token limits
export function shouldWarnAboutTokenLimit(tier: SubscriptionTier, currentBalance: number): boolean {
  const limit = getTokenLimit(tier)
  if (limit === -1) return false // Unlimited
  
  const percentageUsed = (currentBalance / limit) * 100
  return percentageUsed >= 80 // Warn when 80% or more is used
}

// Note: Email sending is handled server-side only
// This function is kept for type compatibility but doesn't send emails from client-side
export async function sendTokenLimitWarningEmail(
  _userEmail: string,
  _userName: string,
  _tier: SubscriptionTier,
  _currentBalance: number
): Promise<boolean> {
  // Email sending is handled server-side in API routes
  // This is a placeholder for client-side compatibility
  return false
}

// Validate token usage before sending messages
export function validateTokenUsage(
  tier: SubscriptionTier,
  currentBalance: number,
  tokensToUse: number
): { canUse: boolean; reason?: string; limitInfo: TokenLimitInfo } {
  const limitInfo = getTokenLimitInfo(tier, currentBalance)
  
  // Check if user has enough tokens
  if (currentBalance < tokensToUse) {
    return {
      canUse: false,
      reason: `Insufficient tokens. You have ${currentBalance} tokens but need ${tokensToUse} tokens.`,
      limitInfo
    }
  }
  
  // Check if usage would exceed limit (for tiered limits)
  const newBalance = currentBalance - tokensToUse
  const limit = getTokenLimit(tier)
  
  if (limit !== -1 && newBalance < 0) {
    return {
      canUse: false,
      reason: `This action would exceed your ${tier} plan token limit.`,
      limitInfo
    }
  }
  
  return {
    canUse: true,
    limitInfo
  }
}

// Get upgrade prompt message
export function getUpgradePromptMessage(
  tier: SubscriptionTier,
  currentBalance: number,
  reason: 'limit_reached' | 'near_limit' | 'insufficient_tokens'
): string {
  const limit = getTokenLimit(tier)
  
  switch (reason) {
    case 'limit_reached':
      if (tier === 'free') {
        return `You've reached your free plan token limit of ${limit} tokens. Upgrade to Basic to continue sending.`
      } else if (tier === 'basic') {
        return `You've reached your Basic plan token limit of ${limit} tokens. Upgrade to Pro for better token value.`
      }
      return `You've reached your ${tier} plan token limit of ${limit} tokens. Upgrade for better value and higher allowance.`
    
    case 'near_limit':
      const remaining = limit - currentBalance
      return `You're running low on tokens (${remaining} remaining). Consider upgrading for lower token costs.`
    
    case 'insufficient_tokens':
      return `You don't have enough tokens for this action. Buy more tokens or upgrade for better rates.`
    
    default:
      return 'Consider upgrading for lower token rates and more included tokens.'
  }
}

// Calculate optimal token purchase amount
export function calculateOptimalPurchaseAmount(
  tier: SubscriptionTier,
  currentBalance: number,
  desiredAmount: number
): { amount: number; reason: string } {
  const limit = getTokenLimit(tier)
  
  if (limit === -1) {
    return { amount: desiredAmount, reason: 'This plan allows flexible token top-ups.' }
  }
  
  const remainingSpace = limit - currentBalance
  
  if (remainingSpace <= 0) {
    return { 
      amount: 0, 
      reason: `You've reached your ${tier} plan limit. Consider upgrading for higher allowance and better value.` 
    }
  }
  
  if (desiredAmount <= remainingSpace) {
    return { 
      amount: desiredAmount, 
      reason: `Purchase within your ${tier} plan limits` 
    }
  }
  
  return { 
    amount: remainingSpace, 
    reason: `Limited to ${remainingSpace} tokens to stay within your ${tier} plan limit.` 
  }
} 

export function getBulkProgramGuidance(monthlyTokenDemand: number): BulkGuidance {
  if (monthlyTokenDemand >= 50000) {
    return {
      shouldRecommendBulk: true,
      recommendedProgram: "commit_l",
      reason: "Your volume is a strong match for a high-volume commit contract.",
    }
  }
  if (monthlyTokenDemand >= 10000) {
    return {
      shouldRecommendBulk: true,
      recommendedProgram: "commit_m",
      reason: "A mid-size monthly commit can reduce overage exposure at your volume.",
    }
  }
  if (monthlyTokenDemand >= 2000) {
    return {
      shouldRecommendBulk: true,
      recommendedProgram: "commit_s",
      reason: "A starter bulk commit can stabilize costs for recurring high-volume sends.",
    }
  }
  return { shouldRecommendBulk: false }
}