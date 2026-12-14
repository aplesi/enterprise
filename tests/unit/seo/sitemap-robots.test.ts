import { describe, it, expect, vi, beforeEach } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import sitemap from '@/app/sitemap'
import * as dbArtikel from '@/lib/db/artikel'
import nextConfig from '@/next.config.js'
import { mapWithConcurrency } from '@/lib/utils'

describe('SEO sitemap & robots configuration', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  describe('static public/robots.txt (zero Worker execution)', () => {
    const robotsPath = path.join(process.cwd(), 'public/robots.txt')

    it('tersedia sebagai file statis public/robots.txt tanpa app/robots.ts dan hanya memuat satu sitemap https://aplesi.my.id/sitemap.xml', () => {
      expect(fs.existsSync(robotsPath)).toBe(true)
      expect(fs.existsSync(path.join(process.cwd(), 'app/robots.ts'))).toBe(false)

      const content = fs.readFileSync(robotsPath, 'utf-8')
      expect(content).toContain('Sitemap: https://aplesi.my.id/sitemap.xml')
      expect(content).not.toContain('news-sitemap.xml')
      expect(content).not.toMatch(/^Host:/m)
    })

    it('memiliki aturan untuk Googlebot dan crawler AdSense yang mengizinkan crawl', () => {
      const content = fs.readFileSync(robotsPath, 'utf-8')
      expect(content).toContain('User-Agent: Googlebot\nAllow: /')
      expect(content).toContain('User-Agent: Mediapartners-Google\nAllow: /')
      expect(content).toContain('User-Agent: Google-Display-Ads-Bot\nAllow: /')
    })

    it('next.config.js mengatur Cache-Control public untuk halaman publik & private no-store untuk /admin dan /api', async () => {
      expect(typeof nextConfig.headers).toBe('function')
      const rules = await nextConfig.headers!()

      const homeRule = rules.find((r) => r.source === '/')
      const artikelRule = rules.find((r) => r.source === '/artikel')
      const sitemapRule = rules.find((r) => r.source === '/sitemap.xml')
      const adminRule = rules.find((r) => r.source === '/admin/:path*')
      const apiRule = rules.find((r) => r.source === '/api/:path*')

      expect(homeRule?.headers.find((h) => h.key === 'Cache-Control')?.value).toContain('public')
      expect(artikelRule?.headers.find((h) => h.key === 'Cache-Control')?.value).toContain('public')
      expect(sitemapRule?.headers.find((h) => h.key === 'Cache-Control')?.value).toContain('public')
      expect(adminRule?.headers.find((h) => h.key === 'Cache-Control')?.value).toContain('no-store')
      expect(apiRule?.headers.find((h) => h.key === 'Cache-Control')?.value).toContain('no-store')
    })

    it('mapWithConcurrency membatasi jumlah eksekusi paralel sesuai batas', async () => {
      let active = 0
      let maxActive = 0
      const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
      const out = await mapWithConcurrency(items, 5, async (n) => {
        active += 1
        maxActive = Math.max(maxActive, active)
        await new Promise((r) => setTimeout(r, 5))
        active -= 1
        return n * 2
      })
      expect(maxActive).toBeLessThanOrEqual(5)
      expect(out).toEqual([2, 4, 6, 8, 10, 12, 14, 16, 18, 20])
    })
  })

  describe('sitemap()', () => {
    it('menghasilkan sitemap valid dengan halaman statis, kategori, dan artikel dengan lastmod akurat (tanpa new Date palsu)', async () => {
      vi.spyOn(dbArtikel, 'getSitemapData').mockResolvedValueOnce([
        {
          slug: 'panduan-budidaya-lele-bioflok',
          kategori: 'Manajemen Kolam',
          tanggal: '2026-11-17',
          diperbarui: '2026-11-17',
        },
        {
          slug: 'pakan-alternatif-lele',
          kategori: 'Pakan',
          tanggal: '2026-11-10',
        },
        {
          slug: 'hubungi-kami', // Harus di-filter oleh EXCLUDED_SLUGS
          kategori: 'Tips & Trik',
          tanggal: '2026-12-30',
        },
      ])

      const sitemapEntries = await sitemap()

      // Memastikan URL root, artikel, privacy-policy, disclaimer ada
      const urls = sitemapEntries.map((e) => e.url)
      expect(urls).toContain('https://aplesi.my.id')
      expect(urls).toContain('https://aplesi.my.id/artikel')
      expect(urls).toContain('https://aplesi.my.id/privacy-policy')
      expect(urls).toContain('https://aplesi.my.id/disclaimer')
      expect(urls).toContain('https://aplesi.my.id/kontak')
      expect(urls).toContain('https://aplesi.my.id/tentang-kami')

      // Artikel yang di-exclude tidak boleh masuk
      expect(urls).not.toContain('https://aplesi.my.id/artikel/hubungi-kami')

      // Artikel yang valid harus masuk
      expect(urls).toContain('https://aplesi.my.id/artikel/panduan-budidaya-lele-bioflok')

      // Homepage & /artikel harus menggunakan tanggal artikel terbaru yang lolos filter (2026-11-17)
      const homeEntry = sitemapEntries.find((e) => e.url === 'https://aplesi.my.id')
      const artikelIndexEntry = sitemapEntries.find((e) => e.url === 'https://aplesi.my.id/artikel')
      expect(homeEntry?.lastModified).toBe('2026-11-17')
      expect(artikelIndexEntry?.lastModified).toBe('2026-11-17')

      // Kategori dengan artikel mendapat tanggal terbaru kategori tersebut; kategori kosong tidak punya lastModified
      const kolamEntry = sitemapEntries.find((e) => e.url === 'https://aplesi.my.id/kategori/kolam')
      const pakanEntry = sitemapEntries.find((e) => e.url === 'https://aplesi.my.id/kategori/pakan')
      const pembenihanEntry = sitemapEntries.find((e) => e.url === 'https://aplesi.my.id/kategori/pembenihan')
      expect(kolamEntry?.lastModified).toBe('2026-11-17')
      expect(pakanEntry?.lastModified).toBe('2026-11-10')
      expect(pembenihanEntry?.lastModified).toBeUndefined()

      // Halaman statis legal memakai tanggal tetap, bukan new Date()
      const privacyEntry = sitemapEntries.find((e) => e.url === 'https://aplesi.my.id/privacy-policy')
      expect(privacyEntry?.lastModified).toBe('2026-12-08')

      // Validasi struktur setiap entry
      for (const entry of sitemapEntries) {
        expect(entry.url).toMatch(/^https:\/\/aplesi\.my\.id/)
        if (entry.lastModified !== undefined) {
          expect(entry.lastModified).toMatch(/^\d{4}-\d{2}-\d{2}$/)
        }
        expect(entry.changeFrequency).toBeDefined()
        expect(typeof entry.priority).toBe('number')
      }
    })

    it('tetap mengembalikan halaman statis dan kategori (tanpa lastModified palsu) jika getSitemapData gagal', async () => {
      vi.spyOn(dbArtikel, 'getSitemapData').mockRejectedValueOnce(new Error('D1 connection timeout'))

      const sitemapEntries = await sitemap()
      expect(sitemapEntries.length).toBeGreaterThan(0)
      const urls = sitemapEntries.map((e) => e.url)
      expect(urls).toContain('https://aplesi.my.id')
      expect(urls).toContain('https://aplesi.my.id/kategori/pembenihan')

      const homeEntry = sitemapEntries.find((e) => e.url === 'https://aplesi.my.id')
      const pembenihanEntry = sitemapEntries.find((e) => e.url === 'https://aplesi.my.id/kategori/pembenihan')
      expect(homeEntry?.lastModified).toBeUndefined()
      expect(pembenihanEntry?.lastModified).toBeUndefined()
    })

    it('menangani baris artikel yang korup, null, atau memiliki slug tidak valid tanpa crash dan tanpa lastModified palsu', async () => {
      vi.spyOn(dbArtikel, 'getSitemapData').mockResolvedValueOnce([
        null as unknown as { slug: string; tanggal: string },
        undefined as unknown as { slug: string; tanggal: string },
        { slug: '', tanggal: '' },
        { slug: '   ', tanggal: '' },
        { slug: 12345 as unknown as string, tanggal: '' },
        { slug: 'artikel-valid-dengan-tanggal-aneh', tanggal: 'tanggal-tidak-valid' },
      ])

      const sitemapEntries = await sitemap()
      const urls = sitemapEntries.map((e) => e.url)

      expect(urls).toContain('https://aplesi.my.id/artikel/artikel-valid-dengan-tanggal-aneh')
      expect(urls).not.toContain('https://aplesi.my.id/artikel/')
      expect(urls).not.toContain('https://aplesi.my.id/artikel/12345')

      const validEntry = sitemapEntries.find(
        (e) => e.url === 'https://aplesi.my.id/artikel/artikel-valid-dengan-tanggal-aneh'
      )
      expect(validEntry?.lastModified).toBeUndefined()
    })
  })
})
