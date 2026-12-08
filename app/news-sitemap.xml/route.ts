// app/news-sitemap.xml/route.ts
// Dedicated Google News XML Sitemap — Standar Resmi Google Search Central
// Ketat hanya menyertakan artikel terbit dalam 48 jam terakhir (syarat resmi Google News Sitemap).
// Jika tidak ada artikel dalam 48 jam terakhir, mengembalikan <urlset> kosong yang valid.

import { NextResponse } from 'next/server'
import { query } from '@/lib/db/d1'

export const revalidate = 1800 // Revalidate setiap 30 menit

const SITE_URL = 'https://aplesi.my.id'
const PUBLICATION_NAME = 'APLESI'
const LANGUAGE = 'id'
const MAX_AGE_MS = 48 * 60 * 60 * 1000 // 48 jam

function escapeXml(unsafe: string): string {
  if (!unsafe) return ''
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function parseValidDate(dateStr?: string): Date | null {
  if (!dateStr) return null
  const d = new Date(dateStr)
  return isNaN(d.getTime()) ? null : d
}

export async function GET() {
  try {
    const { results: recentArtikel } = await query<{
      slug: string
      judul: string
      tanggal: string
    }>(
      `SELECT slug, judul, tanggal FROM artikel WHERE status = 'published' ORDER BY tanggal DESC LIMIT 25`
    ).catch((err: unknown) => {
      console.warn('[NewsSitemap] Gagal mengambil artikel dari D1:', err)
      return { results: [] }
    })

    const now = Date.now()
    const entries = recentArtikel
      .map((a) => {
        const pubDate = parseValidDate(a.tanggal)
        if (!pubDate) return null
        const ageMs = now - pubDate.getTime()
        if (ageMs < 0 || ageMs > MAX_AGE_MS) return null
        return {
          loc: `${SITE_URL}/artikel/${a.slug}`,
          title: a.judul,
          date: pubDate.toISOString(),
        }
      })
      .filter((item): item is { loc: string; title: string; date: string } => item !== null)

    const body = entries
      .map(
        (item) => `  <url>
    <loc>${item.loc}</loc>
    <news:news>
      <news:publication>
        <news:name>${escapeXml(PUBLICATION_NAME)}</news:name>
        <news:language>${LANGUAGE}</news:language>
      </news:publication>
      <news:publication_date>${item.date}</news:publication_date>
      <news:title>${escapeXml(item.title)}</news:title>
    </news:news>
  </url>`
      )
      .join('\n')

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">${body ? `\n${body}\n` : ''}</urlset>`

    return new Response(xml, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=1800, s-maxage=1800, stale-while-revalidate=86400',
      },
    })
  } catch (err: unknown) {
    console.error('[NewsSitemap] Error generating XML:', err)
    return new NextResponse('Gagal membuat news sitemap', { status: 500 })
  }
}
