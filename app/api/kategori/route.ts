// app/api/kategori/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { kvGet, kvSet } from '@/lib/cloudflare/kv'
import { query } from '@/lib/db/d1'
import { KATEGORI_LIST } from '@/config/kategori'

interface KategoriItem {
  id: string
  nama: string
  slug: string
  deskripsi: string
  icon: string
  warna: string
  jumlahArtikel: number
  aktif: boolean
}

const DEFAULT_WARNA_BY_SLUG: Record<string, string> = {
  pembenihan: 'aqua',
  pakan: 'aqua',
  penyakit: 'red',
  kolam: 'accent',
  panen: 'amber',
  bisnis: 'amber',
  tips: 'gray',
}

function getDefaultKategori(): KategoriItem[] {
  return KATEGORI_LIST.map((k, idx) => ({
    id: String(idx + 1),
    nama: k.nama,
    slug: k.slug,
    deskripsi: k.deskripsi,
    icon: 'folder',
    warna: DEFAULT_WARNA_BY_SLUG[k.slug] || 'aqua',
    jumlahArtikel: 0,
    aktif: true,
  }))
}

export async function GET() {
  try {
    const rawKv = await kvGet('aplesi_kategori')
    let list: KategoriItem[] = getDefaultKategori()

    if (rawKv) {
      try {
        const parsed = JSON.parse(rawKv) as unknown
        if (Array.isArray(parsed) && parsed.length > 0) {
          list = parsed as KategoriItem[]
        }
      } catch {
        // Abaikan JSON KV rusak dan pakai daftar default
      }
    }

    const countByName = new Map<string, number>()
    try {
      const { results } = await query<{ kategori: string; total: number }>(
        `SELECT kategori, COUNT(*) as total FROM artikel WHERE status = 'published' GROUP BY kategori`
      )
      for (const row of results) {
        if (typeof row.kategori === 'string') {
          const key = row.kategori.trim().toLowerCase()
          const prev = countByName.get(key) || 0
          countByName.set(key, prev + (Number(row.total) || 0))
        }
      }
    } catch {
      // Fallback aman bila D1 sedang tidak tersedia
    }

    const enriched: KategoriItem[] = list.map((kat) => ({
      ...kat,
      jumlahArtikel: countByName.get((kat.nama || '').trim().toLowerCase()) || 0,
    }))

    return NextResponse.json({ success: true, data: enriched })
  } catch {
    return NextResponse.json({ success: false, error: 'Gagal mengambil kategori' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as unknown
    if (!Array.isArray(body)) {
      return NextResponse.json(
        { success: false, error: 'Format daftar kategori tidak valid' },
        { status: 400 }
      )
    }
    await kvSet('aplesi_kategori', JSON.stringify(body))
    return NextResponse.json({ success: true, message: 'Kategori berhasil disimpan' })
  } catch {
    return NextResponse.json({ success: false, error: 'Gagal menyimpan kategori' }, { status: 500 })
  }
}
