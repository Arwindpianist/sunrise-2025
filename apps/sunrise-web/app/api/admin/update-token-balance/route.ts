import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { requireDashboardAdmin } from "@/lib/dashboard-admin"
import { resolveEffectiveBrandId } from "@/lib/request-brand"
import { sendAdminTokenBalanceUpdate } from "@/lib/zoho-email"

export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  const gate = await requireDashboardAdmin()
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status })
  }

  try {
    const body = await request.json()
    const { userId, balance } = body as { userId?: string; balance?: number }

    if (!userId || balance === undefined || balance === null) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    const newBalance = Math.floor(Number(balance))
    if (!Number.isFinite(newBalance) || newBalance < 0) {
      return NextResponse.json(
        { error: "Token balance cannot be negative" },
        { status: 400 },
      )
    }

    const userRes = await db.query<{
      id: string
      email: string | null
      full_name: string | null
    }>(`select id, email, full_name from users where id = $1::uuid limit 1`, [userId])
    const user = userRes.rows[0]
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const client = await db.connect()
    let oldBalance = 0
    try {
      await client.query("begin")

      const balRes = await client.query<{ balance: number }>(
        `select balance from user_balances where user_id = $1::uuid for update`,
        [userId],
      )
      oldBalance = Number(balRes.rows[0]?.balance ?? 0)
      const delta = newBalance - oldBalance

      if (balRes.rows[0]) {
        await client.query(
          `update user_balances set balance = $1, updated_at = now() where user_id = $2::uuid`,
          [newBalance, userId],
        )
      } else {
        await client.query(
          `insert into user_balances (id, user_id, balance, updated_at)
           values (gen_random_uuid(), $1::uuid, $2, now())`,
          [userId, newBalance],
        )
      }

      if (delta !== 0) {
        await client.query(
          `
          insert into transactions (
            id, user_id, type, amount, description, status, created_at, tokens
          )
          values (
            gen_random_uuid(), $1::uuid, 'admin_adjustment', $2,
            $3, 'completed', now(), $2
          )
          `,
          [
            userId,
            delta,
            `Admin balance adjustment: ${oldBalance} → ${newBalance} tokens`,
          ],
        )
      }

      await client.query("commit")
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

    let emailSent = false
    if (user.email && oldBalance !== newBalance) {
      try {
        const brand = await resolveEffectiveBrandId("sunrise")
        const userName = user.full_name?.trim() || user.email.split("@")[0]
        emailSent = await sendAdminTokenBalanceUpdate(
          user.email,
          userName,
          oldBalance,
          newBalance,
          brand,
        )
      } catch (emailError) {
        console.error("Admin token balance email failed:", emailError)
      }
    }

    console.log(
      `Admin ${gate.session.user.email ?? gate.session.user.id} updated token balance for ${userId}: ${oldBalance} → ${newBalance} (emailSent=${emailSent})`,
    )

    return NextResponse.json({
      success: true,
      message: "Token balance updated successfully",
      oldBalance,
      newBalance,
      emailSent,
    })
  } catch (error) {
    console.error("Error in admin token balance update:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
