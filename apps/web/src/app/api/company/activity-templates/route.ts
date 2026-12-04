import type { NextResponse } from 'next/server'

import { proxyEmpty, proxyJson } from '@/lib/api/proxy-patch'

/** The activities new quotes start with. */
export const GET = (): Promise<NextResponse> => proxyEmpty('/api/company/activity-templates', 'GET')

export const POST = (request: Request): Promise<NextResponse> => proxyJson(request, '/api/company/activity-templates', 'POST')
