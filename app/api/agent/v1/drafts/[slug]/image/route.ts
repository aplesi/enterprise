// app/api/agent/v1/drafts/[slug]/image/route.ts
// REST API v1 untuk membuat dan mengunggah gambar draft ke Cloudinary.
// Hanya diizinkan pada artikel berstatus 'draft' (menolak artikel published).

import { NextRequest, NextResponse } from 'next/server'
import { agentGenerateDraftImage, AgentServiceError } from '@/lib/agent/service'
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

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const headers = buildAgentResponseHeaders(req.headers.get('origin'))

  const auth = await verifyAgentBearer(req, 'images:generate')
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
        error: 'Batas permintaan pembuatan gambar agen (5/jam) telah terlampaui.',
      },
      { status: 429, headers }
    )
  }

  let prompt: string | undefined
  try {
    const text = await req.text()
    if (text.trim()) {
      const parsed: unknown = JSON.parse(text)
      if (parsed && typeof parsed === 'object' && 'prompt' in parsed) {
        const rawPrompt = (parsed as { prompt?: unknown }).prompt
        if (typeof rawPrompt === 'string') {
          prompt = rawPrompt
        }
      }
    }
  } catch {
    return NextResponse.json(
      { success: false, error: 'Body permintaan harus berupa JSON yang valid.' },
      { status: 400, headers }
    )
  }

  try {
    const { slug } = await params
    const result = await agentGenerateDraftImage(slug, prompt)

    return NextResponse.json(
      {
        success: true,
        data: result,
        message: 'Gambar ilustrasi draft berhasil dibuat dan disimpan ke Cloudinary.',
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
    console.error('[api/agent/v1/drafts/[slug]/image] Error:', err)
    return NextResponse.json(
      { success: false, error: 'Gagal membuat gambar ilustrasi draft.' },
      { status: 500, headers }
    )
  }
}
