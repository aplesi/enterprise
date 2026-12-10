// app/api/settings/test-google-seo/route.ts
// Endpoint admin untuk menguji koneksi GSC, GA4, dan Google Ads Keyword Planner dari /admin/settings.

import { NextRequest, NextResponse } from 'next/server'
import { getGoogleSeoConfig, GoogleSeoError } from '@/lib/google/auth'
import { getGscPerformance } from '@/lib/google/gsc'
import { getGa4Report } from '@/lib/google/ga4'
import { fetchGoogleAdsKeywordIdeas } from '@/lib/google/keywords'
import type { GoogleSeoConfig, GoogleSeoTestResult } from '@/types'

interface TestGoogleSeoBody {
  service?: 'gsc' | 'ga4' | 'google_ads'
  overrides?: Partial<GoogleSeoConfig>
}

export async function POST(req: NextRequest) {
  const startTime = Date.now()

  let body: TestGoogleSeoBody
  try {
    body = (await req.json()) as TestGoogleSeoBody
  } catch {
    return NextResponse.json(
      { success: false, message: 'Format JSON permintaan tidak valid.' },
      { status: 400 }
    )
  }

  const service = body.service
  if (service !== 'gsc' && service !== 'ga4' && service !== 'google_ads') {
    return NextResponse.json(
      { success: false, message: 'Parameter service wajib salah satu dari: gsc, ga4, google_ads.' },
      { status: 400 }
    )
  }

  try {
    if (service === 'gsc') {
      const res = await getGscPerformance({
        mode: 'top_queries',
        days: 7,
        rowLimit: 5,
        configOverride: body.overrides,
        bypassTokenCache: true,
      })
      const payload: GoogleSeoTestResult = {
        service: 'gsc',
        success: true,
        latencyMs: Date.now() - startTime,
        message: `Koneksi Google Search Console (${res.siteUrl}) berhasil — ${res.totalRows} query ditemukan (7 hari terakhir).`,
        details: { siteUrl: res.siteUrl, totalRows: res.totalRows },
      }
      return NextResponse.json(payload)
    }

    if (service === 'ga4') {
      const res = await getGa4Report({
        days: 7,
        limit: 5,
        configOverride: body.overrides,
        bypassTokenCache: true,
      })
      const payload: GoogleSeoTestResult = {
        service: 'ga4',
        success: true,
        latencyMs: Date.now() - startTime,
        message: `Koneksi Google Analytics 4 (Property ${res.propertyId}) berhasil — ${res.totals.screenPageViews} pageviews & ${res.totals.activeUsers} pengguna aktif (7 hari terakhir).`,
        details: {
          propertyId: res.propertyId,
          screenPageViews: res.totals.screenPageViews,
          activeUsers: res.totals.activeUsers,
        },
      }
      return NextResponse.json(payload)
    }

    const config = await getGoogleSeoConfig(body.overrides)
    const ideas = await fetchGoogleAdsKeywordIdeas(['budidaya lele'], config, 5, true)
    const payload: GoogleSeoTestResult = {
      service: 'google_ads',
      success: true,
      latencyMs: Date.now() - startTime,
      message: `Koneksi Google Ads Keyword Planner (Customer ${config.googleAdsCustomerId}) berhasil — ${ideas.length} ide kata kunci diterima.`,
      details: {
        customerId: config.googleAdsCustomerId,
        sampleCount: ideas.length,
        topKeyword: ideas[0]?.keyword || null,
      },
    }
    return NextResponse.json(payload)
  } catch (err: unknown) {
    const message =
      err instanceof GoogleSeoError || err instanceof Error
        ? err.message
        : 'Gagal menguji koneksi layanan Google SEO.'
    const payload: GoogleSeoTestResult = {
      service,
      success: false,
      latencyMs: Date.now() - startTime,
      message,
    }
    return NextResponse.json(payload, { status: 400 })
  }
}
