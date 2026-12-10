// lib/google/gsc.ts
// Client Google Search Console Search Analytics API (read-only) untuk Cloudflare Workers.

import {
  getGoogleSeoConfig,
  getGoogleServiceAccountAccessToken,
  GoogleSeoError,
} from '@/lib/google/auth'
import type {
  GoogleSeoConfig,
  GscDimension,
  GscPerformanceResult,
  GscPerformanceRow,
  GscQueryMode,
} from '@/types'

const GSC_READONLY_SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly'
const GSC_TIMEOUT_MS = 15000

export interface GscQueryParams {
  mode?: GscQueryMode
  days?: number
  startDate?: string
  endDate?: string
  dimensions?: GscDimension[]
  rowLimit?: number
  queryFilter?: string
  pageFilter?: string
  configOverride?: Partial<GoogleSeoConfig>
  bypassTokenCache?: boolean
}

function formatDateIso(date: Date): string {
  return date.toISOString().split('T')[0]
}

function resolveDateRange(params: GscQueryParams): { startDate: string; endDate: string } {
  const isoPattern = /^\d{4}-\d{2}-\d{2}$/
  if (
    params.startDate &&
    params.endDate &&
    isoPattern.test(params.startDate) &&
    isoPattern.test(params.endDate)
  ) {
    return { startDate: params.startDate, endDate: params.endDate }
  }

  const days = Math.min(Math.max(1, Math.floor(params.days ?? 28)), 365)
  const end = new Date()
  // Data GSC biasanya memiliki jeda ~2 hari
  end.setUTCDate(end.getUTCDate() - 2)
  const start = new Date(end)
  start.setUTCDate(start.getUTCDate() - days)

  return {
    startDate: formatDateIso(start),
    endDate: formatDateIso(end),
  }
}

export async function getGscPerformance(
  params: GscQueryParams = {}
): Promise<GscPerformanceResult> {
  const config = await getGoogleSeoConfig(params.configOverride)
  if (!config.gscSiteUrl) {
    throw new GoogleSeoError('GSC_SITE_URL belum dikonfigurasi (contoh: sc-domain:aplesi.my.id).', 503)
  }

  const accessToken = await getGoogleServiceAccountAccessToken(
    [GSC_READONLY_SCOPE],
    config,
    Boolean(params.bypassTokenCache)
  )

  const mode: GscQueryMode = params.mode ?? 'top_queries'
  const { startDate, endDate } = resolveDateRange(params)
  const rowLimit = Math.min(Math.max(1, Math.floor(params.rowLimit ?? 25)), 100)

  const defaultDimensions: GscDimension[] =
    mode === 'top_pages'
      ? ['page']
      : mode === 'opportunities'
        ? ['query', 'page']
        : ['query']

  const dimensions: GscDimension[] =
    params.dimensions && params.dimensions.length > 0 ? params.dimensions : defaultDimensions

  const filters: Array<{ dimension: string; operator: string; expression: string }> = []
  if (params.queryFilter?.trim()) {
    filters.push({
      dimension: 'query',
      operator: 'contains',
      expression: params.queryFilter.trim(),
    })
  }
  if (params.pageFilter?.trim()) {
    filters.push({
      dimension: 'page',
      operator: 'contains',
      expression: params.pageFilter.trim(),
    })
  }

  const requestBody: Record<string, unknown> = {
    startDate,
    endDate,
    dimensions,
    rowLimit: mode === 'opportunities' ? Math.min(250, Math.max(rowLimit * 4, 100)) : rowLimit,
  }
  if (filters.length > 0) {
    requestBody.dimensionFilterGroups = [{ filters }]
  }

  const endpoint = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(config.gscSiteUrl)}/searchAnalytics/query`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), GSC_TIMEOUT_MS)

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    })

    const rawText = await res.text()
    let parsed: {
      rows?: Array<{
        keys?: string[]
        clicks?: number
        impressions?: number
        ctr?: number
        position?: number
      }>
      error?: { message?: string }
    } = {}
    try {
      parsed = JSON.parse(rawText) as typeof parsed
    } catch {
      // Gunakan rawText bila bukan JSON
    }

    if (!res.ok) {
      throw new GoogleSeoError(
        `Google Search Console API gagal (HTTP ${res.status}): ${parsed.error?.message || rawText.slice(0, 220)}`,
        res.status === 403 || res.status === 401 ? res.status : 502
      )
    }

    let rows: GscPerformanceRow[] = (parsed.rows || []).map((row) => ({
      keys: Array.isArray(row.keys) ? row.keys : [],
      clicks: Number(row.clicks ?? 0),
      impressions: Number(row.impressions ?? 0),
      ctr: Number(((row.ctr ?? 0) * 100).toFixed(2)),
      position: Number((row.position ?? 0).toFixed(2)),
    }))

    if (mode === 'opportunities') {
      rows = rows
        .filter((r) => r.position >= 8 && r.position <= 20 && r.impressions >= 10)
        .sort((a, b) => b.impressions - a.impressions)
        .slice(0, rowLimit)
    }

    return {
      siteUrl: config.gscSiteUrl,
      mode,
      startDate,
      endDate,
      dimensions,
      totalRows: rows.length,
      rows,
    }
  } catch (err: unknown) {
    if (err instanceof GoogleSeoError) throw err
    if (err instanceof Error && err.name === 'AbortError') {
      throw new GoogleSeoError('Permintaan ke Google Search Console API timeout (15 detik).', 504)
    }
    throw new GoogleSeoError(
      `Gagal menghubungi Google Search Console API: ${err instanceof Error ? err.message : String(err)}`,
      502
    )
  } finally {
    clearTimeout(timer)
  }
}
