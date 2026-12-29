import { createClient } from "@/lib/compat/supabase-js"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"

export type User = {
  id: string
  email?: string | null
}

export type SupabaseClient<_T = any> = ReturnType<typeof createClient>

export function createRouteHandlerClient(__args?: any) {
  const client = createClient()
  return {
    ...client,
    auth: {
      ...client.auth,
      getSession: async () => {
        const session = await getServerSession(authOptions)
        return {
          data: {
            session: session?.user?.id
              ? { ...(session as object), user: session.user as any, access_token: (session as { access_token?: string }).access_token }
              : null,
          },
          error: null,
        }
      },
      getUser: async () => {
        const session = await getServerSession(authOptions)
        return {
          data: {
            user: session?.user?.id ? (session.user as any) : null,
          },
          error: null,
        }
      },
      admin: {
        ...client.auth.admin,
        listUsers: async () => {
          const { rows } = await db.query(
            `select id, email, full_name from users order by created_at desc`,
          )
          return { data: { users: rows }, error: null }
        },
      },
    },
  }
}

export function createClientComponentClient<_T = any>(__args?: any) {
  return createClient()
}

export function createMiddlewareClient(__args?: any) {
  return createClient()
}
