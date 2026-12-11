// app/sitemap.ts
// Dynamic real-time sitemap.xml — terhubung langsung ke Cloudflare D1
// Mengindeks artikel edukasi, kategori, dan halaman statis inti

import type { MetadataRoute } from 'next'
import { getSitemapData } from '@/lib/db/artikel'
import { KATEGORI_LIST, cariKategoriByNama } from '@/config/kategori'

export const revalidate = 3600 // Auto-revalidate setiap 1 jam di Cloudflare Edge / Pages

const SITE_URL = 'https://aplesi.my.id'

// Tanggal revisi aktual halaman statis legal/profil (sesuai riwayat commit konten).
// Hanya diperbarui bila isi halaman tersebut benar-benar berubah signifikan.
const STATIC_PAGE_LASTMOD = {
  privacyPolicy: '2026-12-08',
  disclaimer: '2026-12-08',
  kontak: '2026-12-08',
  tentangKami: '2026-12-08',
} as const

// Daftar slug artikel placeholder / terlalu pendek / duplikat yang dikecualikan dari sitemap
const EXCLUDED_SLUGS = new Set([
  'hubungi-kami',
  'manajemen-kualitas-air-kolam-lele',
  'cara-budidaya-lele-dumbo-untuk-pemula',
  'bisnis-lele-asap-peluang-usaha-menjanjikan',
  'pakan-lele-organik-hemat-biaya',
  'suplemen-probiotik-untuk-pertumbuhan-lele',
  'kolam-terpal-vs-kolam-tanah-untuk-lele',
  'mengatasi-penyakit-white-spot-pada-lele',
  'panen-lele-yang-menguntungkan',
  'bioflock',
  'sytem-bioflock',
  'budidaya-lele-dengan-system-bioflock',
  'probitok-biofloc',
  'probiotik-bioflok-untuk-lele',
  'cara-mengatasi-kolam-lele-berbusa',
  'akibat-dari-pemberian-pakan-lele-yang-berlebih',
  'penkondisian-kolam-beton-yang-baru-untuk-lele',
  'cara-membuat-kolam-menggunakan-terpal',
  'pembuatan-dan-perisapan-kolam-terpal',
  'ikan-lele-masamo',
  'lele-masamo',
  'jual-bibit-lele-masamo',
])

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/**
 * Mengubah string tanggal artikel menjadi format W3C `YYYY-MM-DD` yang jujur & deterministik.
 * Mengembalikan `undefined` jika kosong/tidak valid agar `<lastmod>` di-omit (bukan `new Date()` palsu).
 */
function parseIsoDateOnly(dateStr?: string | null): string | undefined {
  if (!dateStr) return undefined
  const trimmed = dateStr.trim()
  if (!trimmed) return undefined
  if (ISO_DATE_RE.test(trimmed)) return trimmed
  const d = new Date(trimmed)
  if (Number.isNaN(d.getTime())) return undefined
  return d.toISOString().slice(0, 10)
}

function pickLatestDate(a?: string, b?: string): string | undefined {
  if (!a) return b
  if (!b) return a
  return a >= b ? a : b
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Query daftar artikel published (beserta kategori & tanggal) dari Cloudflare D1
  const artikelList = await getSitemapData().catch((err) => {
    console.warn('[Sitemap] Gagal mengambil artikel dari D1:', err)
    return []
  })

  const safeList = (Array.isArray(artikelList) ? artikelList : []).filter(
    (artikel) =>
      artikel &&
      typeof artikel.slug === 'string' &&
      artikel.slug.trim().length > 0 &&
      !EXCLUDED_SLUGS.has(artikel.slug)
  )

  // Hitung tanggal pembaruan terbaru secara global (untuk homepage & /artikel)
  // dan per slug kategori (untuk /kategori/[slug]) berdasarkan data artikel aktual di D1
  let latestArticleDate: string | undefined
  const latestByKategoriSlug = new Map<string, string | undefined>()

  for (const artikel of safeList) {
    const articleDate = parseIsoDateOnly(artikel.diperbarui) || parseIsoDateOnly(artikel.tanggal)
    latestArticleDate = pickLatestDate(latestArticleDate, articleDate)

    if (artikel.kategori) {
      const matched = cariKategoriByNama(artikel.kategori)
      if (matched) {
        const prev = latestByKategoriSlug.get(matched.slug)
        latestByKategoriSlug.set(matched.slug, pickLatestDate(prev, articleDate))
      }
    }
  }

  // 1. Halaman statis inti (tanpa /news dan /produk agar fokus pada konten edukasi orisinal saat review AdSense)
  const halamanStatis: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      ...(latestArticleDate ? { lastModified: latestArticleDate } : {}),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/artikel`,
      ...(latestArticleDate ? { lastModified: latestArticleDate } : {}),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    // Mandatory Pages untuk AdSense & Kepatuhan Legalitas (tanggal revisi statis tetap)
    {
      url: `${SITE_URL}/privacy-policy`,
      lastModified: STATIC_PAGE_LASTMOD.privacyPolicy,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/disclaimer`,
      lastModified: STATIC_PAGE_LASTMOD.disclaimer,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/kontak`,
      lastModified: STATIC_PAGE_LASTMOD.kontak,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/tentang-kami`,
      lastModified: STATIC_PAGE_LASTMOD.tentangKami,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
  ]

  // 2. Halaman kategori budidaya — lastModified mengikuti tanggal artikel terbaru di kategori tersebut.
  // Jika kategori belum punya artikel atau D1 sedang gagal, hilangkan lastModified (jangan pakai new Date()).
  const halamanKategori: MetadataRoute.Sitemap = KATEGORI_LIST.map((k) => {
    const katLastMod = latestByKategoriSlug.get(k.slug)
    return {
      url: `${SITE_URL}/kategori/${k.slug}`,
      ...(katLastMod ? { lastModified: katLastMod } : {}),
      changeFrequency: 'weekly',
      priority: 0.7,
    }
  })

  // 3. Halaman artikel panduan pilar edukasi (D1 `artikel` table)
  const halamanArtikel: MetadataRoute.Sitemap = safeList.map((artikel) => {
    const articleDate = parseIsoDateOnly(artikel.diperbarui) || parseIsoDateOnly(artikel.tanggal)
    return {
      url: `${SITE_URL}/artikel/${artikel.slug}`,
      ...(articleDate ? { lastModified: articleDate } : {}),
      changeFrequency: 'weekly',
      priority: 0.8,
    }
  })

  return [...halamanStatis, ...halamanKategori, ...halamanArtikel]
}
