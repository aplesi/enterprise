// app/api/agent/v1/articles/[slug]/route.ts
// REST API v1 (Read-Only) untuk mengambil detail 1 artikel published berdasarkan slug

import { NextRequest, NextResponse } from 'next/server'
import { agentGetArticle, AgentServiceError } from '@/lib/agent/service'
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

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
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
    const { slug } = await params
    const artikel = await agentGetArticle(slug)

    return NextResponse.json({ success: true, data: artikel }, { status: 200, headers })
  } catch (err: unknown) {
    if (err instanceof AgentServiceError) {
      return NextResponse.json(
        { success: false, error: err.message, details: err.details },
        { status: err.status, headers }
      )
    }
    console.error('[api/agent/v1/articles/[slug]] Error:', err)
    return NextResponse.json(
      { success: false, error: 'Gagal mengambil detail artikel.' },
      { status: 500, headers }
    )
  }
}
