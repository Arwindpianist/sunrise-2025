import type { NextAuthOptions } from "next-auth"
import { authOptions as baseAuthOptions } from "@repo/auth"
import { completePendingReferralForEmail } from "@/lib/referrals"

type JwtParams = Parameters<NonNullable<NonNullable<NextAuthOptions["callbacks"]>["jwt"]>>[0]

export const authOptions: NextAuthOptions = {
  ...baseAuthOptions,
  callbacks: {
    ...baseAuthOptions.callbacks,
    async jwt(params: JwtParams) {
      const token = baseAuthOptions.callbacks?.jwt
        ? await baseAuthOptions.callbacks.jwt(params)
        : params.token
      if (params.user?.email) {
        try {
          await completePendingReferralForEmail(params.user.email)
        } catch (error) {
          console.error("Referral completion on login failed", error)
        }
      }
      return token
    },
  },
}
