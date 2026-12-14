// lib/google/keywords.ts
// Riset kata kunci Indonesia (hl=id, gl=id):
// - Tahap 1 (Gratis & Langsung Aktif): Google Autocomplete / Suggest Indonesia + cross-reference GSC
// - Tahap 2 (Opsional): Google Ads Keyword Planner API (KeywordPlanIdeaService)

import {
  getGoogleAdsAccessToken,
  getGoogleSeoConfig,
  GoogleSeoError,
  isGoogleAdsConfigured,
  isGoogleSeoAuthConfigured,
} from '@/lib/google/auth'
import { getGscPerformance } from '@/lib/google/gsc'
import { mapWithConcurrency } from '@/lib/utils'
import type {
  GoogleSeoConfig,
  KeywordCompetitionLevel,
  KeywordIdeaItem,
  KeywordResearchResult,
} from '@/types'

const AUTOCOMPLETE_TIMEOUT_MS = 8000
const GOOGLE_ADS_TIMEOUT_MS = 18000
const GOOGLE_ADS_API_VERSION = 'v25'
const INDONESIA_GEO_TARGET = 'geoTargetConstants/2360'
const INDONESIAN_LANGUAGE_CONSTANT = 'languageConstants/1025'

const AQUACULTURE_EXPANSION_PREFIXES = ['cara', 'tips', 'harga', 'penyakit', 'pakan'] as const

export interface KeywordResearchParams {
  seedKeywords: string[]
  includeAutocomplete?: boolean
  includeGsc?: boolean
  includeGoogleAds?: boolean
  expandPrefixes?: boolean
  limit?: number
  configOverride?: Partial<GoogleSeoConfig>
  bypassTokenCache?: boolean
}

async function fetchGoogleAutocomplete(query: string): Promise<string[]> {
  const url = `https://suggestqueries.google.com/complete/search?client=firefox&hl=id&gl=id&q=${encodeURIComponent(query)}`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), AUTOCOMPLETE_TIMEOUT_MS)

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (compatible; AplesiSeoBot/1.0)',
      },
      signal: controller.signal,
    })
    if (!res.ok) {
      await res.body?.cancel()
      return []
    }
    const parsed = (await res.json()) as unknown
    if (Array.isArray(parsed) && Array.isArray(parsed[1])) {
      return (parsed[1] as unknown[])
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((s) => s.trim())
    }
    return []
  } catch {
    return []
  } finally {
    clearTimeout(timer)
  }
}

interface GoogleAdsKeywordIdeaResponse {
  results?: Array<{
    text?: string
    keywordIdeaMetrics?: {
      avgMonthlySearches?: string | number
      competition?: string
      competitionIndex?: string | number
      lowTopOfPageBidMicros?: string | number
      highTopOfPageBidMicros?: string | number
    }
  }>
  error?: { message?: string }
}

function normalizeCompetition(raw?: string): KeywordCompetitionLevel {
  if (raw === 'LOW' || raw === 'MEDIUM' || raw === 'HIGH') return raw
  return 'UNSPECIFIED'
}

