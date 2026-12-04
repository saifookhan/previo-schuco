import type { NextResponse } from 'next/server'

import { proxyDownload } from '@/lib/api/proxy-patch'

/** The company's users as an Excel file. */
export const GET = (): Promise<NextResponse> => proxyDownload('/api/users/export')
