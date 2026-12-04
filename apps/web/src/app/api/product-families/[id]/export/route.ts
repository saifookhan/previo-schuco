import type { NextResponse } from 'next/server'

import { proxyDownload } from '@/lib/api/proxy-patch'

/** One family as an Excel file. */
export const GET = async (_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> => {
  const { id } = await params
  return proxyDownload(`/api/product-families/${encodeURIComponent(id)}/export`)
}
