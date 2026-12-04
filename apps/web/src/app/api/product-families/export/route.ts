import { NextResponse } from 'next/server'

import { authConfig } from '@/lib/auth/config'
import { buildAuthHeaders } from '@/lib/api/server-client'

/**
 * The families list as an Excel file. A form POST with the ids the list shows (a long list doesn't fit in a URL);
 * the file streams back to the browser as a download.
 */
export const POST = async (request: Request): Promise<NextResponse> => {
  const headers = await buildAuthHeaders()
  if (!headers) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })

  const form = await request.formData().catch(() => null)
  const ids = String(form?.get('ids') ?? '').split(',').filter(Boolean)
  const response = await fetch(`${authConfig.apiUrl}/api/product-families/export`, { method: 'POST', headers, body: JSON.stringify({ ids }), cache: 'no-store' })
  if (!response.ok) return NextResponse.json(await response.json().catch(() => ({ error: 'Invalid response from API' })), { status: response.status })
  return new NextResponse(response.body, {
    headers: {
      'Content-Type': response.headers.get('Content-Type') ?? 'application/octet-stream',
      'Content-Disposition': response.headers.get('Content-Disposition') ?? 'attachment',
      'Cache-Control': 'no-store',
    },
  })
}
