import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto"

/** AES-256-GCM for guest OAuth refresh tokens. Uses only GUEST_TOKEN_ENCRYPTION_KEY. */
function readKey(): Buffer | null {
  const raw = process.env.GUEST_TOKEN_ENCRYPTION_KEY?.trim()
  if (!raw) return null
  const key = /^[0-9a-f]{64}$/i.test(raw) ? Buffer.from(raw, "hex") : Buffer.from(raw, "base64")
  return key.length === 32 ? key : null
}

export function hasGuestTokenKey(): boolean {
  return readKey() !== null
}

function requireKey(): Buffer {
  const key = readKey()
  if (!key) throw new Error("GUEST_TOKEN_ENCRYPTION_KEY must be 32 bytes (base64 or hex)")
  return key
}

export function encryptGuestToken(plain: string, context: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", requireKey(), iv)
  cipher.setAAD(Buffer.from(context))
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()])
  return ["v1", iv, cipher.getAuthTag(), data].map((p) => (typeof p === "string" ? p : p.toString("base64url"))).join(".")
}

export function decryptGuestToken(sealed: string, context: string): string {
  const [version, iv, tag, data] = sealed.split(".")
  if (version !== "v1" || !iv || !tag || !data) throw new Error("Malformed token")
  const decipher = createDecipheriv("aes-256-gcm", requireKey(), Buffer.from(iv, "base64url"))
  decipher.setAAD(Buffer.from(context))
  decipher.setAuthTag(Buffer.from(tag, "base64url"))
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8")
}
