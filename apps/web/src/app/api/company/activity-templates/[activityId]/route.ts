import type { NextResponse } from 'next/server'

import { proxyEmpty, proxyJson } from '@/lib/api/proxy-patch'

type Params = { params: Promise<{ activityId: string }> }

export const PUT = async (request: Request, { params }: Params): Promise<NextResponse> =>
  proxyJson(request, `/api/company/activity-templates/${(await params).activityId}`, 'PUT')

export const DELETE = async (_request: Request, { params }: Params): Promise<NextResponse> =>
  proxyEmpty(`/api/company/activity-templates/${(await params).activityId}`, 'DELETE')
