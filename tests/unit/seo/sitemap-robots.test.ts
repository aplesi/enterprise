import { describe, it, expect, vi, beforeEach } from 'vitest'
import robots from '@/app/robots'
import sitemap from '@/app/sitemap'
import * as dbArtikel from '@/lib/db/artikel'

describe('SEO sitemap & robots configuration', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  describe('robots()', () => {
    it('mengembalikan hanya satu sitemap https://aplesi.my.id/sitemap.xml tanpa news-sitemap.xml', () => {
      const robotsConfig = robots()
      expect(robotsConfig.sitemap).toBe('https://aplesi.my.id/sitemap.xml')
      expect(robotsConfig.host).toBe('https://aplesi.my.id')
    })

    it('memiliki aturan untuk Googlebot dan crawler AdSense yang mengizinkan crawl', () => {
      const robotsConfig = robots()
      const rules = Array.isArray(robotsConfig.rules) ? robotsConfig.rules : [robotsConfig.rules]

      const googlebotRule = rules.find((r) => r.userAgent === 'Googlebot')
      expect(googlebotRule).toBeDefined()
      expect(googlebotRule?.allow).toBe('/')

      const adsenseRule = rules.find((r) => r.userAgent === 'Mediapartners-Google')
      expect(adsenseRule).toBeDefined()
      expect(adsenseRule?.allow).toBe('/')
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
