// app/api/agent/v1/categories/route.ts
// REST API v1 (Read-Only) untuk daftar kategori resmi APLESI

import { NextRequest, NextResponse } from 'next/server'
import { agentListCategories } from '@/lib/agent/service'
import {
  buildAgentResponseHeaders,
  checkAgentRateLimit,
  verifyAgentBearer,
} from '@/lib/auth/agent'

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: buildAgentResponseHeaders(req.headers.get('origin')),
  })
}

export async function GET(req: NextRequest) {
  const headers = buildAgentResponseHeaders(req.headers.get('origin'))

  const auth = await verifyAgentBearer(req, 'categories:read')
  if (!auth.ok) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: auth.status, headers }
    )
  }

  const rateLimit = await checkAgentRateLimit(auth.context.keyId, 'read')
  headers['X-RateLimit-Limit'] = String(rateLimit.limit)
  headers['X-RateLimit-Remaining'] = String(rateLimit.remaining)
  headers['X-RateLimit-Reset'] = String(rateLimit.resetSeconds)

  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: 'Batas permintaan baca agen terlampaui. Coba lagi beberapa saat.',
      },
      { status: 429, headers }
    )
  }

  const categories = agentListCategories()
  return NextResponse.json(
    { success: true, data: categories, meta: { total: categories.length } },
    { status: 200, headers }
  )
}
