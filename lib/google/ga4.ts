// lib/google/ga4.ts
// Client Google Analytics 4 Data API v1beta (read-only) untuk Cloudflare Workers.

import {
  getGoogleSeoConfig,
  getGoogleServiceAccountAccessToken,
  GoogleSeoError,
} from '@/lib/google/auth'
import type {
  Ga4ChannelMetricRow,
  Ga4PageMetricRow,
  Ga4ReportResult,
  GoogleSeoConfig,
} from '@/types'

const GA4_READONLY_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly'
const GA4_TIMEOUT_MS = 15000

export interface Ga4ReportParams {
  days?: number
  startDate?: string
  endDate?: string
  limit?: number
  configOverride?: Partial<GoogleSeoConfig>
  bypassTokenCache?: boolean
}

interface Ga4RunReportResponse {
  rows?: Array<{
    dimensionValues?: Array<{ value?: string }>
    metricValues?: Array<{ value?: string }>
  }>
  totals?: Array<{
    metricValues?: Array<{ value?: string }>
  }>
  error?: { message?: string }
}

function resolveGa4Dates(params: Ga4ReportParams): { startDate: string; endDate: string } {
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
  return {
    startDate: `${days}daysAgo`,
    endDate: 'today',
  }
}

async function runGa4Query(
  propertyId: string,
  accessToken: string,
  body: Record<string, unknown>
): Promise<Ga4RunReportResponse> {
  const endpoint = `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propertyId)}:runReport`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), GA4_TIMEOUT_MS)

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    })

    const rawText = await res.text()
    let parsed: Ga4RunReportResponse = {}
    try {
      parsed = JSON.parse(rawText) as Ga4RunReportResponse
    } catch {
      // Gunakan rawText bila gagal parse
    }

    if (!res.ok) {
      throw new GoogleSeoError(
        `Google Analytics 4 Data API gagal (HTTP ${res.status}): ${parsed.error?.message || rawText.slice(0, 220)}`,
        res.status === 403 || res.status === 401 ? res.status : 502
      )
    }

    return parsed
  } catch (err: unknown) {
    if (err instanceof GoogleSeoError) throw err
    if (err instanceof Error && err.name === 'AbortError') {
      throw new GoogleSeoError('Permintaan ke Google Analytics 4 API timeout (15 detik).', 504)
    }
    throw new GoogleSeoError(
      `Gagal menghubungi Google Analytics 4 API: ${err instanceof Error ? err.message : String(err)}`,
      502
    )
  } finally {
    clearTimeout(timer)
  }
}

export async function getGa4Report(params: Ga4ReportParams = {}): Promise<Ga4ReportResult> {
  const config = await getGoogleSeoConfig(params.configOverride)
  if (!config.ga4PropertyId) {
    throw new GoogleSeoError(
      'GA4_PROPERTY_ID belum dikonfigurasi. Masukkan angka Property ID GA4 di /admin/settings.',
      503
    )
  }

  const accessToken = await getGoogleServiceAccountAccessToken(
    [GA4_READONLY_SCOPE],
    config,
    Boolean(params.bypassTokenCache)
  )

  const { startDate, endDate } = resolveGa4Dates(params)
  const limit = Math.min(Math.max(1, Math.floor(params.limit ?? 20)), 100)

  const [pagesReport, channelsReport] = await Promise.all([
    runGa4Query(config.ga4PropertyId, accessToken, {
      dateRanges: [{ startDate, endDate }],
      dimensions: [{ name: 'pagePath' }, { name: 'pageTitle' }],
      metrics: [
        { name: 'screenPageViews' },
        { name: 'activeUsers' },
        { name: 'sessions' },
        { name: 'averageSessionDuration' },
        { name: 'bounceRate' },
      ],
      orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
      limit,
      metricAggregations: ['TOTAL'],
    }),
    runGa4Query(config.ga4PropertyId, accessToken, {
      dateRanges: [{ startDate, endDate }],
      dimensions: [{ name: 'sessionDefaultChannelGroup' }],
      metrics: [
        { name: 'sessions' },
        { name: 'activeUsers' },
        { name: 'screenPageViews' },
      ],
      orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
      limit: 10,
    }),
  ])

  const topPages: Ga4PageMetricRow[] = (pagesReport.rows || []).map((row) => ({
    pagePath: row.dimensionValues?.[0]?.value || '/',
    pageTitle: row.dimensionValues?.[1]?.value || undefined,
    screenPageViews: Number(row.metricValues?.[0]?.value ?? 0),
    activeUsers: Number(row.metricValues?.[1]?.value ?? 0),
    sessions: Number(row.metricValues?.[2]?.value ?? 0),
    averageSessionDurationSec: Number(Number(row.metricValues?.[3]?.value ?? 0).toFixed(1)),
    bounceRate: Number((Number(row.metricValues?.[4]?.value ?? 0) * 100).toFixed(2)),
  }))

  const channels: Ga4ChannelMetricRow[] = (channelsReport.rows || []).map((row) => ({
    channel: row.dimensionValues?.[0]?.value || 'Unknown',
    sessions: Number(row.metricValues?.[0]?.value ?? 0),
    activeUsers: Number(row.metricValues?.[1]?.value ?? 0),
    screenPageViews: Number(row.metricValues?.[2]?.value ?? 0),
  }))

  const totalMetrics = pagesReport.totals?.[0]?.metricValues
  const totals = {
    screenPageViews: totalMetrics
      ? Number(totalMetrics[0]?.value ?? 0)
      : topPages.reduce((sum, p) => sum + p.screenPageViews, 0),
    activeUsers: totalMetrics
      ? Number(totalMetrics[1]?.value ?? 0)
      : topPages.reduce((sum, p) => sum + p.activeUsers, 0),
    sessions: totalMetrics
      ? Number(totalMetrics[2]?.value ?? 0)
      : topPages.reduce((sum, p) => sum + p.sessions, 0),
    averageSessionDurationSec: totalMetrics
      ? Number(Number(totalMetrics[3]?.value ?? 0).toFixed(1))
      : topPages.length > 0
        ? Number(
            (
              topPages.reduce((sum, p) => sum + p.averageSessionDurationSec, 0) / topPages.length
            ).toFixed(1)
          )
        : 0,
  }

  return {
    propertyId: config.ga4PropertyId,
    startDate,
    endDate,
    totals,
    topPages,
    channels,
  }
}
