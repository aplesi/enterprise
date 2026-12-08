// app/api/admin/artikel/[slug]/image/route.ts
// Generate ulang gambar artikel via AI -> upload ke Cloudinary -> update D1 (0 panggilan GitHub).

import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { generateGambarDanSimpan } from '@/lib/ai/cloudflare-image'
import { getArtikelBySlug, updateArtikel } from '@/lib/db/artikel'

interface RegenerateImageBody {
  prompt?: string
}

function safeRevalidate(paths: string[]): void {
  for (const p of paths) {
    try {
      revalidatePath(p)
    } catch {
      // Abaikan bila dipanggil di luar Next.js request context
    }
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params
    let body: RegenerateImageBody
    try {
      body = (await request.json()) as RegenerateImageBody
    } catch {
      return NextResponse.json(
        { success: false, error: 'Format JSON permintaan tidak valid' },
        { status: 400 }
      )
    }
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : ''

    if (!prompt) {
      return NextResponse.json(
        { success: false, error: 'Prompt gambar tidak boleh kosong' },
        { status: 400 }
      )
    }

    // 1. Dapatkan data artikel saat ini (termasuk draft untuk admin)
    const artikel = await getArtikelBySlug(slug, { includeDrafts: true })
    if (!artikel) {
      return NextResponse.json(
        { success: false, error: 'Artikel tidak ditemukan' },
        { status: 404 }
      )
    }

    // 2. Generate gambar via AI & upload langsung ke Cloudinary
    const gambarUrl = await generateGambarDanSimpan(prompt, slug, {
      judul: artikel.judul,
      kategori: artikel.kategori,
    })
    if (!gambarUrl) {
      throw new Error('Gagal melakukan generate gambar')
    }

    // 3. Update kolom gambar langsung di Cloudflare D1
    const dbUpdated = await updateArtikel(slug, {
      gambar: gambarUrl,
      diperbarui: new Date().toISOString().split('T')[0],
    })
    if (!dbUpdated) {
      throw new Error('Gagal update gambar di database D1')
    }

    // 4. Purge cache halaman terkait
    safeRevalidate([`/artikel/${slug}`, '/artikel', '/'])

    return NextResponse.json({
      success: true,
      data: { gambarUrl },
    })
  } catch (error: unknown) {
    console.error('Error in API /api/admin/artikel/[slug]/image:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Terjadi kesalahan internal server',
      },
      { status: 500 }
    )
  }
}
