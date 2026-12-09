import { createHash, randomBytes, timingSafeEqual } from "node:crypto"
import { db } from "@repo/db"

const HANDOFF_TTL_MS = 60_000

export function hashHandoffCode(code: string): string {
  return createHash("sha256").update(code, "utf8").digest("hex")
}

export function generateHandoffCode(): string {
  return randomBytes(32).toString("base64url")
}

export function codesEqual(aHash: string, bHash: string): boolean {
  try {
    const a = Buffer.from(aHash, "hex")
    const b = Buffer.from(bHash, "hex")
    if (a.length !== b.length) return false
    return timingSafeEqual(a, b)
  } catch {
    return false
  }
}

export function sanitizeNextPath(next: string | null | undefined): string {
  if (!next || typeof next !== "string") return "/dashboard"
  if (!next.startsWith("/") || next.startsWith("//")) return "/dashboard"
  if (next.includes("://") || next.includes("\\")) return "/dashboard"
  return next
}

export async function createAuthHandoff(params: {
  userId: string
  targetOrigin: string
}): Promise<{ code: string; expiresAt: Date }> {
  const code = generateHandoffCode()
  const codeHash = hashHandoffCode(code)
  const expiresAt = new Date(Date.now() + HANDOFF_TTL_MS)

  await db.query(
    `
    insert into auth_handoffs (user_id, code_hash, target_origin, expires_at)
    values ($1, $2, $3, $4)
    `,
    [params.userId, codeHash, params.targetOrigin, expiresAt.toISOString()],
  )

  return { code, expiresAt }
}

export type ConsumedHandoff = {
  userId: string
  email: string
  name: string | null
}

/**
 * Atomically consume a handoff code. Returns null if invalid, expired, or already used.
 */
export async function consumeAuthHandoff(code: string): Promise<ConsumedHandoff | null> {
  const codeHash = hashHandoffCode(code)
  const client = await db.connect()
  try {
    await client.query("begin")
    const { rows } = await client.query<{
      id: string
      user_id: string
      code_hash: string
      expires_at: Date
      consumed_at: Date | null
      email: string
      full_name: string | null
    }>(
      `
      select h.id, h.user_id, h.code_hash, h.expires_at, h.consumed_at,
             u.email, u.full_name
      from auth_handoffs h
      join users u on u.id = h.user_id
      where h.code_hash = $1
      for update of h
      `,
      [codeHash],
    )
    const row = rows[0]
    if (!row || !codesEqual(row.code_hash, codeHash)) {
      await client.query("rollback")
      return null
    }
    if (row.consumed_at) {
      await client.query("rollback")
      return null
    }
    if (new Date(row.expires_at).getTime() < Date.now()) {
      await client.query("rollback")
      return null
    }
    if (row.full_name === undefined && !row.email) {
      await client.query("rollback")
      return null
    }

    await client.query(
      `update auth_handoffs set consumed_at = now() where id = $1 and consumed_at is null`,
      [row.id],
    )
    await client.query("commit")

    return {
      userId: row.user_id,
      email: row.email,
      name: row.full_name,
    }
  } catch (error) {
    try {
      await client.query("rollback")
    } catch {
      // ignore
    }
    throw error
  } finally {
    client.release()
  }
}

export function nextAuthSessionCookieName(secure: boolean): string {
  return secure ? "__Secure-next-auth.session-token" : "next-auth.session-token"
}
