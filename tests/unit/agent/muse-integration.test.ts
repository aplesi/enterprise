// tests/unit/agent/muse-integration.test.ts
// Pengujian unit integrasi agen Muse.ai (Tahap 1):
// Auth Bearer constant-time, scope, HMAC webhook + replay window, CORS + X-Robots-Tag,
// KV TTL, quality gate draft-only (>= 800 kata, kategori resmi, skor >= 80, dedup, kuota harian),
// proteksi generate_draft_image untuk published, middleware delegation, dan protokol MCP JSON-RPC 2.0.

import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { POST as mcpPost, OPTIONS as mcpOptions } from '@/app/api/agent/mcp/route'
import { GET as listArticlesGet } from '@/app/api/agent/v1/articles/route'
import { GET as categoriesGet, OPTIONS as categoriesOptions } from '@/app/api/agent/v1/categories/route'
import { POST as draftImagePost } from '@/app/api/agent/v1/drafts/[slug]/image/route'
import { PATCH as draftPatch, OPTIONS as draftPatchOptions } from '@/app/api/agent/v1/drafts/[slug]/route'
import { POST as draftsPost } from '@/app/api/agent/v1/drafts/route'
import { POST as mediaUploadPost } from '@/app/api/agent/v1/media/upload/route'
import { POST as webhookPost } from '@/app/api/webhooks/route'
import * as imageModule from '@/lib/ai/cloudflare-image'
import {
  ALLOWED_AGENT_SCOPES,
  buildAgentResponseHeaders,
  checkAgentRateLimit,
  computeMuseWebhookSignature,
  constantTimeEqual,
  verifyAgentBearer,
  verifyMuseWebhookSignature,
} from '@/lib/auth/agent'
import * as kvModule from '@/lib/cloudflare/kv'
import * as artikelDb from '@/lib/db/artikel'
import * as d1Module from '@/lib/db/d1'
import * as qualityCore from '@/lib/quality/engine/core'
import * as indexerModule from '@/lib/seo/indexer'
import * as cloudinaryModule from '@/lib/storage/cloudinary'
import { middleware } from '@/middleware'
import type { AgentScope, Artikel } from '@/types'

const TEST_API_KEY = 'apl_agent_0123456789abcdef0123456789abcdef0123456789abcdef'
const TEST_WEBHOOK_SECRET = 'apl_whsec_fedcba9876543210fedcba9876543210fedcba9876543210'

function buildHighQualityAquacultureMarkdown(): string {
  const detailParagraph =
    'Pengelolaan kualitas air kolam bioflok ikan lele Sangkuriang memerlukan pemantauan rutin terhadap kadar oksigen terlarut minimal 4 mg/L, pH air stabil pada rentang 6,5 hingga 8,0, suhu 26 sampai 30 derajat Celcius, serta kadar amonia di bawah 0,1 mg/L. Aplikasi probiotik Bacillus sp. dan sumber karbon molase dengan rasio C/N 15:1 membantu mengubah limbah nitrogen menjadi gumpalan flok bernutrisi tinggi yang menekan rasio konversi pakan (FCR) hingga 0,85 sampai 1,0 sesuai standar CBIB dan SNI KKP.'

  const repeatedDetails = Array.from({ length: 14 }, (_, idx) => `${idx + 1}. ${detailParagraph}`).join(
    '\n\n'
  )

  return `## Ringkasan Singkat
Panduan teknis manajemen kolam bioflok ikan lele Sangkuriang ini merangkum dosis probiotik, rasio C/N molase, kepadatan tebar 500 ekor/m3, dan target FCR 0,9 untuk efisiensi budidaya intensif.

## Definisi
Sistem bioflok adalah metode budidaya ikan intensif berbasis rekayasa mikroorganisme heterotrof yang mengonversi limbah nitrogen beracun menjadi biomassa flok pakan alami bernutrisi.

## Jawaban Singkat
Kunci keberhasilan bioflok lele adalah aerasi 24 jam penuh (DO > 4 mg/L), penambahan molase sesuai rasio C/N 15:1, probiotik Bacillus sp. 10 ml/m3, dan pengawasan pH serta amonia setiap hari.

## Penjelasan Lengkap
${repeatedDetails}

## Langkah-Langkah
### 1. Sterilisasi dan Persiapan Media Air
Isi kolam terpal diameter 3 meter setinggi 80 cm, lalu masukkan garam krosok 1 kg/m3, kapur dolomit 50 g/m3, molase 100 ml/m3, dan probiotik 10 ml/m3 dengan aerasi penuh selama 7 hari.

### 2. Penebaran Benih dan Pemberian Pakan
Tebar benih lele ukuran 7-8 cm bersertifikat CPIB dengan padat tebar 500 ekor/m3. Berikan pakan pelet protein 32% sebanyak 3% bobot biomassa per hari yang telah dibibis probiotik.

## Tabel Parameter Kualitas Air
| Parameter | Rentang Ideal SNI/KKP | Frekuensi Cek |
|---|---|---|
| Suhu Air | 26 - 30 °C | Pagi & Sore |
| pH Air | 6,5 - 8,0 | Harian |
| Oksigen Terlarut (DO) | > 4,0 mg/L | Harian |
| Volume Flok (Imhoff) | 15 - 30 ml/L | 3 Hari Sekali |

## Checklist Operasional
- [ ] Cek stabilitas blower aerasi 24 jam
- [ ] Ukur pH dan suhu pagi serta sore
- [ ] Uji volume flok memakai kerucut Imhoff
- [ ] Tambah molase saat warna air memudar atau berbau amonia
- [ ] Lakukan sampling bobot dan grading setiap 14 hari

## Studi Kasus
Kelompok pembudidaya lele di Sleman yang menerapkan rasio C/N 15:1 pada 6 kolam diameter 3 meter berhasil menurunkan FCR dari 1,25 menjadi 0,92 dengan tingkat kelangsungan hidup (SR) 91%.

## FAQ
### Berapa kepadatan tebar ideal kolam bioflok lele?
Kepadatan tebar ideal untuk pemula berada di kisaran 400 hingga 500 ekor per meter kubik dengan dukungan aerasi memadai.

### Kapan molase tambahan diberikan?
Molase tambahan diberikan ketika kadar amonia mulai naik, air berbau menyengat, atau volume flok turun di bawah 10 ml/L.

### Mengapa aerasi tidak boleh mati?
Aerasi menjaga bakteri heterotrof dan ikan lele tetap memperoleh oksigen terlarut serta mencegah pengendapan flok di dasar kolam.

### Bagaimana cara mengatasi air kolam berbusa berlebihan?
Kurangi pakan sementara 25%, siphoning dasar kolam 10% volume air, lalu tambahkan garam krosok 500 g/m3 dan kapur dolomit.

## Catatan Ahli APLESI
Dari pendampingan lapangan Tim Redaksi APLESI di berbagai unit budidaya rakyat, kedisiplinan mencatat FCR mingguan dan menjaga kelistrikan cadangan (genset/inverter) merupakan penentu utama keberhasilan panen bioflok.

## Referensi
- [Panduan Manajemen Kolam APLESI](/kategori/kolam)
- [Direktorat Jenderal Perikanan Budidaya KKP](https://kkp.go.id)

## Ringkasan Poin Penting
- Jaga aerasi aktif 24 jam dengan DO > 4 mg/L.
- Pertahankan pH 6,5-8,0 dan volume flok 15-30 ml/L.
- Gunakan benih seragam dan pakan berprotein 32%.
- Catat pakan harian untuk menjaga FCR di bawah 1,0.`
}

