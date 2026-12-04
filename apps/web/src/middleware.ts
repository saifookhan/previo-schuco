import createMiddleware from 'next-intl/middleware'
import { NextResponse, type NextRequest } from 'next/server'

import { defaultLocale, locales } from '@/i18n/config'
import { authConfig } from '@/lib/auth/config'
import { isDocumentNavigation } from '@/lib/http/document-navigation'

const sessionCookieName = 'previo_session'

/**
 * Signed-in non-admins hitting an admin URL from an API client get 403 JSON.
 * A browser navigation still falls through to the admin layout, which redirects
 * to /app/dashboard — the shell depends on that.
 */
const adminApiForbidden = async (request: NextRequest): Promise<NextResponse | null> => {
  const { pathname } = request.nextUrl
  // The current admin portal and the one in the client's design.
  const isAdmin = ['/admin', '/v2/admin'].some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
  if (!isAdmin || isDocumentNavigation(request)) return null

  const token = request.cookies.get(sessionCookieName)?.value
  if (!token) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  }

  // The API verifies the token.
  const headers = { Accept: 'application/json', Authorization: `Bearer ${token}` }

  try {
    const response = await fetch(`${authConfig.apiUrl}/api/me`, { headers, cache: 'no-store' })
    if (!response.ok) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }
    const data = (await response.json()) as { user?: { role?: { id?: string } } }
    if (data.user?.role?.id !== 'super-admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
  } catch {
    return NextResponse.json({ error: 'API unreachable' }, { status: 503 })
  }

  return null
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Whether the cookie can be a current session: its `sub` is a user id. Cookies from the removed demo login carry an
 * email there and the API refuses them, so they are dropped here instead of leaving the user stuck on errors.
 * Only reads the claim; the API verifies the signature.
 */
const hasUserIdSession = (token: string | undefined): boolean => {
  if (!token) return false
  try {
    const payload = JSON.parse(atob(token.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/') ?? '')) as { sub?: unknown }
    return typeof payload.sub === 'string' && UUID_RE.test(payload.sub)
  } catch {
    return false
  }
}

const intlMiddleware = createMiddleware({
  locales,
  defaultLocale,
  localePrefix: 'never',
})

const protectedPrefixes = ['/app', '/admin', '/print', '/help', '/v2']
/** The signed-out pages of the new design, under the otherwise protected /v2. */
const v2PublicPaths = ['/v2/login', '/v2/forgot-password', '/v2/set-password']

/**
 * Protect signed-in routes; delegate i18n to next-intl middleware.
 */
export default async function middleware(request: NextRequest) {
  const forbidden = await adminApiForbidden(request)
  if (forbidden) return forbidden

  const { pathname } = request.nextUrl
  const staleCookie = request.cookies.has(sessionCookieName) && !hasUserIdSession(request.cookies.get(sessionCookieName)?.value)
  if (staleCookie && (pathname === '/login' || pathname === '/v2/login')) {
    // Stay on the sign-in page, with the old cookie cleared.
    const response = intlMiddleware(request)
    response.cookies.delete(sessionCookieName)
    return response
  }
  const isProtected =
    !v2PublicPaths.includes(pathname) &&
    protectedPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))

  if (isProtected) {
    const session = request.cookies.get(sessionCookieName)
    if (!session?.value || staleCookie) {
      const loginUrl = request.nextUrl.clone()
      // The new design's pages sign in on the new design's page.
      loginUrl.pathname = pathname === '/v2' || pathname.startsWith('/v2/') ? '/v2/login' : '/login'
      loginUrl.search = ''
      loginUrl.searchParams.set('next', `${pathname}${request.nextUrl.search}`)
      const redirect = NextResponse.redirect(loginUrl)
      if (staleCookie) redirect.cookies.delete(sessionCookieName)
      return redirect
    }
    // Screenshots and the sample workbook live under /help too. Skip locale
    // handling so next-intl does not rewrite a static file.
    if (pathname.includes('.')) return NextResponse.next()
  }

  if (pathname === '/login' || pathname === '/v2/login') {
    const session = request.cookies.get(sessionCookieName)
    if (session?.value) {
      const dashboardUrl = request.nextUrl.clone()
      dashboardUrl.pathname = pathname === '/v2/login' ? '/v2/dashboard' : '/app/dashboard'
      dashboardUrl.search = ''
      return NextResponse.redirect(dashboardUrl)
    }
  }

  return intlMiddleware(request)
}

export const config = {
  matcher: ['/', '/((?!api|health|_next|_vercel|.*\\..*).*)', '/help/:path*'],
}
