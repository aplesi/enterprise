import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { generateKeyPairSync } from 'node:crypto'
import { NextRequest } from 'next/server'
import * as kvModule from '@/lib/cloudflare/kv'
import {
  getGoogleSeoAccessToken,
  getGoogleServiceAccountAccessToken,
  signServiceAccountJwt,
} from '@/lib/google/auth'
import { getGscPerformance } from '@/lib/google/gsc'
import { getGa4Report } from '@/lib/google/ga4'
import { researchKeywords } from '@/lib/google/keywords'
import { POST as mcpHandler } from '@/app/api/agent/mcp/route'
import type { GoogleSeoConfig } from '@/types'

const { privateKey: TEST_RSA_PRIVATE_KEY_PEM } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
})

function buildBaseConfig(overrides: Partial<GoogleSeoConfig> = {}): GoogleSeoConfig {
  return {
    oauthClientId: '',
    oauthClientSecret: '',
    oauthRefreshToken: '',
    serviceAccountEmail: 'aplesi-seo@test-proj.iam.gserviceaccount.com',
    serviceAccountPrivateKey: TEST_RSA_PRIVATE_KEY_PEM,
    gscSiteUrl: 'sc-domain:aplesi.my.id',
    ga4PropertyId: '123456789',
    googleAdsDeveloperToken: '',
    googleAdsCustomerId: '',
    googleAdsLoginCustomerId: '',
    googleAdsClientId: '',
    googleAdsClientSecret: '',
    googleAdsRefreshToken: '',
    ...overrides,
  }
}