describe('Muse.ai Agent Integration — Tahap 1', () => {
  let kvStore: Map<string, string>
  const originalEnv = { ...process.env }

  beforeEach(() => {
    vi.restoreAllMocks()
    kvStore = new Map<string, string>()
    kvStore.set('settings:MUSE_AGENT_API_KEY', TEST_API_KEY)
    kvStore.set('settings:MUSE_WEBHOOK_SECRET', TEST_WEBHOOK_SECRET)
    kvStore.set('settings:AGENT_DAILY_DRAFT_LIMIT', '3')
    kvStore.set('settings:AGENT_ALLOW_AUTO_PUBLISH', 'false')

    process.env.MUSE_AGENT_API_KEY = TEST_API_KEY
    process.env.MUSE_WEBHOOK_SECRET = TEST_WEBHOOK_SECRET
    process.env.AGENT_DAILY_DRAFT_LIMIT = '3'
    process.env.AGENT_ALLOW_AUTO_PUBLISH = 'false'
    delete process.env.MUSE_AGENT_SCOPES

    vi.spyOn(kvModule, 'kvGet').mockImplementation(async (key: string) => kvStore.get(key) ?? null)
    vi.spyOn(kvModule, 'kvSet').mockImplementation(
      async (key: string, value: string, _ttl?: number) => {
        kvStore.set(key, value)
        return true
      }
    )
  })

  afterEach(() => {
    process.env = { ...originalEnv }
  })

  describe('1. Auth Constant-Time, Scope & Security Headers', () => {
    it('membandingkan secret secara constant-time dengan benar', async () => {
      expect(await constantTimeEqual(TEST_API_KEY, TEST_API_KEY)).toBe(true)
      expect(await constantTimeEqual(TEST_API_KEY, `${TEST_API_KEY}x`)).toBe(false)
      expect(await constantTimeEqual(TEST_API_KEY, 'apl_agent_wrong')).toBe(false)
      expect(await constantTimeEqual('', TEST_API_KEY)).toBe(false)
    })

    it('tidak pernah menyertakan scope articles:publish pada ALLOWED_AGENT_SCOPES', () => {
      expect(ALLOWED_AGENT_SCOPES).toEqual([
        'articles:read',
        'categories:read',
        'articles:draft',
        'images:generate',
      ])
      expect((ALLOWED_AGENT_SCOPES as readonly string[]).includes('articles:publish')).toBe(false)
    })

    it('memverifikasi Bearer token valid dan menolak token salah / hilang', async () => {
      const validReq = new Request('https://aplesi.my.id/api/agent/v1/categories', {
        headers: { Authorization: `Bearer ${TEST_API_KEY}` },
      })
      const okRes = await verifyAgentBearer(validReq, 'categories:read')
      expect(okRes.ok).toBe(true)
      if (okRes.ok) {
        expect(okRes.context.source).toBe('kv')
        expect(okRes.context.keyId).toMatch(/^key_[a-f0-9]{12}$/)
      }

      const badReq = new Request('https://aplesi.my.id/api/agent/v1/categories', {
        headers: { Authorization: 'Bearer token_salah' },
      })
      const badRes = await verifyAgentBearer(badReq, 'categories:read')
      expect(badRes.ok).toBe(false)
      if (!badRes.ok) expect(badRes.status).toBe(401)

      const missingReq = new Request('https://aplesi.my.id/api/agent/v1/categories')
      const missingRes = await verifyAgentBearer(missingReq, 'categories:read')
      expect(missingRes.ok).toBe(false)
      if (!missingRes.ok) expect(missingRes.status).toBe(401)
    })

    it('menolak request ketika scope dibatasi (403)', async () => {
      kvStore.set('settings:MUSE_AGENT_SCOPES', 'articles:read,categories:read')
      const req = new Request('https://aplesi.my.id/api/agent/v1/drafts', {
        method: 'POST',
        headers: { Authorization: `Bearer ${TEST_API_KEY}` },
      })

      const readCheck = await verifyAgentBearer(req, 'articles:read')
      expect(readCheck.ok).toBe(true)

      const draftCheck = await verifyAgentBearer(req, 'articles:draft')
      expect(draftCheck.ok).toBe(false)
      if (!draftCheck.ok) expect(draftCheck.status).toBe(403)

      const forgedPublishCheck = await verifyAgentBearer(
        req,
        'articles:publish' as unknown as AgentScope
      )
      expect(forgedPublishCheck.ok).toBe(false)
      if (!forgedPublishCheck.ok) expect(forgedPublishCheck.status).toBe(403)
    })

    it('menerapkan CORS allowlist ketat + X-Robots-Tag: noindex, nofollow', () => {
      const museHeaders = buildAgentResponseHeaders('https://platform.muse.ai')
      expect(museHeaders['Access-Control-Allow-Origin']).toBe('https://platform.muse.ai')
      expect(museHeaders['X-Robots-Tag']).toBe('noindex, nofollow')
      expect(museHeaders['Cache-Control']).toBe('no-store')

      const evilHeaders = buildAgentResponseHeaders('https://evil.example.com')
      expect(evilHeaders['Access-Control-Allow-Origin']).toBeUndefined()
      expect(evilHeaders['X-Robots-Tag']).toBe('noindex, nofollow')
    })

    it('menegakkan rate limit write 20/jam dan media 30/jam berbasis KV', async () => {
      for (let i = 0; i < 20; i += 1) {
        const res = await checkAgentRateLimit('key_test001', 'write')
        expect(res.allowed).toBe(true)
        expect(res.limit).toBe(20)
      }
      const twentyFirst = await checkAgentRateLimit('key_test001', 'write')
      expect(twentyFirst.allowed).toBe(false)
      expect(twentyFirst.remaining).toBe(0)

      for (let i = 0; i < 30; i += 1) {
        const res = await checkAgentRateLimit('key_test002', 'media')
        expect(res.allowed).toBe(true)
        expect(res.limit).toBe(30)
      }
      const thirtyFirst = await checkAgentRateLimit('key_test002', 'media')
      expect(thirtyFirst.allowed).toBe(false)
      expect(thirtyFirst.remaining).toBe(0)
    })
  })

  describe('2. Webhook HMAC-SHA256 & Anti-Replay', () => {
    it('menerima webhook valid dan mencatat ke KV tanpa auto-publish', async () => {
      const nowSec = Math.floor(Date.now() / 1000)
      const payload = JSON.stringify({
        event: 'agent.draft.completed',
        uuid: 'job_muse_123',
        status: 'completed',
      })
      const sig = await computeMuseWebhookSignature(payload, nowSec, TEST_WEBHOOK_SECRET)

      const req = new NextRequest('https://aplesi.my.id/api/webhooks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Muse-Signature': `sha256=${sig}`,
          'X-Muse-Timestamp': String(nowSec),
          Origin: 'https://muse.ai',
        },
        body: payload,
      })

      const res = await webhookPost(req)
      const json = (await res.json()) as {
        success: boolean
        data?: { eventId: string; autoPublished: boolean }
      }

      expect(res.status).toBe(200)
      expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow')
      expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://muse.ai')
      expect(json.success).toBe(true)
      expect(json.data?.eventId).toBe('job_muse_123')
      expect(json.data?.autoPublished).toBe(false)
      expect(kvStore.has(`webhook:muse:${nowSec}:job_muse_123`)).toBe(true)
    })

    it('menolak signature salah dan timestamp di luar jendela replay ±300 detik', async () => {
      const nowSec = Math.floor(Date.now() / 1000)
      const rawBody = JSON.stringify({ event: 'agent.ping' })

      const badSig = await verifyMuseWebhookSignature(
        rawBody,
        '0'.repeat(64),
        String(nowSec)
      )
      expect(badSig.ok).toBe(false)
      if (!badSig.ok) expect(badSig.status).toBe(401)

      const staleTimestamp = nowSec - 600
      const staleSig = await computeMuseWebhookSignature(
        rawBody,
        staleTimestamp,
        TEST_WEBHOOK_SECRET
      )
      const replayRes = await verifyMuseWebhookSignature(
        rawBody,
        staleSig,
        String(staleTimestamp),
        { nowSeconds: nowSec }
      )
      expect(replayRes.ok).toBe(false)
      if (!replayRes.ok) {
        expect(replayRes.status).toBe(401)
        expect(replayRes.error).toContain('300 detik')
      }
    })
  })

  describe('3. REST API v1 & Guardrail AdSense Draft-Only', () => {
    it('mengembalikan 7 kategori resmi dari KATEGORI_LIST', async () => {
      const req = new NextRequest('https://aplesi.my.id/api/agent/v1/categories', {
        headers: {
          Authorization: `Bearer ${TEST_API_KEY}`,
          Origin: 'https://agent.meta.ai',
        },
      })
      const res = await categoriesGet(req)
      const json = (await res.json()) as { success: boolean; data: unknown[]; meta: { total: number } }
      expect(res.status).toBe(200)
      expect(json.success).toBe(true)
      expect(json.meta.total).toBe(7)
      expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://agent.meta.ai')

      const preflight = await categoriesOptions(req)
      expect(preflight.status).toBe(204)
    })

    it('menolak draft < 800 kata (422)', async () => {
      const req = new NextRequest('https://aplesi.my.id/api/agent/v1/drafts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${TEST_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          judul: 'Panduan Singkat Bioflok Lele Sangkuriang',
          kategori: 'Manajemen Kolam',
          konten: 'Ini artikel pendek sekali. '.repeat(25),
        }),
      })

      const res = await draftsPost(req)
      const json = (await res.json()) as { success: boolean; error: string }
      expect(res.status).toBe(422)
      expect(json.success).toBe(false)
      expect(json.error).toContain('800 kata')
    })

    it('menolak kategori off-topic di luar KATEGORI_LIST (422)', async () => {
      const req = new NextRequest('https://aplesi.my.id/api/agent/v1/drafts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${TEST_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          judul: 'Langkah Mudah Menanam Cabe di Polybag Pekarangan',
          kategori: 'Pertanian Cabe',
          konten: buildHighQualityAquacultureMarkdown(),
        }),
      })

      const res = await draftsPost(req)
      const json = (await res.json()) as { success: boolean; error: string }
      expect(res.status).toBe(422)
      expect(json.success).toBe(false)
      expect(json.error).toContain('tidak valid')
    })

    it('menolak artikel dengan skor evaluateMarkdown < 80 (422)', async () => {
      vi.spyOn(qualityCore, 'evaluateMarkdown').mockReturnValue({
        status: 'FAIL',
        overall: 62,
        durationMs: 5,
        engineVersion: '1.0.0',
        promptVersion: 3,
        categories: {},
        rules: [],
        warnings: ['Struktur FAQ belum lengkap'],
        recommendations: ['Tambahkan tabel teknis dan FAQ'],
      })

      const req = new NextRequest('https://aplesi.my.id/api/agent/v1/drafts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${TEST_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          judul: 'Panduan Lengkap Bioflok Ikan Lele Sangkuriang Modern',
          kategori: 'Manajemen Kolam',
          konten: buildHighQualityAquacultureMarkdown(),
        }),
      })

      const res = await draftsPost(req)
      const json = (await res.json()) as { success: boolean; error: string }
      expect(res.status).toBe(422)
      expect(json.success).toBe(false)
      expect(json.error).toContain('62/100')
    })

    it('mengunci status="draft" walau payload mencoba mengirim status="published" & menegakkan kuota harian', async () => {
      vi.spyOn(d1Module, 'queryFirst').mockResolvedValue({ total: 1 })
      vi.spyOn(artikelDb, 'getAllExistingSlugsAndTitles').mockResolvedValue({
        slugs: ['artikel-lama'],
        titles: ['Cara Beternak Ikan Gurame di Kolam Beton'],
      })
      vi.spyOn(artikelDb, 'generateUniqueSlug').mockResolvedValue(
        'panduan-teknis-bioflok-lele-sangkuriang-cbib'
      )
      const insertSpy = vi.spyOn(artikelDb, 'insertArtikel').mockResolvedValue(99)

      const req = new NextRequest('https://aplesi.my.id/api/agent/v1/drafts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${TEST_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          judul: 'Panduan Teknis Bioflok Lele Sangkuriang CBIB',
          kategori: 'Manajemen Kolam',
          penulis: 'Bujang',
          status: 'published', // Percobaan bypass — HARUS diabaikan
          konten: buildHighQualityAquacultureMarkdown(),
        }),
      })

      const res = await draftsPost(req)
      const json = (await res.json()) as {
        success: boolean
        data?: { status: string; slug: string; dailyDraftCount: number }
      }

      expect(res.status).toBe(201)
      expect(json.success).toBe(true)
      expect(json.data?.status).toBe('draft')
      expect(json.data?.dailyDraftCount).toBe(2)
      expect(insertSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'draft',
          kategori: 'Manajemen Kolam',
          penulis: 'Bujang',
        })
      )

      // Uji batas kuota harian tercapai (3/3) -> 429
      vi.spyOn(d1Module, 'queryFirst').mockResolvedValue({ total: 3 })
      const quotaReq = new NextRequest('https://aplesi.my.id/api/agent/v1/drafts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${TEST_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          judul: 'Strategi Aerasi Kolam Bioflok Intensif Hemat Listrik',
          kategori: 'Manajemen Kolam',
          konten: buildHighQualityAquacultureMarkdown(),
        }),
      })
      const quotaRes = await draftsPost(quotaReq)
      expect(quotaRes.status).toBe(429)
    })

    it('menolak generate_draft_image untuk artikel published (403) dan mengizinkan untuk draft (Cloudinary)', async () => {
      const publishedArticle: Artikel = {
        slug: 'artikel-sudah-terbit',
        judul: 'Artikel Sudah Terbit',
        ringkasan: 'Ringkasan',
        konten: 'Konten',
        gambar: '/images/og-default.png',
        kategori: 'Pakan',
        tags: [],
        penulis: 'Andi',
        tanggal: '2026-12-08',
        status: 'published',
      }
      vi.spyOn(artikelDb, 'getArtikelBySlug').mockResolvedValueOnce(publishedArticle)

      const forbiddenReq = new NextRequest(
        'https://aplesi.my.id/api/agent/v1/drafts/artikel-sudah-terbit/image',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${TEST_API_KEY}` },
        }
      )
      const forbiddenRes = await draftImagePost(forbiddenReq, {
        params: Promise.resolve({ slug: 'artikel-sudah-terbit' }),
      })
      expect(forbiddenRes.status).toBe(403)

      const draftArticle: Artikel = {
        ...publishedArticle,
        slug: 'draft-pakan-lele',
        judul: 'Draft Pakan Lele Protein 32%',
        status: 'draft',
      }
      vi.spyOn(artikelDb, 'getArtikelBySlug').mockResolvedValueOnce(draftArticle)
      const genImgSpy = vi
        .spyOn(imageModule, 'generateGambarDenganFallback')
        .mockResolvedValue({
          url: 'https://res.cloudinary.com/aplesi/image/upload/f_auto,q_auto/aplesi/artikel/draft-pakan-lele.webp',
          source: 'ai',
        })
      const updateSpy = vi.spyOn(artikelDb, 'updateArtikel').mockResolvedValue(true)

      const okReq = new NextRequest(
        'https://aplesi.my.id/api/agent/v1/drafts/draft-pakan-lele/image',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${TEST_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ prompt: 'Kolam bioflok lele modern di Indonesia' }),
        }
      )
      const okRes = await draftImagePost(okReq, {
        params: Promise.resolve({ slug: 'draft-pakan-lele' }),
      })
      const okJson = (await okRes.json()) as {
        success: boolean
        data?: { gambarUrl: string; status: string }
      }

      expect(okRes.status).toBe(200)
      expect(okJson.success).toBe(true)
      expect(okJson.data?.status).toBe('draft')
      expect(okJson.data?.gambarUrl).toContain('res.cloudinary.com')
      expect(genImgSpy).toHaveBeenCalledTimes(1)
      expect(updateSpy).toHaveBeenCalledWith('draft-pakan-lele', {
        gambar: expect.stringContaining('res.cloudinary.com'),
      })
    })
  })

  describe('4. MCP Streamable HTTP (JSON-RPC 2.0)', () => {
    it('mendukung initialize, notifications/initialized, ping, tools/list (6 tools), dan tools/call', async () => {
      const makeMcpReq = (body: Record<string, unknown>) =>
        new NextRequest('https://aplesi.my.id/api/agent/mcp', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${TEST_API_KEY}`,
            'Content-Type': 'application/json',
            Origin: 'https://platform.muse.ai',
          },
          body: JSON.stringify(body),
        })

      // initialize
      const initRes = await mcpPost(makeMcpReq({ jsonrpc: '2.0', id: 1, method: 'initialize' }))
      const initJson = (await initRes.json()) as {
        result: { protocolVersion: string; serverInfo: { name: string } }
      }
      expect(initRes.status).toBe(200)
      expect(initJson.result.serverInfo.name).toBe('aplesi-muse-mcp')
      expect(initRes.headers.get('X-Robots-Tag')).toBe('noindex, nofollow')

      // notifications/initialized
      const notifRes = await mcpPost(
        makeMcpReq({ jsonrpc: '2.0', method: 'notifications/initialized' })
      )
      expect(notifRes.status).toBe(202)

      // ping
      const pingRes = await mcpPost(makeMcpReq({ jsonrpc: '2.0', id: 2, method: 'ping' }))
      const pingJson = (await pingRes.json()) as { result: Record<string, unknown> }
      expect(pingJson.result).toEqual({})

      // tools/list
      const listRes = await mcpPost(makeMcpReq({ jsonrpc: '2.0', id: 3, method: 'tools/list' }))
      const listJson = (await listRes.json()) as {
        result: {
          tools: Array<{
            name: string
            annotations: { readOnlyHint: boolean; destructiveHint: boolean }
          }>
        }
      }
      expect(listJson.result.tools).toHaveLength(12)
      const names = listJson.result.tools.map((t) => t.name)
      expect(names).toEqual([
        'search_articles',
        'get_article',
        'list_categories',
        'evaluate_article_quality',
        'create_article_draft',
        'generate_draft_image',
        'upload_draft_image',
        'upload_article_media',
        'update_article_draft',
        'get_gsc_performance',
        'get_ga4_report',
        'research_keywords',
      ])
      const draftTool = listJson.result.tools.find((t) => t.name === 'create_article_draft')
      expect(draftTool?.annotations.readOnlyHint).toBe(false)
      expect(draftTool?.annotations.destructiveHint).toBe(false)
      const uploadTool = listJson.result.tools.find((t) => t.name === 'upload_draft_image')
      expect(uploadTool?.annotations.readOnlyHint).toBe(false)
      expect(uploadTool?.annotations.destructiveHint).toBe(false)
      const mediaTool = listJson.result.tools.find((t) => t.name === 'upload_article_media')
      expect(mediaTool?.annotations.readOnlyHint).toBe(false)
      expect(mediaTool?.annotations.destructiveHint).toBe(false)
      const updateTool = listJson.result.tools.find((t) => t.name === 'update_article_draft')
      expect(updateTool?.annotations.readOnlyHint).toBe(false)
      expect(updateTool?.annotations.destructiveHint).toBe(false)

      // tools/call: list_categories
      const callCatRes = await mcpPost(
        makeMcpReq({
          jsonrpc: '2.0',
          id: 4,
          method: 'tools/call',
          params: { name: 'list_categories', arguments: {} },
        })
      )
      const callCatJson = (await callCatRes.json()) as {
        result: { isError: boolean; structuredContent: { categories: unknown[] } }
      }
      expect(callCatJson.result.isError).toBe(false)
      expect(callCatJson.result.structuredContent.categories).toHaveLength(7)

      // tools/call: create_article_draft tipis -> isError: true
      const thinRes = await mcpPost(
        makeMcpReq({
          jsonrpc: '2.0',
          id: 5,
          method: 'tools/call',
          params: {
            name: 'create_article_draft',
            arguments: {
              judul: 'Artikel Tipis Pengujian MCP Muse',
              kategori: 'Pakan',
              konten: 'Konten terlalu pendek untuk lolos quality gate. '.repeat(12),
            },
          },
        })
      )
      const thinJson = (await thinRes.json()) as {
        result: { isError: boolean; structuredContent: { status: number } }
      }
      expect(thinJson.result.isError).toBe(true)
      expect(thinJson.result.structuredContent.status).toBe(422)

      // OPTIONS preflight
      const optRes = await mcpOptions(makeMcpReq({}))
      expect(optRes.status).toBe(204)
    })
  })

  describe('5. Middleware Auth Delegation & Proteksi Route Admin', () => {
    it('mendelegasikan /api/agent/* dan /api/webhooks sambil tetap memblokir /api/admin/* dan /api/news/process-images tanpa cookie', async () => {
      const agentReq = new NextRequest('https://aplesi.my.id/api/agent/mcp', { method: 'POST' })
      const agentRes = await middleware(agentReq)
      expect(agentRes.status).not.toBe(401)

      const webhookReq = new NextRequest('https://aplesi.my.id/api/webhooks', { method: 'POST' })
      const webhookRes = await middleware(webhookReq)
      expect(webhookRes.status).not.toBe(401)

      const adminReq = new NextRequest('https://aplesi.my.id/api/admin/artikel/test', {
        method: 'GET',
      })
      const adminRes = await middleware(adminReq)
      expect(adminRes.status).toBe(401)

      const newsImgReq = new NextRequest('https://aplesi.my.id/api/news/process-images', {
        method: 'POST',
      })
      const newsImgRes = await middleware(newsImgReq)
      expect(newsImgRes.status).toBe(401)
    })

    it('menjalankan REST GET /api/agent/v1/articles hanya untuk status published', async () => {
      vi.spyOn(d1Module, 'queryFirst').mockResolvedValue({ total: 1 })
      const querySpy = vi.spyOn(d1Module, 'query').mockResolvedValue({
        success: true,
        results: [
          {
            slug: 'panduan-bioflok-lele',
            judul: 'Panduan Bioflok Lele',
            ringkasan: 'Ringkasan bioflok',
            gambar: 'https://res.cloudinary.com/aplesi/image/upload/bioflok.webp',
            kategori: 'Manajemen Kolam',
            tags: '["bioflok","lele"]',
            penulis: 'Bujang',
            tanggal: '2026-12-01',
            waktu_baca: 6,
          },
        ],
      })

      const req = new NextRequest(
        'https://aplesi.my.id/api/agent/v1/articles?q=bioflok&kategori=kolam&limit=10',
        {
          headers: { Authorization: `Bearer ${TEST_API_KEY}` },
        }
      )
      const res = await listArticlesGet(req)
      const json = (await res.json()) as {
        success: boolean
        data: Array<{ slug: string; url: string }>
      }

      expect(res.status).toBe(200)
      expect(json.success).toBe(true)
      expect(json.data[0]?.url).toBe('https://aplesi.my.id/artikel/panduan-bioflok-lele')
      expect(querySpy).toHaveBeenCalledWith(
        expect.stringContaining(`status = 'published'`),
        expect.arrayContaining(['Manajemen Kolam', '%bioflok%'])
      )
    })
  })

  describe('6. Upload Gambar Buatan Agen (upload_draft_image → Cloudinary)', () => {
    const samplePngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
    const sampleDataUrl = `data:image/png;base64,${samplePngBase64}`

    const draftArticle: Artikel = {
      slug: 'draft-jon-bioflok',
      judul: 'Draft Bioflok Lele Buatan Jon',
      ringkasan: 'Ringkasan',
      konten: 'Konten',
      gambar: '/images/og-default.png',
      kategori: 'Manajemen Kolam',
      tags: [],
      penulis: 'Bujang',
      tanggal: '2026-12-09',
      status: 'draft',
    }

    beforeEach(() => {
      vi.spyOn(cloudinaryModule, 'getCloudinaryConfig').mockResolvedValue({
        cloudName: 'aplesi-cloud',
        apiKey: 'cld-key',
        apiSecret: 'cld-secret',
        folder: 'aplesi/artikel',
      })
    })

    it('mengunggah gambar buatan agen via JSON dataUrl ke Cloudinary dan update D1', async () => {
      vi.spyOn(artikelDb, 'getArtikelBySlug').mockResolvedValueOnce(draftArticle)
      const uploadSpy = vi
        .spyOn(cloudinaryModule, 'uploadImageToCloudinary')
        .mockResolvedValueOnce({
          url: 'https://res.cloudinary.com/aplesi-cloud/image/upload/f_auto,q_auto/aplesi/artikel/draft-jon-bioflok-123.png',
          secureUrl:
            'https://res.cloudinary.com/aplesi-cloud/image/upload/aplesi/artikel/draft-jon-bioflok-123.png',
          publicId: 'aplesi/artikel/draft-jon-bioflok-123',
          width: 1200,
          height: 675,
        })
      const updateSpy = vi.spyOn(artikelDb, 'updateArtikel').mockResolvedValueOnce(true)

      const req = new NextRequest(
        'https://aplesi.my.id/api/agent/v1/drafts/draft-jon-bioflok/image',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${TEST_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ dataUrl: sampleDataUrl }),
        }
      )

      const res = await draftImagePost(req, {
        params: Promise.resolve({ slug: 'draft-jon-bioflok' }),
      })
      const json = (await res.json()) as {
        success: boolean
        data?: {
          slug: string
          gambarUrl: string
          publicId: string
          width: number
          height: number
          source: string
        }
      }

      expect(res.status).toBe(200)
      expect(json.success).toBe(true)
      expect(json.data?.source).toBe('agent-upload')
      expect(json.data?.publicId).toBe('aplesi/artikel/draft-jon-bioflok-123')
      expect(json.data?.width).toBe(1200)
      expect(json.data?.height).toBe(675)
      expect(uploadSpy).toHaveBeenCalledWith(
        expect.any(Uint8Array),
        expect.objectContaining({
          folder: 'aplesi/artikel',
          publicId: expect.stringMatching(/^draft-jon-bioflok-\d+$/),
          mimeType: 'image/png',
        })
      )
      expect(updateSpy).toHaveBeenCalledWith('draft-jon-bioflok', {
        gambar: expect.stringContaining('res.cloudinary.com'),
      })
    })

    it('mengunggah gambar buatan agen via multipart/form-data ke Cloudinary', async () => {
      vi.spyOn(artikelDb, 'getArtikelBySlug').mockResolvedValueOnce(draftArticle)
      vi.spyOn(cloudinaryModule, 'uploadImageToCloudinary').mockResolvedValueOnce({
        url: 'https://res.cloudinary.com/aplesi-cloud/image/upload/f_auto,q_auto/aplesi/artikel/draft-jon-bioflok-mp.webp',
        secureUrl:
          'https://res.cloudinary.com/aplesi-cloud/image/upload/aplesi/artikel/draft-jon-bioflok-mp.webp',
        publicId: 'aplesi/artikel/draft-jon-bioflok-mp',
        width: 1280,
        height: 720,
      })
      vi.spyOn(artikelDb, 'updateArtikel').mockResolvedValueOnce(true)

      const formData = new FormData()
      const fileBytes = Buffer.from(samplePngBase64, 'base64')
      const file = new File([fileBytes], 'kolam-lele.webp', { type: 'image/webp' })
      formData.append('file', file)

      const req = new NextRequest(
        'https://aplesi.my.id/api/agent/v1/drafts/draft-jon-bioflok/image',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${TEST_API_KEY}` },
          body: formData,
        }
      )

      const res = await draftImagePost(req, {
        params: Promise.resolve({ slug: 'draft-jon-bioflok' }),
      })
      const json = (await res.json()) as {
        success: boolean
        data?: { source: string; gambarUrl: string }
      }

      expect(res.status).toBe(200)
      expect(json.success).toBe(true)
      expect(json.data?.source).toBe('agent-upload')
      expect(json.data?.gambarUrl).toContain('res.cloudinary.com')
    })

    it('menolak upload gambar untuk artikel published (403)', async () => {
      vi.spyOn(artikelDb, 'getArtikelBySlug').mockResolvedValueOnce({
        ...draftArticle,
        slug: 'artikel-terbit',
        status: 'published',
      })

      const req = new NextRequest(
        'https://aplesi.my.id/api/agent/v1/drafts/artikel-terbit/image',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${TEST_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ dataUrl: sampleDataUrl }),
        }
      )

      const res = await draftImagePost(req, {
        params: Promise.resolve({ slug: 'artikel-terbit' }),
      })
      expect(res.status).toBe(403)
    })

    it('menolak MIME tidak valid (422) dan ukuran gambar > 5 MB (413)', async () => {
      vi.spyOn(artikelDb, 'getArtikelBySlug').mockResolvedValue(draftArticle)

      // 1. MIME SVG ditolak (422)
      const svgReq = new NextRequest(
        'https://aplesi.my.id/api/agent/v1/drafts/draft-jon-bioflok/image',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${TEST_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            dataUrl: `data:image/svg+xml;base64,${Buffer.from('<svg></svg>').toString('base64')}`,
          }),
        }
      )
      const svgRes = await draftImagePost(svgReq, {
        params: Promise.resolve({ slug: 'draft-jon-bioflok' }),
      })
      expect(svgRes.status).toBe(422)

      // 2. Ukuran > 5 MB via multipart ditolak (413)
      const oversizedBytes = new Uint8Array(5 * 1024 * 1024 + 128)
      const bigForm = new FormData()
      bigForm.append('file', new File([oversizedBytes], 'huge.jpg', { type: 'image/jpeg' }))
      const bigReq = new NextRequest(
        'https://aplesi.my.id/api/agent/v1/drafts/draft-jon-bioflok/image',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${TEST_API_KEY}` },
          body: bigForm,
        }
      )
      const bigRes = await draftImagePost(bigReq, {
        params: Promise.resolve({ slug: 'draft-jon-bioflok' }),
      })
      expect(bigRes.status).toBe(413)
    })

    it('menolak upaya SSRF pada imageUrl (HTTP, localhost, IP privat, metadata, IPv6 ::1)', async () => {
      vi.spyOn(artikelDb, 'getArtikelBySlug').mockResolvedValue(draftArticle)

      const blockedUrls = [
        'http://example.com/fish.png',
        'https://localhost/secret.png',
        'https://127.0.0.1/admin.png',
        'https://10.0.0.5/internal.png',
        'https://172.16.0.1/internal.png',
        'https://192.168.1.1/router.png',
        'https://169.254.169.254/latest/meta-data/',
        'https://[::1]/loopback.png',
      ]

      for (const badUrl of blockedUrls) {
        // Reset rate-limit key tiap iterasi agar semua URL teruji tanpa terkena 429
        for (const k of Array.from(kvStore.keys())) {
          if (k.startsWith('rl:agent:')) kvStore.delete(k)
        }
        const req = new NextRequest(
          'https://aplesi.my.id/api/agent/v1/drafts/draft-jon-bioflok/image',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${TEST_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ imageUrl: badUrl }),
          }
        )
        const res = await draftImagePost(req, {
          params: Promise.resolve({ slug: 'draft-jon-bioflok' }),
        })
        expect(res.status, `URL seharusnya ditolak: ${badUrl}`).toBe(400)
      }
    })

    it('menjalankan tool MCP upload_draft_image untuk artikel draft', async () => {
      vi.spyOn(artikelDb, 'getArtikelBySlug').mockResolvedValueOnce(draftArticle)
      vi.spyOn(cloudinaryModule, 'uploadImageToCloudinary').mockResolvedValueOnce({
        url: 'https://res.cloudinary.com/aplesi-cloud/image/upload/f_auto,q_auto/aplesi/artikel/draft-jon-mcp.png',
        secureUrl:
          'https://res.cloudinary.com/aplesi-cloud/image/upload/aplesi/artikel/draft-jon-mcp.png',
        publicId: 'aplesi/artikel/draft-jon-mcp',
        width: 1024,
        height: 576,
      })
      vi.spyOn(artikelDb, 'updateArtikel').mockResolvedValueOnce(true)

      const mcpReq = new NextRequest('https://aplesi.my.id/api/agent/mcp', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${TEST_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 99,
          method: 'tools/call',
          params: {
            name: 'upload_draft_image',
            arguments: {
              slug: 'draft-jon-bioflok',
              dataUrl: sampleDataUrl,
            },
          },
        }),
      })

      const res = await mcpPost(mcpReq)
      const json = (await res.json()) as {
        result: {
          isError: boolean
          structuredContent: { source: string; publicId: string; gambarUrl: string }
        }
      }

      expect(res.status).toBe(200)
      expect(json.result.isError).toBe(false)
      expect(json.result.structuredContent.source).toBe('agent-upload')
      expect(json.result.structuredContent.publicId).toBe('aplesi/artikel/draft-jon-mcp')
    })
  })

  describe('7. Media Inline Multi-Gambar (upload_article_media) & Revisi Draft (update_article_draft)', () => {
    const samplePngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
    const sampleDataUrl = `data:image/png;base64,${samplePngBase64}`

    const existingDraft: Artikel = {
      slug: 'tutorial-bioflok-multi-gambar',
      judul: 'Tutorial Kolam Bioflok Lele Sangkuriang Multi Langkah',
      ringkasan: 'Panduan langkah demi langkah membuat kolam bioflok lele.',
      konten: buildHighQualityAquacultureMarkdown(),
      gambar: 'https://res.cloudinary.com/aplesi-cloud/image/upload/cover-awal.webp',
      kategori: 'Manajemen Kolam',
      tags: ['bioflok', 'lele'],
      penulis: 'Bujang',
      tanggal: '2026-12-09',
      status: 'draft',
    }

    beforeEach(() => {
      vi.spyOn(cloudinaryModule, 'getCloudinaryConfig').mockResolvedValue({
        cloudName: 'aplesi-cloud',
        apiKey: 'cld-key',
        apiSecret: 'cld-secret',
        folder: 'aplesi/artikel',
      })
    })

    it('mengunggah gambar inline via POST /api/agent/v1/media/upload (JSON & multipart) tanpa menimpa cover D1', async () => {
      const uploadSpy = vi
        .spyOn(cloudinaryModule, 'uploadImageToCloudinary')
        .mockResolvedValue({
          url: 'https://res.cloudinary.com/aplesi-cloud/image/upload/f_auto,q_auto/aplesi/artikel/inline-langkah-2-aerasi-123.png',
          secureUrl:
            'https://res.cloudinary.com/aplesi-cloud/image/upload/aplesi/artikel/inline-langkah-2-aerasi-123.png',
          publicId: 'aplesi/artikel/inline-langkah-2-aerasi-123',
          width: 1200,
          height: 675,
        })
      const updateSpy = vi.spyOn(artikelDb, 'updateArtikel')

      // JSON dataUrl
      const jsonReq = new NextRequest('https://aplesi.my.id/api/agent/v1/media/upload', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${TEST_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          dataUrl: sampleDataUrl,
          label: 'Langkah 2 Pemasangan Aerasi',
        }),
      })
      const jsonRes = await mediaUploadPost(jsonReq)
      const jsonBody = (await jsonRes.json()) as {
        success: boolean
        data?: { url: string; publicId: string; markdownSnippet: string }
      }

      expect(jsonRes.status).toBe(201)
      expect(jsonRes.headers.get('X-RateLimit-Limit')).toBe('30')
      expect(jsonBody.success).toBe(true)
      expect(jsonBody.data?.url).toContain('res.cloudinary.com')
      expect(jsonBody.data?.markdownSnippet).toBe(
        `![Langkah 2 Pemasangan Aerasi](${jsonBody.data?.url})`
      )
      expect(uploadSpy).toHaveBeenCalledWith(
        expect.any(Uint8Array),
        expect.objectContaining({
          folder: 'aplesi/artikel',
          publicId: expect.stringMatching(/^inline-langkah-2-pemasangan-aerasi-\d+$/),
          mimeType: 'image/png',
        })
      )
      // Tidak boleh menimpa cover draft mana pun di D1
      expect(updateSpy).not.toHaveBeenCalled()

      // Multipart file upload
      const mpForm = new FormData()
      mpForm.append(
        'file',
        new File([Buffer.from(samplePngBase64, 'base64')], 'step3.webp', { type: 'image/webp' })
      )
      mpForm.append('label', 'Langkah 3 Cek Imhoff')
      const mpReq = new NextRequest('https://aplesi.my.id/api/agent/v1/media/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${TEST_API_KEY}` },
        body: mpForm,
      })
      const mpRes = await mediaUploadPost(mpReq)
      expect(mpRes.status).toBe(201)
      expect(updateSpy).not.toHaveBeenCalled()
    })

    it('merevisi draft via PATCH /api/agent/v1/drafts/[slug], pre-render kontenHtml, dan hard-lock status="draft"', async () => {
      vi.spyOn(artikelDb, 'getArtikelBySlug').mockResolvedValueOnce(existingDraft)
      const updateSpy = vi.spyOn(artikelDb, 'updateArtikel').mockResolvedValueOnce(true)

      const updatedMarkdown = `${buildHighQualityAquacultureMarkdown()}\n\n![Langkah 2 Pemasangan Aerasi](https://res.cloudinary.com/aplesi-cloud/image/upload/f_auto,q_auto/aplesi/artikel/inline-step2.png)`

      const req = new NextRequest(
        'https://aplesi.my.id/api/agent/v1/drafts/tutorial-bioflok-multi-gambar',
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${TEST_API_KEY}`,
            'Content-Type': 'application/json',
            Origin: 'https://muse.ai',
          },
          body: JSON.stringify({
            judul: 'Tutorial Lengkap Kolam Bioflok Lele Sangkuriang (Revisi)',
            konten: updatedMarkdown,
            status: 'published', // Percobaan bypass — HARUS tetap terkunci sebagai 'draft'
          }),
        }
      )

      const res = await draftPatch(req, {
        params: Promise.resolve({ slug: 'tutorial-bioflok-multi-gambar' }),
      })
      const json = (await res.json()) as {
        success: boolean
        data?: { status: string; updatedFields: string[]; qualityScore?: number }
      }

      expect(res.status).toBe(200)
      expect(json.success).toBe(true)
      expect(json.data?.status).toBe('draft')
      expect(json.data?.updatedFields).toContain('kontenHtml')
      expect(json.data?.updatedFields).toContain('waktuBaca')
      expect(updateSpy).toHaveBeenCalledWith(
        'tutorial-bioflok-multi-gambar',
        expect.objectContaining({
          status: 'draft',
          kontenHtml: expect.stringContaining('<img'),
          waktuBaca: expect.any(Number),
        })
      )

      const optRes = await draftPatchOptions(req)
      expect(optRes.status).toBe(204)
      expect(optRes.headers.get('Access-Control-Allow-Methods')).toContain('PATCH')
    })

    it('menolak PATCH draft untuk artikel published (403) dan menolak konten revisi < 800 kata (422)', async () => {
      // 1. Published -> 403
      vi.spyOn(artikelDb, 'getArtikelBySlug').mockResolvedValueOnce({
        ...existingDraft,
        status: 'published',
      })
      const pubReq = new NextRequest(
        'https://aplesi.my.id/api/agent/v1/drafts/tutorial-bioflok-multi-gambar',
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${TEST_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ judul: 'Judul Baru Untuk Artikel Terbit' }),
        }
      )
      const pubRes = await draftPatch(pubReq, {
        params: Promise.resolve({ slug: 'tutorial-bioflok-multi-gambar' }),
      })
      expect(pubRes.status).toBe(403)

      // 2. Konten < 800 kata -> 422
      vi.spyOn(artikelDb, 'getArtikelBySlug').mockResolvedValueOnce(existingDraft)
      const shortReq = new NextRequest(
        'https://aplesi.my.id/api/agent/v1/drafts/tutorial-bioflok-multi-gambar',
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${TEST_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            konten: 'Konten revisi terlalu singkat untuk tutorial budidaya. '.repeat(15),
          }),
        }
      )
      const shortRes = await draftPatch(shortReq, {
        params: Promise.resolve({ slug: 'tutorial-bioflok-multi-gambar' }),
      })
      expect(shortRes.status).toBe(422)
    })

    it('mendukung tool MCP upload_article_media dan update_article_draft', async () => {
      vi.spyOn(cloudinaryModule, 'uploadImageToCloudinary').mockResolvedValueOnce({
        url: 'https://res.cloudinary.com/aplesi-cloud/image/upload/f_auto,q_auto/aplesi/artikel/inline-mcp-step1.png',
        secureUrl:
          'https://res.cloudinary.com/aplesi-cloud/image/upload/aplesi/artikel/inline-mcp-step1.png',
        publicId: 'aplesi/artikel/inline-mcp-step1',
        width: 1200,
        height: 675,
      })

      const mediaReq = new NextRequest('https://aplesi.my.id/api/agent/mcp', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${TEST_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 101,
          method: 'tools/call',
          params: {
            name: 'upload_article_media',
            arguments: {
              dataUrl: sampleDataUrl,
              label: 'Persiapan Kolam Terpal',
            },
          },
        }),
      })
      const mediaRes = await mcpPost(mediaReq)
      const mediaJson = (await mediaRes.json()) as {
        result: { isError: boolean; structuredContent: { markdownSnippet: string } }
      }
      expect(mediaRes.status).toBe(200)
      expect(mediaJson.result.isError).toBe(false)
      expect(mediaJson.result.structuredContent.markdownSnippet).toContain(
        '![Persiapan Kolam Terpal](https://res.cloudinary.com/'
      )

      vi.spyOn(artikelDb, 'getArtikelBySlug').mockResolvedValueOnce(existingDraft)
      vi.spyOn(artikelDb, 'updateArtikel').mockResolvedValueOnce(true)

      const updateReq = new NextRequest('https://aplesi.my.id/api/agent/mcp', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${TEST_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 102,
          method: 'tools/call',
          params: {
            name: 'update_article_draft',
            arguments: {
              slug: 'tutorial-bioflok-multi-gambar',
              judul: 'Tutorial Bioflok Lele Sangkuriang 7 Langkah Bergambar',
            },
          },
        }),
      })
      const updateRes = await mcpPost(updateReq)
      const updateJson = (await updateRes.json()) as {
        result: { isError: boolean; structuredContent: { status: string; slug: string } }
      }
      expect(updateRes.status).toBe(200)
      expect(updateJson.result.isError).toBe(false)
      expect(updateJson.result.structuredContent.status).toBe('draft')
      expect(updateJson.result.structuredContent.slug).toBe('tutorial-bioflok-multi-gambar')
    })
  })

  describe('8. Saklar AGENT_ALLOW_AUTO_PUBLISH (Default OFF)', () => {
    it('AGENT_ALLOW_AUTO_PUBLISH=false + publish:true tetap menyimpan status="draft" dan tidak memanggil notifySearchEngines', async () => {
      kvStore.set('settings:AGENT_ALLOW_AUTO_PUBLISH', 'false')
      vi.spyOn(d1Module, 'queryFirst').mockResolvedValue({ total: 0 })
      vi.spyOn(artikelDb, 'getAllExistingSlugsAndTitles').mockResolvedValue({
        slugs: [],
        titles: [],
      })
      vi.spyOn(artikelDb, 'generateUniqueSlug').mockResolvedValue('panduan-auto-publish-off')
      const insertSpy = vi.spyOn(artikelDb, 'insertArtikel').mockResolvedValue(101)
      const pingSpy = vi.spyOn(indexerModule, 'notifySearchEngines').mockResolvedValue(undefined)

      const req = new NextRequest('https://aplesi.my.id/api/agent/v1/drafts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${TEST_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          judul: 'Panduan Lengkap Bioflok Lele Saat Auto Publish Mati',
          kategori: 'Manajemen Kolam',
          publish: true,
          konten: buildHighQualityAquacultureMarkdown(),
        }),
      })

      const res = await draftsPost(req)
      const json = (await res.json()) as {
        success: boolean
        data?: { status: string; autoPublishAllowed: boolean; publicUrl?: string }
      }

      expect(res.status).toBe(201)
      expect(json.success).toBe(true)
      expect(json.data?.status).toBe('draft')
      expect(json.data?.autoPublishAllowed).toBe(false)
      expect(json.data?.publicUrl).toBeUndefined()
      expect(insertSpy).toHaveBeenCalledWith(expect.objectContaining({ status: 'draft' }))
      expect(pingSpy).not.toHaveBeenCalled()
    })

    it('AGENT_ALLOW_AUTO_PUBLISH=true + publish:true (lolos quality gate) menayangkan status="published" pada create & update', async () => {
      kvStore.set('settings:AGENT_ALLOW_AUTO_PUBLISH', 'true')
      vi.spyOn(d1Module, 'queryFirst').mockResolvedValue({ total: 0 })
      vi.spyOn(artikelDb, 'getAllExistingSlugsAndTitles').mockResolvedValue({
        slugs: [],
        titles: [],
      })
      vi.spyOn(artikelDb, 'generateUniqueSlug').mockResolvedValue('panduan-auto-publish-on')
      const insertSpy = vi.spyOn(artikelDb, 'insertArtikel').mockResolvedValue(102)
      const pingSpy = vi.spyOn(indexerModule, 'notifySearchEngines').mockResolvedValue(undefined)

      // 1. Direct publish lewat POST /api/agent/v1/drafts
      const createReq = new NextRequest('https://aplesi.my.id/api/agent/v1/drafts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${TEST_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          judul: 'Panduan Lengkap Bioflok Lele Saat Auto Publish Aktif',
          kategori: 'Manajemen Kolam',
          publish: true,
          konten: buildHighQualityAquacultureMarkdown(),
        }),
      })

      const createRes = await draftsPost(createReq)
      const createJson = (await createRes.json()) as {
        success: boolean
        data?: { status: string; autoPublishAllowed: boolean; publicUrl?: string }
      }

      expect(createRes.status).toBe(201)
      expect(createJson.success).toBe(true)
      expect(createJson.data?.status).toBe('published')
      expect(createJson.data?.autoPublishAllowed).toBe(true)
      expect(createJson.data?.publicUrl).toBe('https://aplesi.my.id/artikel/panduan-auto-publish-on')
      expect(insertSpy).toHaveBeenCalledWith(expect.objectContaining({ status: 'published' }))
      expect(pingSpy).toHaveBeenCalledWith('https://aplesi.my.id/artikel/panduan-auto-publish-on')

      // 2. Publish setelah upload cover lewat PATCH /api/agent/v1/drafts/[slug]
      pingSpy.mockClear()
      vi.spyOn(artikelDb, 'getArtikelBySlug').mockResolvedValueOnce({
        slug: 'draft-siap-tayang',
        judul: 'Draft Siap Tayang Dengan Cover Cloudinary',
        ringkasan: 'Ringkasan',
        konten: buildHighQualityAquacultureMarkdown(),
        gambar: 'https://res.cloudinary.com/aplesi/image/upload/cover.webp',
        kategori: 'Manajemen Kolam',
        tags: ['bioflok'],
        penulis: 'Bujang',
        tanggal: '2026-12-09',
        status: 'draft',
      })
      const updateSpy = vi.spyOn(artikelDb, 'updateArtikel').mockResolvedValueOnce(true)

      const patchReq = new NextRequest('https://aplesi.my.id/api/agent/v1/drafts/draft-siap-tayang', {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${TEST_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ publish: true }),
      })
      const patchRes = await draftPatch(patchReq, {
        params: Promise.resolve({ slug: 'draft-siap-tayang' }),
      })
      const patchJson = (await patchRes.json()) as {
        success: boolean
        data?: { status: string; publicUrl?: string }
      }

      expect(patchRes.status).toBe(200)
      expect(patchJson.data?.status).toBe('published')
      expect(patchJson.data?.publicUrl).toBe('https://aplesi.my.id/artikel/draft-siap-tayang')
      expect(updateSpy).toHaveBeenCalledWith(
        'draft-siap-tayang',
        expect.objectContaining({ status: 'published' })
      )
      expect(pingSpy).toHaveBeenCalledWith('https://aplesi.my.id/artikel/draft-siap-tayang')
    })

    it('AGENT_ALLOW_AUTO_PUBLISH=true + publish:true namun < 800 kata tetap ditolak 422', async () => {
      kvStore.set('settings:AGENT_ALLOW_AUTO_PUBLISH', 'true')
      const insertSpy = vi.spyOn(artikelDb, 'insertArtikel')
      const pingSpy = vi.spyOn(indexerModule, 'notifySearchEngines').mockResolvedValue(undefined)

      const req = new NextRequest('https://aplesi.my.id/api/agent/v1/drafts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${TEST_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          judul: 'Artikel Pendek Mencoba Auto Publish Langsung',
          kategori: 'Manajemen Kolam',
          publish: true,
          konten: 'Artikel singkat yang belum memenuhi syarat panjang minimal. '.repeat(15),
        }),
      })

      const res = await draftsPost(req)
      const json = (await res.json()) as { success: boolean; error: string }
      expect(res.status).toBe(422)
      expect(json.success).toBe(false)
      expect(json.error).toContain('800 kata')
      expect(insertSpy).not.toHaveBeenCalled()
      expect(pingSpy).not.toHaveBeenCalled()
    })
  })
})
