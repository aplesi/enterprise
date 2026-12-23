import { describe, it, expect, vi, beforeEach } from 'vitest'
import { XMLParser } from 'fast-xml-parser'
import { match } from 'path-to-regexp'
import fs from 'node:fs'
import path from 'node:path'
import * as dbArtikel from '@/lib/db/artikel'
import { cariKategoriByNama } from '@/config/kategori'
import { generateMetadata as generateMetadataArtikelList } from '@/app/(public)/artikel/page'
import { generateMetadata as generateMetadataArtikel } from '@/app/(public)/artikel/[slug]/page'
import { renderMarkdown, stripBodyH1 } from '@/lib/markdown'
import { formatTanggal, safeJsonLdStringify, sanitizeImageUrl } from '@/lib/utils'
import { generateMetadata as generateMetadataKategori } from '@/app/(public)/kategori/[slug]/page'
import { generateMetadata as generateMetadataPenulis } from '@/app/(public)/penulis/[nama]/page'
import { GET as getRss } from '@/app/rss.xml/route'
import nextConfig from '@/next.config.js'

describe('Technical SEO Indexing & Crawlability Fixes', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  describe('1. Dynamic Route generateMetadata notFound() triggers', () => {
    it('memanggil notFound() jika artikel tidak ditemukan (mencegah Soft-404)', async () => {
      vi.spyOn(dbArtikel, 'getArtikelBySlug').mockResolvedValueOnce(undefined)
      await expect(
        generateMetadataArtikel({ params: Promise.resolve({ slug: 'artikel-tidak-ada' }) })
      ).rejects.toThrow()
    })

    it('mengembalikan metadata jika artikel ditemukan', async () => {
      vi.spyOn(dbArtikel, 'getArtikelBySlug').mockResolvedValueOnce({
        slug: 'lele-bioflok',
        judul: 'Panduan Budidaya Lele Bioflok',
        ringkasan: 'Ringkasan panduan budidaya lele.',
        konten: 'Konten lengkap...',
        gambar: '/images/artikel/lele.webp',
        kategori: 'Manajemen Kolam',
        tags: ['lele', 'bioflok'],
        penulis: 'Tim Redaksi APLESI',
        tanggal: '2026-11-20',
        status: 'published',
      })

      const meta = await generateMetadataArtikel({ params: Promise.resolve({ slug: 'lele-bioflok' }) })
      expect(meta.title).toBeDefined()
    })

    it('memanggil notFound() jika kategori tidak valid', async () => {
      await expect(
        generateMetadataKategori({ params: Promise.resolve({ slug: 'kategori-fiktif-123' }) })
      ).rejects.toThrow()
    })

    it('mengembalikan metadata jika kategori valid', async () => {
      const meta = await generateMetadataKategori({ params: Promise.resolve({ slug: 'kolam' }) })
      expect(meta.title).toContain('Manajemen Kolam')
    })

    it('memanggil notFound() jika penulis tidak ditemukan', async () => {
      await expect(
        generateMetadataPenulis({ params: Promise.resolve({ nama: 'penulis-anonim' }) })
      ).rejects.toThrow()
    })

    it('mengembalikan metadata jika penulis ditemukan', async () => {
      const meta = await generateMetadataPenulis({ params: Promise.resolve({ nama: 'tim-redaksi-aplesi' }) })
      expect(meta.title).toContain('Tim Redaksi APLESI')
    })
  })

  describe('2. RSS Feed CDATA & XML Parsing', () => {
    it('membungkus kategori dan tag dalam CDATA agar karakter ampersand (&) tidak merusak parser XML', async () => {
      vi.spyOn(dbArtikel, 'getRssData').mockResolvedValueOnce([
        {
          slug: 'analisis-pemasaran-ikan',
          judul: 'Analisis Pemasaran & Distribusi Ikan 2026',
          ringkasan: 'Strategi pemasaran dan distribusi ikan air tawar & laut.',
          konten: 'Konten...',
          gambar: 'https://images.example.com/cover.webp?w=1200&format=webp',
          kategori: 'Bisnis & Pemasaran',
          tags: ['Panen & Pascapanen', 'Tips & Trik'],
          penulis: 'Tim Redaksi APLESI',
          tanggal: '2026-11-20',
          status: 'published',
        },
      ])

      const response = await getRss()
      const xmlText = await response.text()

      expect(xmlText).toContain('<category><![CDATA[Bisnis & Pemasaran]]></category>')
      expect(xmlText).toContain('<category><![CDATA[Panen & Pascapanen]]></category>')
      expect(xmlText).toContain('<category><![CDATA[Tips & Trik]]></category>')
      expect(xmlText).toContain('&amp;format=webp')

      // Parsing XML harus sukses tanpa throwing XML syntax error
      const parser = new XMLParser({
        ignoreAttributes: false,
        processEntities: true,
      })
      const parsed = parser.parse(xmlText)
      expect(parsed.rss).toBeDefined()
      expect(parsed.rss.channel.title).toContain('Aplesi')
    })

    it('menangani artikel dengan tag kosong atau tanggal tidak valid secara aman', async () => {
      vi.spyOn(dbArtikel, 'getRssData').mockResolvedValueOnce([
        {
          slug: 'artikel-minimal',
          judul: 'Artikel Minimal',
          ringkasan: 'Ringkasan minimal',
          konten: 'Konten...',
          gambar: '',
          kategori: 'Umum',
          tags: [] as string[],
          penulis: 'Tim Redaksi APLESI',
          tanggal: 'invalid-date-string',
          status: 'published',
        },
      ])

      const response = await getRss()
      const xmlText = await response.text()
      const parser = new XMLParser({ ignoreAttributes: false })
      const parsed = parser.parse(xmlText)
      expect(parsed.rss.channel.item).toBeDefined()
    })
  })

  describe('3. Legacy Blogger 301 Redirects Configuration', () => {
    it('mengembalikan redirect rules 301 untuk struktur URL Blogger lama dan cocok dengan pola URL', async () => {
      expect(nextConfig.redirects).toBeDefined()
      const redirects = await nextConfig.redirects!()

      const bloggerYearMonthRedirect = redirects.find(
        (r) => r.source === '/:year(\\d{4})/:month(\\d{2})/:slug([a-zA-Z0-9_-]+).html'
      )
      expect(bloggerYearMonthRedirect).toBeDefined()
      expect(bloggerYearMonthRedirect?.destination).toBe('/artikel/:slug')
      expect(bloggerYearMonthRedirect?.permanent).toBe(true)

      // Verifikasi regex matching
      const matchYearMonth = match(bloggerYearMonthRedirect!.source)
      const res1 = matchYearMonth('/2023/05/cara-budidaya-lele.html')
      expect(res1).not.toBe(false)
      if (res1) {
        expect((res1.params as Record<string, string>).slug).toBe('cara-budidaya-lele')
      }

      const bloggerSlugRedirect = redirects.find((r) => r.source === '/:slug([a-zA-Z0-9_-]+).html')
      expect(bloggerSlugRedirect).toBeDefined()
      expect(bloggerSlugRedirect?.destination).toBe('/artikel/:slug')
      expect(bloggerSlugRedirect?.permanent).toBe(true)

      const matchSlug = match(bloggerSlugRedirect!.source)
      const res2 = matchSlug('/cara-budidaya-lele.html')
      expect(res2).not.toBe(false)
      if (res2) {
        expect((res2.params as Record<string, string>).slug).toBe('cara-budidaya-lele')
      }

      const bloggerLabelRedirect = redirects.find((r) => r.source === '/search/label/:label*')
      expect(bloggerLabelRedirect).toBeDefined()
      expect(bloggerLabelRedirect?.destination).toBe('/artikel')
      expect(bloggerLabelRedirect?.permanent).toBe(true)

      const matchLabel = match(bloggerLabelRedirect!.source)
      expect(matchLabel('/search/label/Pembenihan')).not.toBe(false)

      const bloggerFeedsRedirect = redirects.find((r) => r.source === '/feeds/posts/default')
      expect(bloggerFeedsRedirect).toBeDefined()
      expect(bloggerFeedsRedirect?.destination).toBe('/rss.xml')
      expect(bloggerFeedsRedirect?.permanent).toBe(true)

      const matchFeeds = match(bloggerFeedsRedirect!.source)
      expect(matchFeeds('/feeds/posts/default')).not.toBe(false)
    })
  })

  describe('4. Category link and fallback helper behavior', () => {
    it('mencari kategori terdaftar dengan benar (termasuk case-insensitive & trim)', () => {
      const kolam = cariKategoriByNama('Manajemen Kolam')
      expect(kolam).toBeDefined()
      expect(kolam?.slug).toBe('kolam')

      const panen = cariKategoriByNama('Panen & Pascapanen')
      expect(panen).toBeDefined()
      expect(panen?.slug).toBe('panen')

      const pembenihanLower = cariKategoriByNama('pembenihan')
      expect(pembenihanLower).toBeDefined()
      expect(pembenihanLower?.slug).toBe('pembenihan')
    })

    it('mengembalikan undefined untuk kategori yang tidak terdaftar (seperti Blog)', () => {
      const blog = cariKategoriByNama('Blog')
      expect(blog).toBeUndefined()
    })
  })

  describe('5. Legacy auto-post and news scripts removal', () => {
    it('script legacy auto-post internal (scripts/auto-post.ts) telah dihapus', () => {
      const autoPostPath = path.join(process.cwd(), 'scripts/auto-post.ts')
      expect(fs.existsSync(autoPostPath)).toBe(false)
    })

    it('script legacy berita GitHub (scripts/generate-berita-artikel.mjs) telah dihapus', () => {
      const legacyPath = path.join(process.cwd(), 'scripts/generate-berita-artikel.mjs')
      expect(fs.existsSync(legacyPath)).toBe(false)
    })
  })

  describe('6. Duplicate H1 prevention and /artikel pagination canonicals', () => {
    it('renderMarkdown menghapus H1 pembuka dan menurunkan H1 di tengah body menjadi H2', () => {
      const md = [
        '# Judul Artikel Utama',
        '',
        'Paragraf pembuka artikel.',
        '',
        '# Subjudul Salah Level',
        '',
        'Paragraf isi.',
        '',
        '## Bagian Kedua',
        '',
        'Isi bagian kedua.',
      ].join('\n')

      const html = renderMarkdown(md)
      expect(html).not.toMatch(/<h1\b/i)
      expect(html).not.toContain('Judul Artikel Utama')
      expect(html).toContain('<h2>Subjudul Salah Level</h2>')
      expect(html).toContain('<h2>Bagian Kedua</h2>')
    })

    it('stripBodyH1 membersihkan <h1> lama dari HTML D1 yang sudah tersimpan', () => {
      const legacyHtml = '<h1>Judul Duplikat</h1>\n<p>Isi paragraf.</p>\n<h1>Bagian Tengah</h1>'
      const cleaned = stripBodyH1(legacyHtml)
      expect(cleaned).not.toMatch(/<h1\b/i)
      expect(cleaned).not.toContain('Judul Duplikat')
      expect(cleaned).toContain('<p>Isi paragraf.</p>')
      expect(cleaned).toContain('<h2>Bagian Tengah</h2>')
    })

    it('generateMetadata /artikel menghasilkan self-referencing canonical untuk pagination & kategori', async () => {
      const page1 = await generateMetadataArtikelList({ searchParams: Promise.resolve({}) })
      expect(page1.alternates?.canonical).toBe('https://aplesi.my.id/artikel')

      const page2 = await generateMetadataArtikelList({ searchParams: Promise.resolve({ halaman: '2' }) })
      expect(page2.alternates?.canonical).toBe('https://aplesi.my.id/artikel?halaman=2')
      expect(String(page2.title)).toContain('Halaman 2')

      const kat = await generateMetadataArtikelList({ searchParams: Promise.resolve({ kategori: 'Pembenihan' }) })
      expect(kat.alternates?.canonical).toBe('https://aplesi.my.id/kategori/pembenihan')
    })

    it('RSS Feed meng-escape ampersand (&) pada nama penulis agar XML tetap valid', async () => {
      vi.spyOn(dbArtikel, 'getRssData').mockResolvedValueOnce([
        {
          slug: 'uji-penulis-ampersand',
          judul: 'Uji Penulis',
          ringkasan: 'Ringkasan ]]> aman',
          konten: 'Konten...',
          gambar: '',
          kategori: 'Tips & Trik',
          tags: [],
          penulis: 'Tim Redaksi & Peninjau APLESI',
          tanggal: '2026-12-14',
          status: 'published',
        },
      ])

      const response = await getRss()
      const xmlText = await response.text()
      expect(xmlText).toContain('Tim Redaksi &amp; Peninjau APLESI')
      const parser = new XMLParser({ ignoreAttributes: false, processEntities: true })
      const parsed = parser.parse(xmlText)
      expect(parsed.rss.channel.item.title).toBe('Uji Penulis')
    })
  })

  describe('7. 404/301 cleanup: favicon.ico, Cloudinary URL sanitizer, and safe JSON-LD', () => {
    it('public/favicon.ico tersedia sebagai aset statis (bukan 404)', () => {
      const faviconPath = path.join(process.cwd(), 'public/favicon.ico')
      expect(fs.existsSync(faviconPath)).toBe(true)
      expect(fs.statSync(faviconPath).size).toBeGreaterThan(0)
    })

    it('sanitizeImageUrl memperbaiki URL Cloudinary ber-prefix ganda dan path relatif', () => {
      expect(
        sanitizeImageUrl('https://aplesi.my.id/https://res.cloudinary.com/jqvo0ztr/image/upload/v1/a.jpg')
      ).toBe('https://res.cloudinary.com/jqvo0ztr/image/upload/v1/a.jpg')

      expect(
        sanitizeImageUrl('/https:/res.cloudinary.com/jqvo0ztr/image/upload/v1/b.webp')
      ).toBe('https://res.cloudinary.com/jqvo0ztr/image/upload/v1/b.webp')

      expect(sanitizeImageUrl('/images/logo.png')).toBe('https://aplesi.my.id/images/logo.png')
      expect(sanitizeImageUrl('')).toBe('https://aplesi.my.id/images/og-default.png')
    })

    it('safeJsonLdStringify meng-escape karakter < menjadi \\u003c', () => {
      const serialized = safeJsonLdStringify({ headline: 'Tes </script><script>alert(1)</script>' })
      expect(serialized).not.toContain('</script>')
      expect(serialized).toContain('\\u003c/script>')
      expect(JSON.parse(serialized)).toEqual({ headline: 'Tes </script><script>alert(1)</script>' })
    })

    it('next.config.js memiliki redirect permanen 301 defensif untuk /https:/res.cloudinary.com/:path*', async () => {
      const redirects = await nextConfig.redirects!()
      const rule = redirects.find((r) => r.source === '/https\\:/res.cloudinary.com/:path*')
      expect(rule).toBeDefined()
      expect(rule?.destination).toBe('https://res.cloudinary.com/:path*')
      expect(rule?.permanent).toBe(true)
    })
  })

  describe('8. Category & public card UI regression checks', () => {
    it('generateMetadata kategori menghasilkan self-referencing canonical untuk pagination', async () => {
      const page1 = await generateMetadataKategori({ params: Promise.resolve({ slug: 'pembenihan' }) })
      expect(page1.alternates?.canonical).toBe('https://aplesi.my.id/kategori/pembenihan')

      const page2 = await generateMetadataKategori({
        params: Promise.resolve({ slug: 'pembenihan' }),
        searchParams: Promise.resolve({ halaman: '2' }),
      })
      expect(page2.alternates?.canonical).toBe('https://aplesi.my.id/kategori/pembenihan?halaman=2')
      expect(String(page2.title)).toContain('Halaman 2')
    })

    it('halaman kategori, penulis, artikel detail, dan cari bebas class .card, badge-green, dan hover:text-green-600', () => {
      const files = [
        'app/(public)/kategori/[slug]/page.tsx',
        'app/(public)/penulis/[nama]/page.tsx',
        'app/(public)/artikel/[slug]/page.tsx',
        'app/(public)/cari/page.tsx',
      ]
      for (const rel of files) {
        const src = fs.readFileSync(path.join(process.cwd(), rel), 'utf-8')
        expect(src).not.toMatch(/className="card\b/)
        expect(src).not.toContain('badge-green')
        expect(src).not.toContain('hover:text-green-600')
      }

      const katSrc = fs.readFileSync(path.join(process.cwd(), 'app/(public)/kategori/[slug]/page.tsx'), 'utf-8')
      expect(katSrc).toContain('text-[17px]')
      expect(katSrc).toContain('prefetch={false}')
      expect(katSrc).not.toContain('<main')
      expect(katSrc).not.toContain('info.icon')
    })

    it('formatTanggal mengembalikan string kosong secara aman bila tanggal tidak valid', () => {
      expect(formatTanggal('')).toBe('')
      expect(formatTanggal('tanggal-tidak-valid')).toBe('')
      expect(formatTanggal('2026-12-23')).toContain('2026')
    })
  })
})
