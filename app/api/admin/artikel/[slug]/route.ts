// app/api/admin/artikel/[slug]/route.ts
// CMS D1-First: GET, PUT, dan DELETE artikel langsung ke Cloudflare D1 tanpa GitHub/gray-matter.

import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { deleteArtikel, getArtikelBySlug, updateArtikel } from '@/lib/db/artikel'
import type { InsertArtikelData } from '@/lib/db/artikel'
import { renderMarkdown } from '@/lib/markdown'
import { sanitizeLatexMath } from '@/lib/ai/skills/article-writer-skill'
import { truncateAtWordBoundary } from '@/lib/ai/groq'
import { cariKategoriByNama, KATEGORI_LIST } from '@/config/kategori'
import { slugifyPenulis } from '@/config/penulis'

interface UpdateArtikelBody {
  judul?: string
  ringkasan?: string
  konten?: string
  kategori?: string
  tags?: string[] | string
  penulis?: string
  gambar?: string
  seoTitle?: string
  seoDesc?: string
  status?: 'draft' | 'terjadwal' | 'published'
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

// GET: Ambil detail artikel (termasuk draft) untuk form edit admin
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params
    const artikel = await getArtikelBySlug(slug, { includeDrafts: true })

    if (!artikel) {
      return NextResponse.json(
        { success: false, error: 'Artikel tidak ditemukan' },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true, data: artikel })
  } catch (error: unknown) {
    console.error('Error fetching article details:', error)
    return NextResponse.json(
      { success: false, error: 'Gagal memuat detail artikel' },
      { status: 500 }
    )
  }
}

// PUT: Simpan perubahan artikel langsung ke Cloudflare D1 (0 panggilan GitHub)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params
    let body: UpdateArtikelBody
    try {
      body = (await request.json()) as UpdateArtikelBody
    } catch {
      return NextResponse.json(
        { success: false, error: 'Format JSON permintaan tidak valid' },
        { status: 400 }
      )
    }

    const artikelLama = await getArtikelBySlug(slug, { includeDrafts: true })
    if (!artikelLama) {
      return NextResponse.json(
        { success: false, error: 'Artikel tidak ditemukan' },
        { status: 404 }
      )
    }

    const updateData: Partial<InsertArtikelData> = {}
    const pathsToRevalidate = new Set<string>([
      '/',
      '/artikel',
      `/artikel/${slug}`,
      '/sitemap.xml',
      '/rss.xml',
    ])

    if (typeof body.judul === 'string' && body.judul.trim()) {
      updateData.judul = body.judul.trim()
    }

    if (typeof body.ringkasan === 'string') {
      updateData.ringkasan = truncateAtWordBoundary(body.ringkasan.trim(), 160)
    }

    if (typeof body.kategori === 'string' && body.kategori.trim()) {
      const katInfo = cariKategoriByNama(body.kategori.trim())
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
      updateData.kategori = katInfo.nama
      pathsToRevalidate.add(`/kategori/${katInfo.slug}`)
    }

    const katLamaInfo = cariKategoriByNama(artikelLama.kategori)
    if (katLamaInfo) {
      pathsToRevalidate.add(`/kategori/${katLamaInfo.slug}`)
    }

    if (body.tags !== undefined) {
      updateData.tags = Array.isArray(body.tags)
        ? body.tags.map((t) => String(t).trim()).filter(Boolean)
        : String(body.tags)
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
    }

    if (typeof body.penulis === 'string' && body.penulis.trim()) {
      updateData.penulis = body.penulis.trim()
      pathsToRevalidate.add(`/penulis/${slugifyPenulis(updateData.penulis)}`)
    }
    pathsToRevalidate.add(`/penulis/${slugifyPenulis(artikelLama.penulis)}`)

    if (typeof body.gambar === 'string' && body.gambar.trim()) {
      updateData.gambar = body.gambar.trim()
    }

    if (typeof body.seoTitle === 'string') {
      updateData.seoTitle = truncateAtWordBoundary(body.seoTitle.trim(), 60)
    }

    if (typeof body.seoDesc === 'string') {
      updateData.seoDesc = truncateAtWordBoundary(body.seoDesc.trim(), 160)
    }

    if (body.status === 'draft' || body.status === 'published' || body.status === 'terjadwal') {
      updateData.status = body.status
    }

    if (typeof body.konten === 'string') {
      const cleanKonten = sanitizeLatexMath(body.konten)
      const wordCount = cleanKonten.split(/\s+/).filter(Boolean).length
      updateData.konten = cleanKonten
      updateData.kontenHtml = renderMarkdown(cleanKonten)
      updateData.waktuBaca = Math.max(1, Math.ceil(wordCount / 200))
    }

    updateData.diperbarui = new Date().toISOString().split('T')[0]

    const updated = await updateArtikel(slug, updateData)
    if (!updated) {
      return NextResponse.json(
        { success: false, error: 'Gagal memperbarui artikel di database D1' },
        { status: 500 }
      )
    }

    safeRevalidate(Array.from(pathsToRevalidate))

    return NextResponse.json({
      success: true,
      message: 'Artikel berhasil diperbarui langsung di database D1.',
    })
  } catch (error: unknown) {
    console.error('Error updating article:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Gagal memperbarui artikel',
      },
      { status: 500 }
    )
  }
}

// DELETE: Hapus artikel langsung dari Cloudflare D1
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params
    const artikelLama = await getArtikelBySlug(slug, { includeDrafts: true })
    if (!artikelLama) {
      return NextResponse.json(
        { success: false, error: 'Artikel tidak ditemukan' },
        { status: 404 }
      )
    }

    const deleted = await deleteArtikel(slug)
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: 'Gagal menghapus artikel dari database D1' },
        { status: 500 }
      )
    }

    const katInfo = cariKategoriByNama(artikelLama.kategori)
    const paths = [
      '/',
      '/artikel',
      `/artikel/${slug}`,
      `/penulis/${slugifyPenulis(artikelLama.penulis)}`,
      '/sitemap.xml',
      '/rss.xml',
    ]
    if (katInfo) paths.push(`/kategori/${katInfo.slug}`)
    safeRevalidate(paths)

    return NextResponse.json({
      success: true,
      message: 'Artikel berhasil dihapus dari database D1.',
    })
  } catch (error: unknown) {
    console.error('Error deleting article:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Gagal menghapus artikel',
      },
      { status: 500 }
    )
  }
}
