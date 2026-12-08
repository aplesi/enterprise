// app/api/agent/v1/articles/route.ts
// REST API v1 (Read-Only) untuk daftar & pencarian artikel published bagi agen Muse.ai

import { NextRequest, NextResponse } from 'next/server'
import { agentListArticles, AgentServiceError } from '@/lib/agent/service'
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

  const auth = await verifyAgentBearer(req, 'articles:read')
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

  try {
    const { searchParams } = new URL(req.url)
    const q = searchParams.get('q') || undefined
    const kategori = searchParams.get('kategori') || undefined
    const limitParam = searchParams.get('limit')
    const offsetParam = searchParams.get('offset')

    const limit = limitParam ? Number.parseInt(limitParam, 10) : 20
    const offset = offsetParam ? Number.parseInt(offsetParam, 10) : 0

    const result = await agentListArticles({
      q,
      kategori,
      limit: Number.isFinite(limit) ? limit : 20,
      offset: Number.isFinite(offset) ? offset : 0,
    })

    return NextResponse.json(
      {
        success: true,
        data: result.items,
        meta: {
          total: result.total,
          limit: result.limit,
          offset: result.offset,
        },
      },
      { status: 200, headers }
    )
  } catch (err: unknown) {
    if (err instanceof AgentServiceError) {
      return NextResponse.json(
        { success: false, error: err.message, details: err.details },
        { status: err.status, headers }
      )
    }
    console.error('[api/agent/v1/articles] Error:', err)
    return NextResponse.json(
      { success: false, error: 'Gagal mengambil daftar artikel.' },
      { status: 500, headers }
    )
  }
}
