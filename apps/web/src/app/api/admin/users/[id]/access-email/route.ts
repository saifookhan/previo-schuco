import type { NextResponse } from 'next/server'

import { proxyEmpty } from '@/lib/api/proxy-patch'

/** Proxies "resend invite" / "send password reset email" for any user (super-admin). */
export const POST = async (_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> => {
  const { id } = await params
  return proxyEmpty(`/api/admin/users/${encodeURIComponent(id)}/access-email`, 'POST')
}
