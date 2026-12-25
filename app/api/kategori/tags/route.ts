// app/api/kategori/tags/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { kvGet, kvSet } from '@/lib/cloudflare/kv'
import { query } from '@/lib/db/d1'
import { slugify } from '@/lib/utils'

interface TagItem {
  id: string
  nama: string
  slug: string
  jumlahArtikel: number
}

export async function GET() {
  try {
    const tagMap = new Map<string, TagItem>()

    // 1. Muat tag manual yang sudah tersimpan di KV (bila ada)
    const rawKv = await kvGet('aplesi_tags')
    if (rawKv) {
      try {
        const parsed = JSON.parse(rawKv) as unknown
        if (Array.isArray(parsed)) {
          for (const item of parsed as TagItem[]) {
            if (!item || typeof item.nama !== 'string') continue
            const nama = item.nama.trim()
            if (!nama) continue
            const key = nama.toLowerCase()
            if (!tagMap.has(key)) {
              tagMap.set(key, {
                id: item.id || `kv-${slugify(nama)}`,
                nama,
                slug: item.slug || slugify(nama),
                jumlahArtikel: 0,
              })
            }
          }
        }
      } catch {
        // Abaikan JSON KV rusak
      }
    }

    // 2. Hitung tag asli dari seluruh artikel published di Cloudflare D1
    try {
      const { results } = await query<{ tags: string }>(
        `SELECT tags FROM artikel WHERE status = 'published' AND tags IS NOT NULL AND tags != ''`
      )
      for (const row of results) {
        if (typeof row.tags !== 'string') continue
        let parsedTags: unknown
        try {
          parsedTags = JSON.parse(row.tags)
        } catch {
          continue
        }
        if (!Array.isArray(parsedTags)) continue

        // Deduplikasi per artikel agar 1 artikel tidak dihitung dua kali untuk tag yang sama
        const seenInArticle = new Set<string>()
        for (const rawTag of parsedTags) {
          if (typeof rawTag !== 'string') continue
          const nama = rawTag.trim()
          if (!nama) continue
          const key = nama.toLowerCase()
          if (seenInArticle.has(key)) continue
          seenInArticle.add(key)

          const existing = tagMap.get(key)
          if (existing) {
            existing.jumlahArtikel += 1
          } else {
            const slug = slugify(nama)
            tagMap.set(key, {
              id: `d1-${slug || key}`,
              nama,
              slug,
              jumlahArtikel: 1,
            })
          }
        }
      }
    } catch {
      // Fallback aman bila D1 sedang tidak tersedia
    }

    const list = Array.from(tagMap.values()).sort(
      (a, b) => b.jumlahArtikel - a.jumlahArtikel || a.nama.localeCompare(b.nama, 'id')
    )

    return NextResponse.json({ success: true, data: list })
  } catch {
    return NextResponse.json({ success: false, error: 'Gagal mengambil tags' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as unknown
    if (!Array.isArray(body)) {
      return NextResponse.json(
        { success: false, error: 'Format daftar tag tidak valid' },
        { status: 400 }
      )
    }
    await kvSet('aplesi_tags', JSON.stringify(body))
    return NextResponse.json({ success: true, message: 'Tags berhasil disimpan' })
  } catch {
    return NextResponse.json({ success: false, error: 'Gagal menyimpan tags' }, { status: 500 })
  }
}
