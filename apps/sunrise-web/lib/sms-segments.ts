const GSM7_BASIC =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà"
const GSM7_EXTENDED = "^{}\\[~]|€\f"

const basic = new Set(GSM7_BASIC)
const extended = new Set(GSM7_EXTENDED)

export type SmsLength = {
  encoding: "GSM-7" | "UCS-2"
  characters: number
  units: number
  segments: number
}

/** Replace typographic punctuation that would silently force UCS-2. */
export function normalizeSmsText(text: string): string {
  return text
    .replace(/[‘’‚′]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/[  ]/g, " ")
}

function countSegments(sizes: number[], single: number, multi: number): number {
  const total = sizes.reduce((sum, size) => sum + size, 0)
  if (total === 0) return 0
  if (total <= single) return 1
  let segments = 1
  let used = 0
  for (const size of sizes) {
    // Two-unit characters are never split across segments.
    if (used + size > multi) {
      segments += 1
      used = 0
    }
    used += size
  }
  return segments
}

export function measureSms(text: string): SmsLength {
  const chars = Array.from(text)
  const isGsm = chars.every((ch) => basic.has(ch) || extended.has(ch))
  const sizes = chars.map((ch) => (isGsm ? (extended.has(ch) ? 2 : 1) : ch.length))
  const units = sizes.reduce((sum, size) => sum + size, 0)
  return {
    encoding: isGsm ? "GSM-7" : "UCS-2",
    characters: chars.length,
    units,
    segments: isGsm ? countSegments(sizes, 160, 153) : countSegments(sizes, 70, 67),
  }
}
