import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as kvModule from '@/lib/cloudflare/kv'
import * as d1Module from '@/lib/db/d1'
import { GET as getKategori } from '@/app/api/kategori/route'
import { GET as getTags } from '@/app/api/kategori/tags/route'

describe('Admin Kategori & Tag API live D1 aggregation', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('GET /api/kategori mengisi jumlahArtikel aktual dari D1 pada daftar kategori default atau KV', async () => {
    vi.spyOn(kvModule, 'kvGet').mockResolvedValueOnce(null)
    vi.spyOn(d1Module, 'query').mockResolvedValueOnce({
      results: [
        { kategori: 'Pembenihan', total: 34 },
        { kategori: 'Pakan', total: 16 },
        { kategori: 'bisnis & pemasaran', total: 9 },
      ],
      success: true,
    })

    const res = await getKategori()
    const json = (await res.json()) as {
      success: boolean
      data: Array<{ nama: string; slug: string; jumlahArtikel: number }>
    }

    expect(json.success).toBe(true)
    expect(json.data.find((k) => k.slug === 'pembenihan')?.jumlahArtikel).toBe(34)
    expect(json.data.find((k) => k.slug === 'pakan')?.jumlahArtikel).toBe(16)
    expect(json.data.find((k) => k.slug === 'bisnis')?.jumlahArtikel).toBe(9)
    expect(json.data.find((k) => k.slug === 'tips')?.jumlahArtikel).toBe(0)
  })

  it('GET /api/kategori/tags menggabungkan tag manual KV dan tag artikel D1 beserta jumlahnya', async () => {
    vi.spyOn(kvModule, 'kvGet').mockResolvedValueOnce(
      JSON.stringify([{ id: 'm1', nama: 'Tag Manual', slug: 'tag-manual', jumlahArtikel: 0 }])
    )
    vi.spyOn(d1Module, 'query').mockResolvedValueOnce({
      results: [
        { tags: JSON.stringify(['ikan lele', 'bioflok', 'Ikan Lele']) },
        { tags: JSON.stringify(['bioflok', 'pakan alami']) },
        { tags: 'json-rusak' },
      ],
      success: true,
    })

    const res = await getTags()
    const json = (await res.json()) as {
      success: boolean
      data: Array<{ nama: string; slug: string; jumlahArtikel: number }>
    }

    expect(json.success).toBe(true)
    expect(json.data[0].nama.toLowerCase()).toBe('bioflok')
    expect(json.data[0].jumlahArtikel).toBe(2)
    expect(json.data.find((t) => t.slug === 'ikan-lele')?.jumlahArtikel).toBe(1)
    expect(json.data.find((t) => t.slug === 'pakan-alami')?.jumlahArtikel).toBe(1)
    expect(json.data.find((t) => t.slug === 'tag-manual')?.jumlahArtikel).toBe(0)
  })
})