export async function fetchGoogleAdsKeywordIdeas(
  seedKeywords: string[],
  config: GoogleSeoConfig,
  limit = 40,
  bypassTokenCache = false
): Promise<KeywordIdeaItem[]> {
  const accessToken = await getGoogleAdsAccessToken(config, bypassTokenCache)
  const endpoint = `https://googleads.googleapis.com/${GOOGLE_ADS_API_VERSION}/customers/${encodeURIComponent(config.googleAdsCustomerId)}:generateKeywordIdeas`

  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  }
  if (config.googleAdsDeveloperToken) {
    headers['developer-token'] = config.googleAdsDeveloperToken
  }
  if (config.googleAdsLoginCustomerId) {
    headers['login-customer-id'] = config.googleAdsLoginCustomerId
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), GOOGLE_ADS_TIMEOUT_MS)

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        language: INDONESIAN_LANGUAGE_CONSTANT,
        geoTargetConstants: [INDONESIA_GEO_TARGET],
        keywordPlanNetwork: 'GOOGLE_SEARCH',
        keywordSeed: {
          keywords: seedKeywords.slice(0, 10),
        },
        pageSize: Math.min(Math.max(5, limit), 100),
      }),
      signal: controller.signal,
    })

    const rawText = await res.text()
    let parsed: GoogleAdsKeywordIdeaResponse = {}
    try {
      parsed = JSON.parse(rawText) as GoogleAdsKeywordIdeaResponse
    } catch {
      // Gunakan rawText bila gagal parse
    }

    if (!res.ok) {
      throw new GoogleSeoError(
        `Google Ads Keyword Planner API gagal (HTTP ${res.status}): ${parsed.error?.message || rawText.slice(0, 220)}`,
        res.status === 401 || res.status === 403 ? res.status : 502
      )
    }

    return (parsed.results || [])
      .filter((r) => typeof r.text === 'string' && r.text.trim().length > 0)
      .map((r) => {
        const m = r.keywordIdeaMetrics
        const toNum = (val: string | number | undefined): number | null => {
          if (val === undefined || val === null || val === '') return null
          const n = Number(val)
          return Number.isFinite(n) ? n : null
        }
        return {
          keyword: r.text!.trim(),
          source: 'google_ads' as const,
          avgMonthlySearches: toNum(m?.avgMonthlySearches),
          competition: normalizeCompetition(m?.competition),
          competitionIndex: toNum(m?.competitionIndex),
          lowTopOfPageBidMicros: toNum(m?.lowTopOfPageBidMicros),
          highTopOfPageBidMicros: toNum(m?.highTopOfPageBidMicros),
        }
      })
  } catch (err: unknown) {
    if (err instanceof GoogleSeoError) throw err
    if (err instanceof Error && err.name === 'AbortError') {
      throw new GoogleSeoError('Permintaan ke Google Ads Keyword Planner timeout (18 detik).', 504)
    }
    throw new GoogleSeoError(
      `Gagal menghubungi Google Ads Keyword Planner: ${err instanceof Error ? err.message : String(err)}`,
      502
    )
  } finally {
    clearTimeout(timer)
  }
}

