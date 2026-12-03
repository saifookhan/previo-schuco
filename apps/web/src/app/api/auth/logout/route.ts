import { NextResponse } from 'next/server'

import { authConfig } from '@/lib/auth/config'
import { attachClearedSession } from '@/lib/auth/session'

/**
 * Clear the session cookie on this response. The browser applies
 * Set-Cookie before the fetch promise resolves, so the client can confirm
 * the cookie is gone (GET /api/auth/session) before it navigates.
 */
export const POST = async (): Promise<NextResponse> => {
  return attachClearedSession(NextResponse.json({ ok: true }))
}

/** The sign-in pages a logout may end on: the current design's and the new one's. */
const LOGIN_PATHS = ['/login', '/v2/login']

export const GET = async (request: Request): Promise<NextResponse> => {
  const to = new URL(request.url).searchParams.get('to')
  const login = to && LOGIN_PATHS.includes(to) ? to : '/login'
  return attachClearedSession(NextResponse.redirect(new URL(login, authConfig.appUrl)))
}
