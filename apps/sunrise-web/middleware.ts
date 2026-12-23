import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { getEffectiveBrandId, refererMatchesAllowedHosts } from '@repo/config'
import {
  applyPublicCdnCacheHeaders,
  isPublicCdnCachePath,
} from '@/lib/public-cdn-cache'

/** Sunrise article routes that still have real content (folder or [slug] map). */
const ALLOWED_BLOG_SLUGS = new Set([
  'ultimate-event-planning-guide',
  'digital-invitation-strategies',
  'contact-management-best-practices',
])

const ALLOWED_CASE_STUDY_SLUGS = new Set([
  'wedding-success-story',
  'corporate-conference',
])

function permanentRedirect(request: NextRequest, pathname: string) {
  const url = request.nextUrl.clone()
  url.pathname = pathname
  url.search = ''
  return NextResponse.redirect(url, 308)
}

function nextWithOptionalPublicCache(request: NextRequest) {
  const response = NextResponse.next()
  const method = request.method.toUpperCase()
  if (
    (method === 'GET' || method === 'HEAD') &&
    isPublicCdnCachePath(request.nextUrl.pathname)
  ) {
    applyPublicCdnCacheHeaders(response.headers)
  }
  return response
}

function needsSessionLookup(pathname: string) {
  return (
    pathname === '/' ||
    pathname === '/login' ||
    pathname === '/register' ||
    pathname.startsWith('/dashboard')
  )
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const host = request.headers.get('host')
  const brand = getEffectiveBrandId('sunrise', host)

  // Edge redirects so removed / unknown content never soft-200s (A4).
  const blogMatch = pathname.match(/^\/blog\/([^/]+)\/?$/)
  if (blogMatch) {
    const slug = blogMatch[1]
    if (brand === 'sunset' || !ALLOWED_BLOG_SLUGS.has(slug)) {
      return permanentRedirect(request, '/blog')
    }
  }
  const caseMatch = pathname.match(/^\/case-studies\/([^/]+)\/?$/)
  if (caseMatch) {
    const slug = caseMatch[1]
    if (brand === 'sunset' || !ALLOWED_CASE_STUDY_SLUGS.has(slug)) {
      return permanentRedirect(request, '/case-studies')
    }
  }

  // Brand asset rewrites (static files are Sunrise-default).
  if (brand === 'sunset') {
    if (pathname === '/manifest.json') {
      return NextResponse.rewrite(new URL('/manifest-sunset.json', request.url))
    }
    if (pathname === '/favicon.svg') {
      return NextResponse.rewrite(new URL('/favicon-sunset.svg', request.url))
    }
    if (pathname === '/favicon.ico') {
      return NextResponse.rewrite(new URL('/apple-touch-icon-sunset.png', request.url))
    }
    if (pathname === '/apple-touch-icon.png') {
      return NextResponse.rewrite(new URL('/apple-touch-icon-sunset.png', request.url))
    }
  } else if (pathname === '/apple-touch-icon.png') {
    return NextResponse.rewrite(new URL('/apple-touch-icon-sunrise.png', request.url))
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

  if (needsSessionLookup(pathname)) {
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
  }

  return nextWithOptionalPublicCache(request)
}

export const config = {
  matcher: [
    '/',
    '/about',
    '/features',
    '/pricing',
    '/blog',
    '/blog/:slug*',
    '/resources',
    '/case-studies',
    '/case-studies/:slug*',
    '/faq',
    '/help',
    '/contact',
    '/contact-info',
    '/privacy',
    '/terms',
    '/cookie-policy',
    '/pdpa-compliance',
    '/memorial',
    '/maintenance',
    '/robots.txt',
    '/sitemap.xml',
    '/login',
    '/register',
    '/manifest.json',
    '/favicon.ico',
    '/favicon.svg',
    '/apple-touch-icon.png',
    '/dashboard/:path*',
    '/api/subscription/:path*',
  ],
}
