// app/admin/(dashboard)/artikel/page.tsx
'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import Link from 'next/link'
import {
  FileText,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Edit2,
  Image as ImageIcon,
  Calendar,
  Eye,
  Plus,
  User,
} from 'lucide-react'
import { AdminImageGenerator } from '@/components/admin/AdminImageGenerator'

interface ArtikelItem {
  slug: string
  judul: string
  ringkasan: string
  gambar: string
  kategori: string
  penulis: string
  tanggal: string
  status: string
  waktuBaca?: number
}

interface ArticlesApiResponse {
  success?: boolean
  data?: ArtikelItem[]
  total?: number
}

type StatusFilter = 'semua' | 'published' | 'draft'

const LIMIT = 20

export default function AdminArtikelPage() {
  const [allArtikel, setAllArtikel] = useState<ArtikelItem[]>([])
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [filterKategori, setFilterKategori] = useState('')
  const [filterStatus, setFilterStatus] = useState<StatusFilter>('semua')
  const [loading, setLoading] = useState(true)

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/articles?limit=500')
      const data = (await res.json()) as ArticlesApiResponse

      if (data.data) {
        setAllArtikel(data.data)
      }
    } catch (err: unknown) {
      console.error('Gagal memuat artikel:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const kategoriList = useMemo(() => {
    const cats = Array.from(new Set(allArtikel.map((a) => a.kategori).filter(Boolean)))
    return cats.sort()
  }, [allArtikel])

  const counts = useMemo(() => {
    const published = allArtikel.filter((a) => a.status === 'published').length
    const draft = allArtikel.filter((a) => a.status !== 'published').length
    return { semua: allArtikel.length, published, draft }
  }, [allArtikel])

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase()
    return allArtikel.filter((a) => {
      if (filterStatus === 'published' && a.status !== 'published') return false
      if (filterStatus === 'draft' && a.status === 'published') return false
      if (filterKategori && a.kategori !== filterKategori) return false
      if (q && !a.judul.toLowerCase().includes(q) && !a.slug.toLowerCase().includes(q)) return false
      return true
    })
  }, [allArtikel, filterStatus, filterKategori, search])

  const total = filteredList.length
  const totalPages = Math.max(1, Math.ceil(total / LIMIT))
  const safePage = Math.min(page, totalPages - 1)
  const artikelList = filteredList.slice(safePage * LIMIT, (safePage + 1) * LIMIT)

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-white flex items-center gap-3">
            <FileText className="h-6 w-6 text-aqua-glow" />
            Semua Artikel
          </h1>
          <p className="text-white/50 text-sm mt-1">
            {loading ? 'Memuat...' : `${total} artikel ditampilkan (${counts.published} published · ${counts.draft} draft)`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/artikel/baru"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg gradient-aqua text-white shadow-glow hover:opacity-90 transition-opacity text-sm font-bold"
          >
            <Plus className="h-4 w-4" />
            + Tulis Artikel Manual
          </Link>
          <button
            type="button"
            onClick={() => { setPage(0); fetchData() }}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white/70 hover:bg-white/10 hover:text-white transition-all text-sm font-semibold disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filter Status Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: 'semua', label: 'Semua', count: counts.semua },
            { key: 'published', label: 'Published', count: counts.published },
            { key: 'draft', label: 'Draft', count: counts.draft },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setFilterStatus(tab.key)
              setPage(0)
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
              filterStatus === tab.key
                ? 'bg-aqua-glow/20 border-aqua-glow/40 text-aqua-glow'
                : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10 hover:text-white'
            }`}
          >
            <span>{tab.label}</span>
            <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] font-mono">
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/30" />
          <input
            type="text"
            placeholder="Cari judul atau slug artikel..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(0)
            }}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white/5 border border-white/10 text-white text-sm placeholder:text-white/30 focus:outline-none focus:border-aqua-glow/50 transition-colors"
          />
        </div>
        <select
          value={filterKategori}
          onChange={(e) => {
            setFilterKategori(e.target.value)
            setPage(0)
          }}
          className="sm:w-56 px-3.5 py-2.5 rounded-lg bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-aqua-glow/50 transition-colors"
        >
          <option value="" className="bg-navy-deep text-white">Semua Kategori</option>
          {kategoriList.map((kat) => (
            <option key={kat} value={kat} className="bg-navy-deep text-white">{kat}</option>
          ))}
        </select>
      </div>

      {/* Artikel List */}
      <div className="space-y-3">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <RefreshCw className="h-6 w-6 text-aqua-glow animate-spin" />
          </div>
        ) : artikelList.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-white/40">
            <FileText className="h-12 w-12 mb-3" />
            <p className="font-semibold">Tidak ada artikel ditemukan</p>
          </div>
        ) : (
          artikelList.map((artikel) => (
            <div
              key={artikel.slug}
              className="rounded-xl border border-white/10 bg-white/5 backdrop-blur-xl p-4 hover:border-aqua-glow/30 hover:bg-white/[0.07] transition-all"
            >
              <div className="flex gap-4">
                {/* Thumbnail */}
                {artikel.gambar && (
                  <div className="relative w-20 h-20 md:w-28 md:h-20 rounded-lg overflow-hidden bg-white/5 flex-shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={artikel.gambar}
                      alt={artikel.judul}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </div>
                )}

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-white truncate">
                        {artikel.judul}
                      </h3>
                      <p className="text-xs text-white/40 mt-1 line-clamp-1">
                        {artikel.ringkasan}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <AdminImageGenerator slug={artikel.slug} onSuccess={fetchData} />
                      <Link
                        href={`/admin/artikel/${artikel.slug}`}
                        className="flex-shrink-0 p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-aqua-glow transition-colors"
                        title="Edit Artikel"
                      >
                        <Edit2 className="h-4 w-4" />
                      </Link>
                      {artikel.status === 'published' && (
                        <Link
                          href={`/artikel/${artikel.slug}`}
                          target="_blank"
                          className="flex-shrink-0 p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-aqua-glow transition-colors"
                          title="Lihat artikel live"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Link>
                      )}
                    </div>
                  </div>

                  {/* Meta */}
                  <div className="flex items-center gap-3 mt-2.5 flex-wrap">
                    <span className="inline-flex items-center rounded-full bg-aqua-glow/10 px-2 py-0.5 text-[10px] font-bold text-aqua-glow">
                      {artikel.kategori}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-white/50">
                      <User className="h-3 w-3" />
                      {artikel.penulis}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-white/40">
                      <Calendar className="h-3 w-3" />
                      {artikel.tanggal}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-white/40">
                      <Eye className="h-3 w-3" />
                      {(artikel.waktuBaca ?? 1)} mnt baca
                    </span>
                    {artikel.gambar && artikel.gambar !== '/images/og-default.png' && (
                      <span className="flex items-center gap-1 text-[11px] text-emerald-400/70">
                        <ImageIcon className="h-3 w-3" />
                        {artikel.gambar.includes('res.cloudinary.com') ? 'Cloudinary' : 'gambar'}
                      </span>
                    )}
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      artikel.status === 'published'
                        ? 'bg-emerald-400/10 text-emerald-400'
                        : 'bg-amber-400/10 text-amber-400'
                    }`}>
                      {artikel.status === 'published' ? 'Published' : 'Draft'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-white/40">
            {total} artikel · Halaman {safePage + 1} dari {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={safePage === 0}
              className="p-2 rounded-lg bg-white/5 border border-white/10 text-white/50 hover:bg-white/10 disabled:opacity-30 transition-all"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={safePage >= totalPages - 1}
              className="p-2 rounded-lg bg-white/5 border border-white/10 text-white/50 hover:bg-white/10 disabled:opacity-30 transition-all"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
