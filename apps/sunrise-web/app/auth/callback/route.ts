import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const type = requestUrl.searchParams.get("type")
  const next = requestUrl.searchParams.get("next")

  if (type === "recovery" || next === "/reset-password") {
    return NextResponse.redirect(new URL("/reset-password", requestUrl.origin))
  }

  return NextResponse.redirect(new URL("/login", requestUrl.origin))
}