export async function researchKeywords(
  params: KeywordResearchParams
): Promise<KeywordResearchResult> {
  const seedKeywords = params.seedKeywords
    .map((k) => k.trim())
    .filter((k) => k.length >= 2)
    .slice(0, 10)

  if (seedKeywords.length === 0) {
    throw new GoogleSeoError('Minimal 1 seed keyword (minimal 2 karakter) wajib diisi.', 400)
  }

  const limit = Math.min(Math.max(5, Math.floor(params.limit ?? 30)), 100)
  const config = await getGoogleSeoConfig(params.configOverride)
  const adsConfigured = isGoogleAdsConfigured(config)
  const gscConfigured = isGoogleSeoAuthConfigured(config) && Boolean(config.gscSiteUrl)

  const includeAutocomplete = params.includeAutocomplete !== false
  const includeGsc = params.includeGsc !== false && gscConfigured
  const includeGoogleAds = params.includeGoogleAds !== false && adsConfigured
  const expandPrefixes = params.expandPrefixes !== false

  const sourcesUsed: Array<'google_ads' | 'autocomplete' | 'gsc'> = []
  const warnings: string[] = []
  const merged = new Map<string, KeywordIdeaItem>()

  const upsertIdea = (item: KeywordIdeaItem) => {
    const key = item.keyword.toLowerCase()
    const existing = merged.get(key)
    if (!existing) {
      merged.set(key, item)
      return
    }
    merged.set(key, {
      ...existing,
      ...item,
      source: existing.source === item.source ? existing.source : 'combined',
      avgMonthlySearches: item.avgMonthlySearches ?? existing.avgMonthlySearches,
      competition:
        item.competition && item.competition !== 'UNSPECIFIED'
          ? item.competition
          : existing.competition,
      competitionIndex: item.competitionIndex ?? existing.competitionIndex,
      lowTopOfPageBidMicros: item.lowTopOfPageBidMicros ?? existing.lowTopOfPageBidMicros,
      highTopOfPageBidMicros: item.highTopOfPageBidMicros ?? existing.highTopOfPageBidMicros,
      gscImpressions: item.gscImpressions ?? existing.gscImpressions,
      gscClicks: item.gscClicks ?? existing.gscClicks,
      gscPosition: item.gscPosition ?? existing.gscPosition,
    })
  }

  // 1. Tahap 2 (jika sudah dikonfigurasi): Google Ads Keyword Planner
  if (includeGoogleAds) {
    try {
      const adsIdeas = await fetchGoogleAdsKeywordIdeas(
        seedKeywords,
        config,
        limit,
        Boolean(params.bypassTokenCache)
      )
      if (adsIdeas.length > 0) {
        sourcesUsed.push('google_ads')
        for (const idea of adsIdeas) upsertIdea(idea)
      }
    } catch (err: unknown) {
      warnings.push(
        `Google Ads Keyword Planner dilewati: ${err instanceof Error ? err.message : String(err)}`
      )
    }
  } else if (!adsConfigured) {
    warnings.push(
      'Google Ads Keyword Planner belum dikonfigurasi — menggunakan Google Autocomplete Indonesia (+ GSC bila aktif).'
    )
  }

  // 2. Tahap 1 (Gratis): Google Autocomplete Indonesia
  if (includeAutocomplete) {
    const queriesToFetch = new Set<string>()
    for (const seed of seedKeywords.slice(0, 3)) {
      queriesToFetch.add(seed)
      if (expandPrefixes) {
        for (const prefix of AQUACULTURE_EXPANSION_PREFIXES) {
          if (!seed.toLowerCase().startsWith(prefix)) {
            queriesToFetch.add(`${prefix} ${seed}`)
          }
        }
      }
    }

    const suggestBatches = await mapWithConcurrency(
      Array.from(queriesToFetch).slice(0, 8),
      5,
      (q) => fetchGoogleAutocomplete(q)
    )

    let autoCount = 0
    for (const batch of suggestBatches) {
      for (const suggestion of batch) {
        autoCount += 1
        upsertIdea({ keyword: suggestion, source: 'autocomplete' })
      }
    }
    if (autoCount > 0) {
      sourcesUsed.push('autocomplete')
    }
  }

  // 3. Tahap 1 (Gratis): Cross-reference dengan query asli GSC
  if (includeGsc) {
    try {
      const gscRes = await getGscPerformance({
        mode: 'top_queries',
        days: 28,
        rowLimit: 50,
        queryFilter: seedKeywords[0],
        configOverride: params.configOverride,
        bypassTokenCache: params.bypassTokenCache,
      })
      if (gscRes.rows.length > 0) {
        sourcesUsed.push('gsc')
        for (const row of gscRes.rows) {
          const kw = row.keys[0]
          if (!kw) continue
          upsertIdea({
            keyword: kw,
            source: 'gsc',
            gscImpressions: row.impressions,
            gscClicks: row.clicks,
            gscPosition: row.position,
          })
        }
      }
    } catch (err: unknown) {
      warnings.push(
        `Cross-reference GSC dilewati: ${err instanceof Error ? err.message : String(err)}`
      )
    }
  }

  const ideas = Array.from(merged.values())
    .sort((a, b) => {
      const volDiff = (b.avgMonthlySearches ?? -1) - (a.avgMonthlySearches ?? -1)
      if (volDiff !== 0) return volDiff
      const impDiff = (b.gscImpressions ?? -1) - (a.gscImpressions ?? -1)
      if (impDiff !== 0) return impDiff
      return a.keyword.localeCompare(b.keyword)
    })
    .slice(0, limit)

  return {
    seedKeywords,
    locale: 'id-ID',
    sourcesUsed,
    googleAdsConfigured: adsConfigured,
    gscConfigured,
    totalIdeas: ideas.length,
    ideas,
    ...(warnings.length > 0 ? { warnings } : {}),
  }
}
