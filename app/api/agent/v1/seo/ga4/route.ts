// app/api/agent/v1/seo/ga4/route.ts
// REST API v1 read-only untuk mengambil laporan trafik Google Analytics 4 (GA4) bagi agen Muse.ai.

import { NextRequest, NextResponse } from 'next/server'
import {
  buildAgentResponseHeaders,
  checkAgentRateLimit,
  verifyAgentBearer,
} from '@/lib/auth/agent'
import { GoogleSeoError } from '@/lib/google/auth'
import { getGa4Report } from '@/lib/google/ga4'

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

  try {
    const sp = req.nextUrl.searchParams
    const rawDays = sp.get('days')
    const days = rawDays ? Number.parseInt(rawDays, 10) : undefined
    const rawLimit = sp.get('limit')
    const limit = rawLimit ? Number.parseInt(rawLimit, 10) : undefined

    const data = await getGa4Report({
      days: Number.isFinite(days) ? days : undefined,
      startDate: sp.get('startDate') || undefined,
      endDate: sp.get('endDate') || undefined,
      limit: Number.isFinite(limit) ? limit : undefined,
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
      { success: false, error: 'Gagal mengambil laporan Google Analytics 4.' },
      { status: 500, headers }
    )
  }
}
