import { TOKEN_TOPUPS, calculateTokenPackPrice } from "@/lib/pricing"

export type TokenTopupPack = (typeof TOKEN_TOPUPS)[number]

export function findTopupPack(packName: string | null | undefined): TokenTopupPack | null {
  if (!packName) return null
  return TOKEN_TOPUPS.find((pack) => pack.name === packName) ?? null
}

export function topupPriceMyr(pack: TokenTopupPack, tier: string): number {
  return calculateTokenPackPrice(pack.tokens, tier)
}

export function topupAmountSen(pack: TokenTopupPack, tier: string): number {
  return Math.round(topupPriceMyr(pack, tier) * 100)
}
