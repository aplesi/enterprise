// app/api/agent/v1/seo/gsc/route.ts
// REST API v1 read-only untuk mengambil data performa Google Search Console (GSC) bagi agen Muse.ai.

import { NextRequest, NextResponse } from 'next/server'
import {
  buildAgentResponseHeaders,
  checkAgentRateLimit,
  verifyAgentBearer,
} from '@/lib/auth/agent'
import { GoogleSeoError } from '@/lib/google/auth'
import { getGscPerformance } from '@/lib/google/gsc'
import type { GscDimension, GscQueryMode } from '@/types'

const VALID_MODES = new Set<GscQueryMode>(['top_queries', 'top_pages', 'opportunities'])
const VALID_DIMENSIONS = new Set<GscDimension>(['query', 'page', 'country', 'device'])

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
    const rawMode = sp.get('mode')?.trim() as GscQueryMode | undefined
    const mode: GscQueryMode = rawMode && VALID_MODES.has(rawMode) ? rawMode : 'top_queries'

    const rawDays = sp.get('days')
    const days = rawDays ? Number.parseInt(rawDays, 10) : undefined
    const rawLimit = sp.get('limit')
    const rowLimit = rawLimit ? Number.parseInt(rawLimit, 10) : undefined

    const rawDims = sp.get('dimensions')
    const dimensions = rawDims
      ? rawDims
          .split(',')
          .map((d) => d.trim() as GscDimension)
          .filter((d) => VALID_DIMENSIONS.has(d))
      : undefined

    const data = await getGscPerformance({
      mode,
      days: Number.isFinite(days) ? days : undefined,
      startDate: sp.get('startDate') || undefined,
      endDate: sp.get('endDate') || undefined,
      dimensions: dimensions && dimensions.length > 0 ? dimensions : undefined,
      rowLimit: Number.isFinite(rowLimit) ? rowLimit : undefined,
      queryFilter: sp.get('queryFilter') || undefined,
      pageFilter: sp.get('pageFilter') || undefined,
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
      { success: false, error: 'Gagal mengambil data Google Search Console.' },
      { status: 500, headers }
    )
  }
}
