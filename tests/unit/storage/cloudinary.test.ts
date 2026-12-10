import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createHash } from 'node:crypto'
import { NextRequest } from 'next/server'
import {
  buildCloudinarySignature,
  toOptimizedCloudinaryUrl,
  getCloudinaryConfig,
  uploadImageToCloudinary,
  testCloudinaryConnection,
} from '@/lib/storage/cloudinary'
import * as kvModule from '@/lib/cloudflare/kv'
import * as artikelDb from '@/lib/db/artikel'
import * as indexerModule from '@/lib/seo/indexer'
import { POST as uploadMediaHandler } from '@/app/api/admin/media/upload/route'
import { POST as testCloudinaryHandler } from '@/app/api/settings/test-cloudinary/route'
import { POST as postSettingsHandler, GET as getSettingsHandler } from '@/app/api/settings/route'
import { POST as createArtikelHandler } from '@/app/api/admin/artikel/route'
import {
  GET as getAdminArtikelHandler,
  PUT as updateAdminArtikelHandler,
  DELETE as deleteAdminArtikelHandler,
} from '@/app/api/admin/artikel/[slug]/route'

describe('Cloudinary Storage & D1-First CMS Unit Tests', () => {
  const originalEnv = process.env
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
    process.env = { ...originalEnv }
    delete process.env.CLOUDINARY_CLOUD_NAME
    delete process.env.CLOUDINARY_API_KEY
    delete process.env.CLOUDINARY_API_SECRET
    delete process.env.CLOUDINARY_FOLDER
    delete process.env.GITHUB_TOKEN
  })

  afterEach(() => {
    process.env = originalEnv
    globalThis.fetch = originalFetch
  })

  describe('buildCloudinarySignature', () => {
    it('menghasilkan SHA-1 hex signature deterministik sesuai spesifikasi Cloudinary', async () => {
      const sig = await buildCloudinarySignature(
        {
          timestamp: 1315060510,
          public_id: 'sample_image',
          eager: 'w_400,h_300,c_pad|w_260,h_200,c_crop',
          file: 'ignored',
          api_key: 'ignored',
          emptyField: '',
          undefField: undefined,
        },
        'abcd'
      )

      const expected = createHash('sha1')
        .update('eager=w_400,h_300,c_pad|w_260,h_200,c_crop&public_id=sample_image&timestamp=1315060510abcd')
        .digest('hex')

      expect(sig).toBe(expected)
      expect(sig).toBe('bfd09f95f331f558cbd1320e67aa8d488770583e')
    })
  })

  describe('toOptimizedCloudinaryUrl', () => {
    it('menyisipkan f_auto,q_auto,w_1200,c_limit setelah /image/upload/ bila belum ada', () => {
      const raw = 'https://res.cloudinary.com/aplesi/image/upload/v1700000000/aplesi/artikel/lele.webp'
      expect(toOptimizedCloudinaryUrl(raw)).toBe(
        'https://res.cloudinary.com/aplesi/image/upload/f_auto,q_auto,w_1200,c_limit/v1700000000/aplesi/artikel/lele.webp'
      )
      expect(toOptimizedCloudinaryUrl(raw, 800)).toBe(
        'https://res.cloudinary.com/aplesi/image/upload/f_auto,q_auto,w_800,c_limit/v1700000000/aplesi/artikel/lele.webp'
      )
    })

    it('meng-upgrade URL lama f_auto,q_auto tanpa w_, idempoten bila sudah lengkap, dan tidak mengubah URL non-Cloudinary', () => {
      const legacy =
        'https://res.cloudinary.com/aplesi/image/upload/f_auto,q_auto/v1700/aplesi/artikel/lele.webp'
      const full =
        'https://res.cloudinary.com/aplesi/image/upload/f_auto,q_auto,w_1200,c_limit/v1700/aplesi/artikel/lele.webp'
      expect(toOptimizedCloudinaryUrl(legacy)).toBe(full)
      expect(toOptimizedCloudinaryUrl(full)).toBe(full)
      expect(toOptimizedCloudinaryUrl('/images/artikel/lama.webp')).toBe('/images/artikel/lama.webp')
    })
  })

  describe('getCloudinaryConfig', () => {
    it('memprioritaskan KV dan fallback ke env serta default folder aplesi/artikel', async () => {
      vi.spyOn(kvModule, 'kvGet').mockImplementation(async (key: string) => {
        if (key === 'settings:CLOUDINARY_CLOUD_NAME') return 'kv-cloud'
        if (key === 'settings:CLOUDINARY_API_KEY') return 'kv-key'
        return null
      })
      process.env.CLOUDINARY_API_SECRET = 'env-secret'

      const cfg = await getCloudinaryConfig()
      expect(cfg).toEqual({
        cloudName: 'kv-cloud',
        apiKey: 'kv-key',
        apiSecret: 'env-secret',
        folder: 'aplesi/artikel',
      })
    })
  })

  describe('uploadImageToCloudinary & testCloudinaryConnection', () => {
    it('mengunggah gambar via FormData signed upload dan mengembalikan URL teroptimasi tanpa menyentuh GitHub', async () => {
      vi.spyOn(kvModule, 'kvGet').mockResolvedValue(null)
      process.env.CLOUDINARY_CLOUD_NAME = 'demo-cloud'
      process.env.CLOUDINARY_API_KEY = '123456'
      process.env.CLOUDINARY_API_SECRET = 'secret-xyz'

      const mockFetch = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
        expect(String(url)).toBe('https://api.cloudinary.com/v1_1/demo-cloud/image/upload')
        expect(String(url)).not.toContain('api.github.com')
        expect(init?.method).toBe('POST')
        expect(init?.body).toBeInstanceOf(FormData)
        const fd = init?.body as FormData
        expect(fd.get('api_key')).toBe('123456')
        expect(fd.get('folder')).toBe('aplesi/artikel')
        expect(typeof fd.get('signature')).toBe('string')

        return new Response(
          JSON.stringify({
            secure_url: 'https://res.cloudinary.com/demo-cloud/image/upload/v1/aplesi/artikel/lele.webp',
            public_id: 'aplesi/artikel/lele',
            width: 1200,
            height: 675,
            format: 'webp',
            bytes: 45000,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      })
      globalThis.fetch = mockFetch as unknown as typeof fetch

      const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      const result = await uploadImageToCloudinary(bytes, {
        slug: 'kolam-lele',
        mimeType: 'image/png',
      })

      expect(result.url).toBe(
        'https://res.cloudinary.com/demo-cloud/image/upload/f_auto,q_auto,w_1200,c_limit/v1/aplesi/artikel/lele.webp'
      )
      expect(result.publicId).toBe('aplesi/artikel/lele')
      expect(result.width).toBe(1200)
      expect(result.height).toBe(675)
    })

    it('menolak upload dengan pesan Bahasa Indonesia saat kredensial Cloudinary belum diset', async () => {
      vi.spyOn(kvModule, 'kvGet').mockResolvedValue(null)
      await expect(
        uploadImageToCloudinary('data:image/png;base64,iVBORw0KGgo=')
      ).rejects.toThrow('Kredensial Cloudinary belum lengkap')
    })

    it('testCloudinaryConnection mengirim Basic Auth ke resources/image?max_results=1', async () => {
      vi.spyOn(kvModule, 'kvGet').mockResolvedValue(null)
      const mockFetch = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
        expect(String(url)).toBe(
          'https://api.cloudinary.com/v1_1/aplesi-cloud/resources/image?max_results=1'
        )
        const headers = init?.headers as Record<string, string>
        expect(headers.Authorization).toBe(`Basic ${Buffer.from('key1:sec1').toString('base64')}`)
        return new Response(JSON.stringify({ resources: [] }), { status: 200 })
      })
      globalThis.fetch = mockFetch as unknown as typeof fetch

      const res = await testCloudinaryConnection({
        cloudName: 'aplesi-cloud',
        apiKey: 'key1',
        apiSecret: 'sec1',
      })
      expect(res.success).toBe(true)
      expect(res.message).toContain('aplesi-cloud')
    })
  })

  describe('API /api/admin/media/upload & /api/settings/test-cloudinary', () => {
    it('menolak file dengan MIME tidak didukung dan ukuran > 5MB', async () => {
      const badJsonReq = new NextRequest('http://localhost:3000/api/admin/media/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' }),
      })
      const badRes = await uploadMediaHandler(badJsonReq)
      expect(badRes.status).toBe(400)
      const badBody = await badRes.json()
      expect(badBody.success).toBe(false)
      expect(badBody.error).toContain('Format file tidak didukung')

      // > 5MB base64
      const oversizedBase64 = 'A'.repeat(7_000_000)
      const bigReq = new NextRequest('http://localhost:3000/api/admin/media/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl: `data:image/png;base64,${oversizedBase64}` }),
      })
      const bigRes = await uploadMediaHandler(bigReq)
      expect(bigRes.status).toBe(400)
      const bigBody = await bigRes.json()
      expect(bigBody.error).toContain('5 MB')
    })

    it('berhasil mengunggah JSON dataUrl ke Cloudinary via /api/admin/media/upload', async () => {
      vi.spyOn(kvModule, 'kvGet').mockResolvedValue(null)
      process.env.CLOUDINARY_CLOUD_NAME = 'aplesi-cdn'
      process.env.CLOUDINARY_API_KEY = 'ak'
      process.env.CLOUDINARY_API_SECRET = 'as'

      globalThis.fetch = vi.fn(async () =>
        new Response(
          JSON.stringify({
            secure_url: 'https://res.cloudinary.com/aplesi-cdn/image/upload/v1/aplesi/artikel/foto.jpg',
            public_id: 'aplesi/artikel/foto',
            width: 800,
            height: 600,
          }),
          { status: 200 }
        )
      ) as unknown as typeof fetch

      const req = new NextRequest('http://localhost:3000/api/admin/media/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
          slug: 'foto-kolam',
        }),
      })
      const res = await uploadMediaHandler(req)
      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json.success).toBe(true)
      expect(json.data.url).toContain('f_auto,q_auto')
      expect(json.data.publicId).toBe('aplesi/artikel/foto')
    })

    it('POST /api/settings menerima 4 key CLOUDINARY_* dan /api/settings/test-cloudinary berjalan', async () => {
      const store = new Map<string, string>()
      vi.spyOn(kvModule, 'kvGet').mockImplementation(async (k: string) => store.get(k) || null)
      vi.spyOn(kvModule, 'kvSet').mockImplementation(async (k: string, v: string) => {
        store.set(k, v)
        return true
      })

      const saveReq = new NextRequest('http://localhost:3000/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          CLOUDINARY_CLOUD_NAME: 'my-cloud',
          CLOUDINARY_API_KEY: 'my-key',
          CLOUDINARY_API_SECRET: 'my-secret',
          CLOUDINARY_FOLDER: 'aplesi/media',
        }),
      })
      const saveRes = await postSettingsHandler(saveReq)
      expect(saveRes.status).toBe(200)

      const getRes = await getSettingsHandler()
      const getJson = await getRes.json()
      expect(getJson.data.CLOUDINARY_CLOUD_NAME).toBe('my-cloud')
      expect(getJson.data.CLOUDINARY_FOLDER).toBe('aplesi/media')

      globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ resources: [] }), { status: 200 })) as unknown as typeof fetch
      const testReq = new NextRequest('http://localhost:3000/api/settings/test-cloudinary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      const testRes = await testCloudinaryHandler(testReq)
      expect(testRes.status).toBe(200)
      const testJson = await testRes.json()
      expect(testJson.success).toBe(true)
    })
  })

  describe('D1-First Admin Artikel CRUD (0 panggilan api.github.com)', () => {
    it('POST /api/admin/artikel membuat artikel langsung di D1 tanpa menyentuh GitHub', async () => {
      const fetchSpy = vi.fn()
      globalThis.fetch = fetchSpy as unknown as typeof fetch

      vi.spyOn(artikelDb, 'generateUniqueSlug').mockResolvedValue('panduan-kolam-terpal-manual')
      const insertSpy = vi.spyOn(artikelDb, 'insertArtikel').mockResolvedValue(10)
      const pingSpy = vi.spyOn(indexerModule, 'notifySearchEngines').mockResolvedValue(undefined)

      const req = new NextRequest('http://localhost:3000/api/admin/artikel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          judul: 'Panduan Kolam Terpal Manual',
          konten: '## Persiapan Kolam\n\nIsi panduan lengkap budidaya lele kolam terpal.',
          kategori: 'Manajemen Kolam',
          penulis: 'Bujang',
          gambar: 'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v1/kolam.webp',
          status: 'draft',
        }),
      })

      const res = await createArtikelHandler(req)
      expect(res.status).toBe(201)
      const json = await res.json()
      expect(json.success).toBe(true)
      expect(json.data).toEqual({ slug: 'panduan-kolam-terpal-manual', status: 'draft' })
      expect(insertSpy).toHaveBeenCalledTimes(1)
      expect(insertSpy.mock.calls[0][0].penulis).toBe('Bujang')
      expect(insertSpy.mock.calls[0][0].status).toBe('draft')
      expect(pingSpy).not.toHaveBeenCalled()
      expect(fetchSpy).not.toHaveBeenCalled()
    })

    it('GET, PUT, dan DELETE /api/admin/artikel/[slug] bekerja langsung di D1 tanpa panggilan GitHub', async () => {
      const fetchSpy = vi.fn()
      globalThis.fetch = fetchSpy as unknown as typeof fetch

      const sampleArtikel = {
        slug: 'artikel-uji-d1',
        judul: 'Artikel Uji D1',
        ringkasan: 'Ringkasan awal',
        konten: 'Konten awal',
        gambar: '/images/artikel/lama.webp',
        kategori: 'Pakan',
        tags: ['pakan'],
        penulis: 'Andi',
        tanggal: '2026-12-08',
        status: 'draft' as const,
      }

      vi.spyOn(artikelDb, 'getArtikelBySlug').mockResolvedValue(sampleArtikel)
      const updateSpy = vi.spyOn(artikelDb, 'updateArtikel').mockResolvedValue(true)
      const deleteSpy = vi.spyOn(artikelDb, 'deleteArtikel').mockResolvedValue(true)

      const getRes = await getAdminArtikelHandler(
        new NextRequest('http://localhost:3000/api/admin/artikel/artikel-uji-d1'),
        { params: Promise.resolve({ slug: 'artikel-uji-d1' }) }
      )
      expect(getRes.status).toBe(200)

      const putReq = new NextRequest('http://localhost:3000/api/admin/artikel/artikel-uji-d1', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          judul: 'Artikel Uji D1 Diperbarui',
          penulis: 'Dian',
          gambar: 'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v1/baru.webp',
          konten: '## Konten Baru\n\nDiperbarui langsung di D1.',
          status: 'published',
        }),
      })
      const putRes = await updateAdminArtikelHandler(putReq, {
        params: Promise.resolve({ slug: 'artikel-uji-d1' }),
      })
      expect(putRes.status).toBe(200)
      expect(updateSpy).toHaveBeenCalledTimes(1)
      expect(updateSpy.mock.calls[0][1].penulis).toBe('Dian')
      expect(updateSpy.mock.calls[0][1].gambar).toContain('res.cloudinary.com')
      expect(updateSpy.mock.calls[0][1].kontenHtml).toContain('Konten Baru')

      const delRes = await deleteAdminArtikelHandler(
        new NextRequest('http://localhost:3000/api/admin/artikel/artikel-uji-d1', {
          method: 'DELETE',
        }),
        { params: Promise.resolve({ slug: 'artikel-uji-d1' }) }
      )
      expect(delRes.status).toBe(200)
      expect(deleteSpy).toHaveBeenCalledWith('artikel-uji-d1')
      expect(fetchSpy).not.toHaveBeenCalled()
    })
  })
})
