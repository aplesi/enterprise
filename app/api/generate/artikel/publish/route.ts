// app/api/generate/artikel/publish/route.ts
// CMS D1-First: simpan hasil generate AI langsung ke Cloudflare D1 (0 panggilan GitHub).
// Default status adalah 'draft' demi keamanan review editorial & kepatuhan Google AdSense.

import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { insertArtikel, generateUniqueSlug } from '@/lib/db/artikel'
import { renderMarkdown } from '@/lib/markdown'
import { getContextualAquacultureFallback } from '@/lib/ai/cloudflare-image'
import { notifySearchEngines } from '@/lib/seo/indexer'
import { sanitizeLatexMath } from '@/lib/ai/skills/article-writer-skill'
import { truncateAtWordBoundary } from '@/lib/ai/groq'
import { cariKategoriByNama, cariKategoriBySlug, KATEGORI_LIST } from '@/config/kategori'
import { slugifyPenulis } from '@/config/penulis'
import type { GenerateArtikelResponse } from '@/types'

interface PublishArtikelRequest {
  artikel: GenerateArtikelResponse
  kategori: string
  penulis?: string
  status?: 'draft' | 'published'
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
    let payload: PublishArtikelRequest
    try {
      payload = (await req.json()) as PublishArtikelRequest
    } catch {
      return NextResponse.json(
        { success: false, error: 'Format JSON permintaan tidak valid' },
        { status: 400 }
      )
    }

    const { artikel, kategori, penulis, status } = payload

    if (!artikel?.judul || !artikel?.slug || !artikel?.konten) {
      return NextResponse.json(
        { success: false, error: 'Data artikel tidak lengkap' },
        { status: 400 }
      )
    }

    const katInfo = cariKategoriByNama(kategori) || cariKategoriBySlug(kategori)
    if (!katInfo) {
      const daftarValid = KATEGORI_LIST.map((k) => k.nama).join(', ')
      return NextResponse.json(
        {
          success: false,
          error: `Kategori tidak valid. Pilih salah satu: ${daftarValid}`,
        },
        { status: 400 }
      )
    }

    const tanggal = new Date().toISOString().split('T')[0]

    // Pastikan slug terjamin 100% unik di Cloudflare D1
    const finalSlug = await generateUniqueSlug(artikel.slug)

    // Sanitasi konten & batasi panjang metadata SEO secara deterministik sebelum disimpan ke D1
    const cleanKonten = sanitizeLatexMath(artikel.konten)
    const cleanRingkasan = truncateAtWordBoundary(artikel.ringkasan || '', 160)
    const cleanSeoTitle = truncateAtWordBoundary(artikel.seoTitle || artikel.judul, 60)
    const cleanSeoDesc = truncateAtWordBoundary(artikel.seoDesc || cleanRingkasan, 160)

    // Hitung reading time: ~200 kata per menit
    const wordCount = cleanKonten ? cleanKonten.split(/\s+/).filter(Boolean).length : 0
    const waktuBaca = Math.max(1, Math.ceil(wordCount / 200))

    const finalImage = artikel.gambarUrl || getContextualAquacultureFallback(finalSlug)
    const finalStatus: 'draft' | 'published' = status === 'published' ? 'published' : 'draft'
    const finalPenulis = typeof penulis === 'string' && penulis.trim() ? penulis.trim() : 'Andi'

    // 1. Simpan 100% ke Cloudflare D1 (tanpa commit GitHub)
    const kontenHtml = renderMarkdown(cleanKonten)
    await insertArtikel({
      slug: finalSlug,
      judul: artikel.judul,
      ringkasan: cleanRingkasan,
      konten: cleanKonten,
      kontenHtml,
      gambar: finalImage,
      kategori: katInfo.nama,
      tags: artikel.tags,
      penulis: finalPenulis,
      tanggal,
      waktuBaca,
      seoTitle: cleanSeoTitle,
      seoDesc: cleanSeoDesc,
      status: finalStatus,
    })

    // 2. Revalidate halaman terkait agar konten langsung segar
    const paths = [
      '/',
      '/artikel',
      `/artikel/${finalSlug}`,
      `/penulis/${slugifyPenulis(finalPenulis)}`,
      '/sitemap.xml',
      '/rss.xml',
      `/kategori/${katInfo.slug}`,
    ]
    safeRevalidate(paths)

    // 3. Ping mesin pencari HANYA bila artikel benar-benar berstatus published
    if (finalStatus === 'published') {
      const liveArticleUrl = `https://aplesi.my.id/artikel/${finalSlug}`
      notifySearchEngines(liveArticleUrl).catch((err: unknown) => {
        console.warn('[Indexer] Gagal trigger ping dari admin publish:', err)
      })
    }

    return NextResponse.json({
      success: true,
      url: `/artikel/${finalSlug}`,
      status: finalStatus,
      message:
        finalStatus === 'published'
          ? 'Artikel berhasil diterbitkan langsung ke database D1!'
          : 'Draft artikel berhasil disimpan ke database D1 (menunggu review redaksi).',
    })
  } catch (err: unknown) {
    console.error('Publish artikel error:', err)
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Gagal menyimpan artikel ke database D1',
      },
      { status: 500 }
    )
  }
}
