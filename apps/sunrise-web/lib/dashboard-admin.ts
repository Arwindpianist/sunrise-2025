import "server-only"

import type { Session } from "next-auth"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"

export async function isDashboardAdminUserId(userId: string): Promise<boolean> {
  const { rows } = await db.query<{ subscription_plan: string | null }>(
    `select subscription_plan from users where id = $1::uuid limit 1`,
    [userId],
  )
  return rows[0]?.subscription_plan === "admin"
}

export async function requireDashboardAdmin(): Promise<
  | { ok: true; session: Session }
  | { ok: false; status: 401 | 403; error: string }
> {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return { ok: false, status: 401, error: "Unauthorized" }
  }
  const isAdmin = await isDashboardAdminUserId(session.user.id)
  if (!isAdmin) {
    return { ok: false, status: 403, error: "Forbidden" }
  }
  return { ok: true, session }
}