describe('Google SEO Tools (GSC, GA4, Autocomplete & Google Ads Keyword Planner)', () => {
  const originalEnv = process.env
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    process.env = { ...originalEnv }
  })

  afterEach(() => {
    process.env = originalEnv
    globalThis.fetch = originalFetch
  })

  describe('Web Crypto RS256 Service Account Auth', () => {
    it('menandatangani JWT RS256 valid dan menyimpan cache token ke KV', async () => {
      const jwt = await signServiceAccountJwt(
        'aplesi-seo@test-proj.iam.gserviceaccount.com',
        TEST_RSA_PRIVATE_KEY_PEM,
        ['https://www.googleapis.com/auth/webmasters.readonly']
      )
      const parts = jwt.split('.')
      expect(parts).toHaveLength(3)
      const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as {
        alg: string
        typ: string
      }
      expect(header).toEqual({ alg: 'RS256', typ: 'JWT' })

      const kvStore = new Map<string, string>()
      vi.spyOn(kvModule, 'kvGet').mockImplementation(async (k: string) => kvStore.get(k) ?? null)
      vi.spyOn(kvModule, 'kvSet').mockImplementation(async (k: string, v: string) => {
        kvStore.set(k, v)
        return true
      })

      const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ access_token: 'ya29.mock-sa-token', expires_in: 3600 }), {
          status: 200,
        })
      )
      globalThis.fetch = fetchMock as unknown as typeof fetch

      const cfg = buildBaseConfig()
      const token1 = await getGoogleServiceAccountAccessToken(
        ['https://www.googleapis.com/auth/webmasters.readonly'],
        cfg
      )
      const token2 = await getGoogleServiceAccountAccessToken(
        ['https://www.googleapis.com/auth/webmasters.readonly'],
        cfg
      )

      expect(token1).toBe('ya29.mock-sa-token')
      expect(token2).toBe('ya29.mock-sa-token')
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('memprioritaskan OAuth 2.0 Refresh Token (aplesi.co@gmail.com) dibanding Service Account bila dikonfigurasi', async () => {
      vi.spyOn(kvModule, 'kvGet').mockResolvedValue(null)
      vi.spyOn(kvModule, 'kvSet').mockResolvedValue(true)

      const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ access_token: 'ya29.mock-oauth-token', expires_in: 3600 }), {
          status: 200,
        })
      )
      globalThis.fetch = fetchMock as unknown as typeof fetch

      const cfg = buildBaseConfig({
        oauthClientId: 'cid-123.apps.googleusercontent.com',
        oauthClientSecret: 'csec-123',
        oauthRefreshToken: '1//0g-refresh-token',
      })
      const token = await getGoogleSeoAccessToken(
        ['https://www.googleapis.com/auth/webmasters.readonly'],
        cfg
      )

      expect(token).toBe('ya29.mock-oauth-token')
      const bodyStr = String(fetchMock.mock.calls[0]?.[1]?.body ?? '')
      expect(bodyStr).toContain('grant_type=refresh_token')
    })
  })

  describe('Google Search Console (GSC)', () => {
    it('mengambil performa GSC dan menyaring quick-win opportunities (posisi 8-20)', async () => {
      vi.spyOn(kvModule, 'kvGet').mockResolvedValue(null)
      vi.spyOn(kvModule, 'kvSet').mockResolvedValue(true)

      const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.includes('oauth2.googleapis.com/token')) {
          return new Response(JSON.stringify({ access_token: 'ya29.gsc-token' }), { status: 200 })
        }
        return new Response(
          JSON.stringify({
            rows: [
              { keys: ['budidaya lele bioflok', 'https://aplesi.my.id/artikel/bioflok'], clicks: 12, impressions: 450, ctr: 0.0267, position: 11.4 },
              { keys: ['pakan lele alami', 'https://aplesi.my.id/artikel/pakan'], clicks: 80, impressions: 500, ctr: 0.16, position: 2.3 },
              { keys: ['penyakit jamur ikan nila', 'https://aplesi.my.id/artikel/jamur'], clicks: 5, impressions: 220, ctr: 0.0227, position: 15.8 },
            ],
          }),
          { status: 200 }
        )
      })
      globalThis.fetch = fetchMock as unknown as typeof fetch

      const res = await getGscPerformance({
        mode: 'opportunities',
        days: 28,
        configOverride: buildBaseConfig(),
      })

      expect(res.mode).toBe('opportunities')
      expect(res.totalRows).toBe(2)
      expect(res.rows[0].keys[0]).toBe('budidaya lele bioflok')
      expect(res.rows[1].keys[0]).toBe('penyakit jamur ikan nila')
    })
  })

  describe('Google Analytics 4 (GA4)', () => {
    it('mengambil totals, topPages, dan channels dari GA4 Data API', async () => {
      vi.spyOn(kvModule, 'kvGet').mockResolvedValue(null)
      vi.spyOn(kvModule, 'kvSet').mockResolvedValue(true)

      const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url.includes('oauth2.googleapis.com/token')) {
          return new Response(JSON.stringify({ access_token: 'ya29.ga4-token' }), { status: 200 })
        }
        const body = String(init?.body ?? '')
        if (body.includes('sessionDefaultChannelGroup')) {
          return new Response(
            JSON.stringify({
              rows: [
                {
                  dimensionValues: [{ value: 'Organic Search' }],
                  metricValues: [{ value: '1200' }, { value: '950' }, { value: '1850' }],
                },
              ],
            }),
            { status: 200 }
          )
        }
        return new Response(
          JSON.stringify({
            rows: [
              {
                dimensionValues: [{ value: '/artikel/budidaya-lele' }, { value: 'Budidaya Lele' }],
                metricValues: [
                  { value: '640' },
                  { value: '480' },
                  { value: '510' },
                  { value: '142.5' },
                  { value: '0.38' },
                ],
              },
            ],
            totals: [
              {
                metricValues: [{ value: '2400' }, { value: '1500' }, { value: '1700' }, { value: '130.2' }],
              },
            ],
          }),
          { status: 200 }
        )
      })
      globalThis.fetch = fetchMock as unknown as typeof fetch

      const report = await getGa4Report({
        days: 28,
        configOverride: buildBaseConfig(),
      })

      expect(report.propertyId).toBe('123456789')
      expect(report.totals.screenPageViews).toBe(2400)
      expect(report.topPages).toHaveLength(1)
      expect(report.topPages[0].pagePath).toBe('/artikel/budidaya-lele')
      expect(report.topPages[0].bounceRate).toBe(38)
      expect(report.channels[0].channel).toBe('Organic Search')
    })
  })

  describe('Keyword Research (Tahap 1 Autocomplete + Tahap 2 Google Ads)', () => {
    it('Tahap 1: bekerja gratis via Google Autocomplete Indonesia saat Google Ads belum dikonfigurasi', async () => {
      vi.spyOn(kvModule, 'kvGet').mockResolvedValue(null)
      const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.includes('suggestqueries.google.com')) {
          return new Response(
            JSON.stringify(['budidaya nila', ['budidaya nila bioflok', 'budidaya nila kolam terpal']]),
            { status: 200 }
          )
        }
        return new Response('Not Found', { status: 404 })
      })
      globalThis.fetch = fetchMock as unknown as typeof fetch

      const result = await researchKeywords({
        seedKeywords: ['budidaya nila'],
        expandPrefixes: false,
        includeGsc: false,
        configOverride: buildBaseConfig({ serviceAccountEmail: '', serviceAccountPrivateKey: '' }),
      })

      expect(result.googleAdsConfigured).toBe(false)
      expect(result.sourcesUsed).toEqual(['autocomplete'])
      expect(result.ideas.map((i) => i.keyword)).toContain('budidaya nila bioflok')
    })

    it('Tahap 2: menggabungkan Google Ads Keyword Planner (volume & kompetisi) dengan Autocomplete', async () => {
      vi.spyOn(kvModule, 'kvGet').mockResolvedValue(null)
      vi.spyOn(kvModule, 'kvSet').mockResolvedValue(true)

      const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        if (url.includes('oauth2.googleapis.com/token')) {
          return new Response(JSON.stringify({ access_token: 'ya29.ads-token' }), { status: 200 })
        }
        if (url.includes('googleads.googleapis.com')) {
          return new Response(
            JSON.stringify({
              results: [
                {
                  text: 'budidaya ikan nila bioflok',
                  keywordIdeaMetrics: {
                    avgMonthlySearches: '8100',
                    competition: 'MEDIUM',
                    competitionIndex: '48',
                    lowTopOfPageBidMicros: '1200000',
                    highTopOfPageBidMicros: '3500000',
                  },
                },
              ],
            }),
            { status: 200 }
          )
        }
        if (url.includes('suggestqueries.google.com')) {
          return new Response(
            JSON.stringify(['budidaya ikan nila', ['budidaya ikan nila bioflok', 'budidaya ikan nila pemula']]),
            { status: 200 }
          )
        }
        return new Response('Not Found', { status: 404 })
      })
      globalThis.fetch = fetchMock as unknown as typeof fetch

      const result = await researchKeywords({
        seedKeywords: ['budidaya ikan nila'],
        expandPrefixes: false,
        includeGsc: false,
        configOverride: buildBaseConfig({
          googleAdsCustomerId: '1234567890',
          oauthClientId: 'cid',
          oauthClientSecret: 'csec',
          googleAdsRefreshToken: 'rtok',
        }),
      })

      expect(result.googleAdsConfigured).toBe(true)
      expect(result.sourcesUsed).toContain('google_ads')
      expect(result.sourcesUsed).toContain('autocomplete')
      expect(result.ideas[0].keyword).toBe('budidaya ikan nila bioflok')
      expect(result.ideas[0].avgMonthlySearches).toBe(8100)
      expect(result.ideas[0].competition).toBe('MEDIUM')
      expect(result.ideas[0].source).toBe('combined')
      expect(
        fetchMock.mock.calls.some(([u]) => String(u).includes('/v25/customers/1234567890:generateKeywordIdeas'))
      ).toBe(true)
    })
  })

  describe('MCP Server Registration (12 Tools)', () => {
    it('menampilkan get_gsc_performance, get_ga4_report, dan research_keywords pada tools/list', async () => {
      process.env.MUSE_AGENT_API_KEY = 'sk-test-muse-seo'
      vi.spyOn(kvModule, 'kvGet').mockResolvedValue(null)
      vi.spyOn(kvModule, 'kvSet').mockResolvedValue(true)

      const req = new NextRequest('https://aplesi.my.id/api/agent/mcp', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer sk-test-muse-seo',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
      })

      const res = await mcpHandler(req)
      const json = (await res.json()) as {
        result?: { tools?: Array<{ name: string }> }
      }
      const toolNames = (json.result?.tools || []).map((t) => t.name)
      expect(toolNames).toHaveLength(12)
      expect(toolNames).toContain('get_gsc_performance')
      expect(toolNames).toContain('get_ga4_report')
      expect(toolNames).toContain('research_keywords')
    })
  })
})
