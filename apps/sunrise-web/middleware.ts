import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { getEffectiveBrandId, refererMatchesAllowedHosts } from '@repo/config'

export async function middleware(request: NextRequest) {
  // Subscription security check
  const { pathname } = request.nextUrl

  // Static /manifest.json is Sunrise-branded; rewrite on Sunset hosts.
  if (pathname === '/manifest.json') {
    const host = request.headers.get('host')
    if (getEffectiveBrandId('sunrise', host) === 'sunset') {
      return NextResponse.rewrite(new URL('/manifest-sunset.json', request.url))
    }
  }
  if (pathname.startsWith('/api/subscription/upgrade') || 
      pathname.startsWith('/api/subscription/downgrade') ||
      pathname.startsWith('/api/subscription/cancel')) {
    
    // Check if this is a legitimate request
    const userAgent = request.headers.get('user-agent') || ''
    const referer = request.headers.get('referer') || ''
    
    // Block requests that don't come from our application
    if (!refererMatchesAllowedHosts(referer)) {
      console.warn(`[SUBSCRIPTION SECURITY] Blocked unauthorized subscription change attempt from ${referer}`)
      return new NextResponse(
        JSON.stringify({ error: 'Unauthorized subscription change attempt' }),
        { 
          status: 403,
          headers: { 'Content-Type': 'application/json' }
        }
      )
    }

    // Block requests without proper headers
    if (!userAgent.includes('Mozilla') && !userAgent.includes('Chrome') && !userAgent.includes('Safari')) {
      console.warn(`[SUBSCRIPTION SECURITY] Blocked subscription change with suspicious user agent: ${userAgent}`)
      return new NextResponse(
        JSON.stringify({ error: 'Invalid request' }),
        { 
          status: 403,
          headers: { 'Content-Type': 'application/json' }
        }
      )
    }
  }

  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET })
  const isDeleted = Boolean((token as { deleted?: boolean } | null)?.deleted)

  // Check if user is disabled (deleted account)
  if (isDeleted) {
    console.log(`[ACCOUNT DELETION] Blocked access for deleted user: ${token?.sub}`)

    // Redirect to home page with deletion message
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = '/'
    redirectUrl.searchParams.set('message', 'account_deleted')
    return NextResponse.redirect(redirectUrl)
  }

  // If there's no session and the user is trying to access a protected route
  if (!token && request.nextUrl.pathname.startsWith('/dashboard')) {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = '/login'
    redirectUrl.searchParams.set('redirectedFrom', request.nextUrl.pathname)
    return NextResponse.redirect(redirectUrl)
  }

  // Logged-in users should land in the app shell, not the public marketing chrome.
  if (token && !isDeleted) {
    const accountDeletedNotice =
      pathname === '/' && request.nextUrl.searchParams.get('message') === 'account_deleted'
    if (
      !accountDeletedNotice &&
      (pathname === '/' || pathname === '/login' || pathname === '/register')
    ) {
      return NextResponse.redirect(new URL('/dashboard', request.url))
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/',
    '/login',
    '/register',
    '/manifest.json',
    '/dashboard/:path*',
    '/api/subscription/:path*',
  ],
}
