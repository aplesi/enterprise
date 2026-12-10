// app/api/agent/v1/drafts/route.ts
// REST API v1 untuk pembuatan draft artikel oleh agen Muse.ai.
// Guardrail AdSense: selalu terkunci sebagai status 'draft', wajib >= 800 kata & skor kualitas >= 80.

import { NextRequest, NextResponse } from 'next/server'
import { agentCreateDraft, AgentServiceError } from '@/lib/agent/service'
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

export async function POST(req: NextRequest) {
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
    const draft = await agentCreateDraft(body)
    return NextResponse.json(
      {
        success: true,
        data: draft,
        message:
          draft.status === 'published'
            ? 'Artikel berhasil disimpan dan langsung ditayangkan karena AGENT_ALLOW_AUTO_PUBLISH aktif.'
            : 'Draft artikel berhasil disimpan di Cloudflare D1 dan siap ditinjau editor di /admin/artikel.',
      },
      { status: 201, headers }
    )
  } catch (err: unknown) {
    if (err instanceof AgentServiceError) {
      return NextResponse.json(
        { success: false, error: err.message, details: err.details },
        { status: err.status, headers }
      )
    }
    console.error('[api/agent/v1/drafts] Error:', err)
    return NextResponse.json(
      { success: false, error: 'Gagal menyimpan draft artikel.' },
      { status: 500, headers }
    )
  }
}
