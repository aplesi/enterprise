// app/api/agent/v1/seo/keywords/route.ts
// REST API v1 read-only untuk riset kata kunci Indonesia (Google Autocomplete + GSC + Google Ads Keyword Planner).

import { NextRequest, NextResponse } from 'next/server'
import {
  buildAgentResponseHeaders,
  checkAgentRateLimit,
  verifyAgentBearer,
} from '@/lib/auth/agent'
import { GoogleSeoError } from '@/lib/google/auth'
import { researchKeywords } from '@/lib/google/keywords'

interface KeywordRequestBody {
  seedKeywords?: unknown
  keyword?: unknown
  includeAutocomplete?: unknown
  includeGsc?: unknown
  includeGoogleAds?: unknown
  expandPrefixes?: unknown
  limit?: unknown
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: buildAgentResponseHeaders(req.headers.get('origin')),
  })
}

export async function POST(req: NextRequest) {
  const headers = buildAgentResponseHeaders(req.headers.get('origin'))

  const auth = await verifyAgentBearer(req, 'articles:read')
  if (!auth.ok) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: auth.status, headers }
    )
  }

  const rl = await checkAgentRateLimit(auth.context.keyId, 'read')
  headers['X-RateLimit-Limit'] = String(rl.limit)
  headers['X-RateLimit-Remaining'] = String(rl.remaining)
  headers['X-RateLimit-Reset'] = String(rl.resetSeconds)

  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'Batas permintaan baca agen terlampaui. Coba lagi nanti.' },
      { status: 429, headers }
    )
  }

  let body: KeywordRequestBody
  try {
    const parsed = (await req.json()) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json(
        { success: false, error: 'Body permintaan harus berupa objek JSON yang valid.' },
        { status: 400, headers }
      )
    }
    body = parsed as KeywordRequestBody
  } catch {
    return NextResponse.json(
      { success: false, error: 'Body permintaan harus berupa JSON yang valid.' },
      { status: 400, headers }
    )
  }

  const seeds: string[] = []
  if (Array.isArray(body.seedKeywords)) {
    for (const item of body.seedKeywords) {
      if (typeof item === 'string' && item.trim()) seeds.push(item.trim())
    }
  } else if (typeof body.keyword === 'string' && body.keyword.trim()) {
    seeds.push(body.keyword.trim())
  }

  try {
    const data = await researchKeywords({
      seedKeywords: seeds,
      includeAutocomplete:
        typeof body.includeAutocomplete === 'boolean' ? body.includeAutocomplete : true,
      includeGsc: typeof body.includeGsc === 'boolean' ? body.includeGsc : true,
      includeGoogleAds: typeof body.includeGoogleAds === 'boolean' ? body.includeGoogleAds : true,
      expandPrefixes: typeof body.expandPrefixes === 'boolean' ? body.expandPrefixes : true,
      limit: typeof body.limit === 'number' && Number.isFinite(body.limit) ? body.limit : 30,
    })

    return NextResponse.json({ success: true, data }, { status: 200, headers })
  } catch (err: unknown) {
    if (err instanceof GoogleSeoError) {
      return NextResponse.json(
        { success: false, error: err.message, ...(err.details ? { details: err.details } : {}) },
        { status: err.status, headers }
      )
    }
    return NextResponse.json(
      { success: false, error: 'Gagal menjalankan riset kata kunci.' },
      { status: 500, headers }
    )
  }
}
