// app/api/agent/v1/drafts/[slug]/route.ts
// REST API v1 untuk merevisi artikel berstatus draft (scope: articles:draft, bucket: write).
// Guardrail AdSense: hanya izinkan status 'draft', wajib >= 800 kata & skor >= 80 bila konten diubah,
// dan selalu terkunci pada status 'draft'.

import { NextRequest, NextResponse } from 'next/server'
import { agentUpdateDraft, AgentServiceError } from '@/lib/agent/service'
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

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const headers = buildAgentResponseHeaders(req.headers.get('origin'))

  const auth = await verifyAgentBearer(req, 'articles:draft')
  if (!auth.ok) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: auth.status, headers }
    )
  }

  const rateLimit = await checkAgentRateLimit(auth.context.keyId, 'write')
  headers['X-RateLimit-Limit'] = String(rateLimit.limit)
  headers['X-RateLimit-Remaining'] = String(rateLimit.remaining)
  headers['X-RateLimit-Reset'] = String(rateLimit.resetSeconds)

  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: 'Batas permintaan tulis agen (20/jam) telah terlampaui. Coba lagi nanti.',
      },
      { status: 429, headers }
    )
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json(
      { success: false, error: 'Body permintaan harus berupa JSON yang valid.' },
      { status: 400, headers }
    )
  }

  try {
    const { slug } = await params
    const result = await agentUpdateDraft(slug, body)

    return NextResponse.json(
      {
        success: true,
        data: result,
        message:
          result.status === 'published'
            ? 'Draft artikel berhasil diperbarui dan ditayangkan karena AGENT_ALLOW_AUTO_PUBLISH aktif.'
            : 'Draft artikel berhasil diperbarui (status tetap terkunci sebagai draft).',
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
    console.error('[api/agent/v1/drafts/[slug]] Error:', err)
    return NextResponse.json(
      { success: false, error: 'Gagal memperbarui draft artikel.' },
      { status: 500, headers }
    )
  }
}
