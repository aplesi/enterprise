// app/api/admin/artikel/route.ts
// Endpoint CMS D1-First untuk membuat artikel baru langsung ke Cloudflare D1 (0 panggilan GitHub).

import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { generateUniqueSlug, insertArtikel } from '@/lib/db/artikel'
import { renderMarkdown } from '@/lib/markdown'
import { sanitizeLatexMath } from '@/lib/ai/skills/article-writer-skill'
import { truncateAtWordBoundary } from '@/lib/ai/groq'
import { getContextualAquacultureFallback } from '@/lib/ai/cloudflare-image'
import { cariKategoriByNama, KATEGORI_LIST } from '@/config/kategori'
import { slugifyPenulis } from '@/config/penulis'
import { notifySearchEngines } from '@/lib/seo/indexer'

interface CreateArtikelBody {
  judul?: string
  slug?: string
  ringkasan?: string
  konten?: string
  kategori?: string
  tags?: string[] | string
  penulis?: string
  gambar?: string
  seoTitle?: string
  seoDesc?: string
  status?: 'draft' | 'published'
}

function slugifyJudul(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

function safeRevalidate(paths: string[]): void {
  for (const p of paths) {
    try {
      revalidatePath(p)
    } catch {
      // Abaikan bila dipanggil di luar Next.js request context (mis. unit test)
    }
  }
}

export async function POST(req: NextRequest) {
  try {
    let body: CreateArtikelBody
    try {
      body = (await req.json()) as CreateArtikelBody
    } catch {
      return NextResponse.json(
        { success: false, error: 'Format JSON permintaan tidak valid' },
        { status: 400 }
      )
    }

    const judul = typeof body.judul === 'string' ? body.judul.trim() : ''
    const kontenRaw = typeof body.konten === 'string' ? body.konten.trim() : ''
    const kategoriRaw = typeof body.kategori === 'string' ? body.kategori.trim() : ''

    if (!judul) {
      return NextResponse.json(
        { success: false, error: 'Judul artikel wajib diisi' },
        { status: 400 }
      )
    }

    if (!kontenRaw) {
      return NextResponse.json(
        { success: false, error: 'Konten artikel wajib diisi' },
        { status: 400 }
      )
    }

    const kategoriInfo = cariKategoriByNama(kategoriRaw)
    if (!kategoriInfo) {
      const daftarValid = KATEGORI_LIST.map((k) => k.nama).join(', ')
      return NextResponse.json(
        {
          success: false,
          error: `Kategori tidak valid. Pilih salah satu: ${daftarValid}`,
        },
        { status: 400 }
      )
    }

    const requestedSlug = typeof body.slug === 'string' && body.slug.trim()
      ? body.slug.trim()
      : slugifyJudul(judul)
    const finalSlug = await generateUniqueSlug(requestedSlug || 'artikel')

    const cleanKonten = sanitizeLatexMath(kontenRaw)
    const plainExcerpt = cleanKonten
      .replace(/[#>*`_\-\[\]()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()

    const ringkasanInput = typeof body.ringkasan === 'string' && body.ringkasan.trim()
      ? body.ringkasan.trim()
      : plainExcerpt
    const cleanRingkasan = truncateAtWordBoundary(ringkasanInput, 160)
    const cleanSeoTitle = truncateAtWordBoundary(
      typeof body.seoTitle === 'string' && body.seoTitle.trim() ? body.seoTitle.trim() : judul,
      60
    )
    const cleanSeoDesc = truncateAtWordBoundary(
      typeof body.seoDesc === 'string' && body.seoDesc.trim() ? body.seoDesc.trim() : cleanRingkasan,
      160
    )

    const tags = Array.isArray(body.tags)
      ? body.tags.map((t) => String(t).trim()).filter(Boolean)
      : typeof body.tags === 'string'
        ? body.tags.split(',').map((t) => t.trim()).filter(Boolean)
        : []

    const penulis = typeof body.penulis === 'string' && body.penulis.trim()
      ? body.penulis.trim()
      : 'Andi'
    const finalStatus: 'draft' | 'published' = body.status === 'published' ? 'published' : 'draft'
    const finalGambar = typeof body.gambar === 'string' && body.gambar.trim()
      ? body.gambar.trim()
      : getContextualAquacultureFallback(finalSlug)

    const wordCount = cleanKonten.split(/\s+/).filter(Boolean).length
    const waktuBaca = Math.max(1, Math.ceil(wordCount / 200))
    const tanggal = new Date().toISOString().split('T')[0]
    const kontenHtml = renderMarkdown(cleanKonten)

    await insertArtikel({
      slug: finalSlug,
      judul,
      ringkasan: cleanRingkasan,
      konten: cleanKonten,
      kontenHtml,
      gambar: finalGambar,
      kategori: kategoriInfo.nama,
      tags,
      penulis,
      tanggal,
      waktuBaca,
      seoTitle: cleanSeoTitle,
      seoDesc: cleanSeoDesc,
      status: finalStatus,
    })

    safeRevalidate([
      '/',
      '/artikel',
      `/artikel/${finalSlug}`,
      `/kategori/${kategoriInfo.slug}`,
      `/penulis/${slugifyPenulis(penulis)}`,
      '/sitemap.xml',
      '/rss.xml',
    ])

    if (finalStatus === 'published') {
      notifySearchEngines(`https://aplesi.my.id/artikel/${finalSlug}`).catch((err: unknown) => {
        console.warn('[Indexer] Gagal trigger ping saat buat artikel manual:', err)
      })
    }

    return NextResponse.json(
      {
        success: true,
        data: { slug: finalSlug, status: finalStatus },
        message:
          finalStatus === 'published'
            ? 'Artikel berhasil diterbitkan langsung ke Cloudflare D1.'
            : 'Draft artikel berhasil disimpan ke Cloudflare D1.',
      },
      { status: 201 }
    )
  } catch (err: unknown) {
    console.error('[AdminArtikelPOST] Gagal membuat artikel:', err)
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Gagal menyimpan artikel ke database',
      },
      { status: 500 }
    )
  }
}
