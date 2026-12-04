import type { NextResponse } from 'next/server'

import { proxyDownload } from '@/lib/api/proxy-patch'

/** Every user as an Excel file (super-admin). */
export const GET = (): Promise<NextResponse> => proxyDownload('/api/admin/users/export')
