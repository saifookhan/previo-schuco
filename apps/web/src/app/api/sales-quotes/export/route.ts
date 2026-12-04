import type { NextResponse } from 'next/server'

import { proxyDownload } from '@/lib/api/proxy-patch'

/** Every quote as a zip of Excel files. */
export const GET = (): Promise<NextResponse> => proxyDownload('/api/sales-quotes/export')
