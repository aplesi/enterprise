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
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Send,
  Archive,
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
  const [confirmDeleteSlug, setConfirmDeleteSlug] = useState<string | null>(null)
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null)
  const [togglingStatusSlug, setTogglingStatusSlug] = useState<string | null>(null)
  const [actionNotice, setActionNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const handleToggleStatus = useCallback(async (artikel: ArtikelItem) => {
    const nextStatus: 'published' | 'draft' = artikel.status === 'published' ? 'draft' : 'published'
    setTogglingStatusSlug(artikel.slug)
    setActionNotice(null)
    try {
      const res = await fetch(`/api/admin/artikel/${encodeURIComponent(artikel.slug)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      })
      const data = (await res.json()) as { success?: boolean; error?: string }
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal memperbarui status artikel')
      }
      setAllArtikel((prev) =>
        prev.map((item) => (item.slug === artikel.slug ? { ...item, status: nextStatus } : item))
      )
      setActionNotice({
        type: 'success',
        text:
          nextStatus === 'published'
            ? `Artikel "${artikel.judul}" berhasil dipublikasikan ke situs live.`
            : `Artikel "${artikel.judul}" berhasil diubah ke status Draft.`,
      })
    } catch (err: unknown) {
      setActionNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Terjadi kesalahan saat mengubah status artikel',
      })
    } finally {
      setTogglingStatusSlug(null)
    }
  }, [])

  const handleDelete = useCallback(async (slug: string, judul: string) => {
    setDeletingSlug(slug)
    setActionNotice(null)
    try {
      const res = await fetch(`/api/admin/artikel/${encodeURIComponent(slug)}`, {
        method: 'DELETE',
      })
      const data = (await res.json()) as { success?: boolean; error?: string }
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal menghapus artikel')
      }
      setAllArtikel((prev) => prev.filter((item) => item.slug !== slug))
      setConfirmDeleteSlug(null)
      setActionNotice({
        type: 'success',
        text: `Artikel "${judul}" berhasil dihapus dari database D1.`,
      })
    } catch (err: unknown) {
      setActionNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Terjadi kesalahan saat menghapus artikel',
      })
    } finally {
      setDeletingSlug(null)
    }
  }, [])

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
    <div className="max-w-6xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--admin-text)] flex items-center gap-2.5">
            <FileText className="h-6 w-6 text-[var(--admin-accent-text)]" />
            Semua Artikel
          </h1>
          <p className="text-sm text-[var(--admin-text-secondary)] mt-1">
            {loading
              ? 'Memuat daftar artikel...'
              : `${total} artikel ditampilkan · ${counts.published} published · ${counts.draft} draft`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setPage(0)
              fetchData()
            }}
            disabled={loading}
            className="admin-btn-secondary inline-flex items-center gap-2 px-3.5 py-2 text-sm disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            href="/admin/artikel/baru"
            className="admin-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm"
          >
            <Plus className="h-4 w-4" />
            Tulis Artikel Manual
          </Link>
        </div>
      </div>

      {/* Notifikasi Aksi */}
      {actionNotice && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-sm ${
            actionNotice.type === 'success'
              ? 'border-[var(--admin-accent)] bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]'
              : 'border-[var(--admin-danger)] bg-[var(--admin-danger-soft)] text-[var(--admin-danger)]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {actionNotice.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span className="truncate">{actionNotice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-xs font-semibold underline shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="admin-card p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'semua', label: 'Semua', count: counts.semua },
              { key: 'published', label: 'Published', count: counts.published },
              { key: 'draft', label: 'Draft', count: counts.draft },
            ] as const
          ).map((tab) => {
            const active = filterStatus === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setFilterStatus(tab.key)
                  setPage(0)
                }}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[var(--admin-accent-soft)] border-[var(--admin-accent)] text-[var(--admin-accent-text)]'
                    : 'bg-[var(--admin-surface)] border-[var(--admin-border)] text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-text)]'
                }`}
              >
                <span>{tab.label}</span>
                <span className="rounded-full bg-[var(--admin-surface-muted)] px-1.5 py-0.5 text-[11px] font-mono text-[var(--admin-text-secondary)]">
                  {tab.count}
                </span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--admin-text-muted)]" />
            <input
              type="text"
              placeholder="Cari judul atau slug artikel..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(0)
              }}
              className="admin-input w-full pl-9 text-sm"
            />
          </div>
          <select
            value={filterKategori}
            onChange={(e) => {
              setFilterKategori(e.target.value)
              setPage(0)
            }}
            className="admin-input sm:w-56 text-sm"
          >
            <option value="">Semua Kategori</option>
            {kategoriList.map((kat) => (
              <option key={kat} value={kat}>
                {kat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Daftar Artikel */}
      <div className="admin-card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-[var(--admin-text-muted)] gap-2 text-sm">
            <RefreshCw className="h-5 w-5 animate-spin text-[var(--admin-accent)]" />
            <span>Memuat artikel...</span>
          </div>
        ) : artikelList.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-[var(--admin-text-muted)]">
            <FileText className="h-10 w-10 mb-3 opacity-60" />
            <p className="text-sm font-semibold text-[var(--admin-text)]">Tidak ada artikel ditemukan</p>
            <p className="text-xs mt-1">Coba ubah filter status, kategori, atau kata kunci pencarian.</p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--admin-border)]">
            {artikelList.map((artikel) => {
              const isPublished = artikel.status === 'published'
              return (
                <div
                  key={artikel.slug}
                  className="p-4 flex flex-col sm:flex-row gap-4 hover:bg-[var(--admin-surface-hover)] transition-colors"
                >
                  {/* Thumbnail */}
                  <div className="w-full sm:w-32 h-36 sm:h-20 rounded-lg overflow-hidden bg-[var(--admin-surface-muted)] border border-[var(--admin-border)] flex-shrink-0">
                    {artikel.gambar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={artikel.gambar}
                        alt={artikel.judul}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[var(--admin-text-muted)]">
                        <ImageIcon className="h-5 w-5" />
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/admin/artikel/${artikel.slug}`}
                          className="text-sm font-semibold text-[var(--admin-text)] hover:text-[var(--admin-accent-text)] line-clamp-1 transition-colors"
                        >
                          {artikel.judul}
                        </Link>
                        {artikel.ringkasan && (
                          <p className="text-xs text-[var(--admin-text-secondary)] mt-1 line-clamp-1">
                            {artikel.ringkasan}
                          </p>
                        )}
                      </div>

                      {/* Aksi */}
                      <div className="flex items-center gap-1 shrink-0">
                        {confirmDeleteSlug === artikel.slug ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDelete(artikel.slug, artikel.judul)}
                              disabled={deletingSlug === artikel.slug}
                              className="admin-btn-danger inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                            >
                              {deletingSlug === artikel.slug ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                              {deletingSlug === artikel.slug ? 'Menghapus...' : 'Ya, Hapus'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSlug(null)}
                              disabled={deletingSlug === artikel.slug}
                              className="admin-btn-secondary px-2.5 py-1.5 text-xs font-medium disabled:opacity-50"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(artikel)}
                              disabled={togglingStatusSlug === artikel.slug}
                              className={
                                isPublished
                                  ? 'admin-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium disabled:opacity-50'
                                  : 'admin-btn-primary inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50'
                              }
                              title={isPublished ? 'Ubah ke Draft' : 'Publikasikan artikel sekarang'}
                            >
                              {togglingStatusSlug === artikel.slug ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : isPublished ? (
                                <Archive className="h-3.5 w-3.5" />
                              ) : (
                                <Send className="h-3.5 w-3.5" />
                              )}
                              <span>{isPublished ? 'Jadikan Draft' : 'Publish'}</span>
                            </button>
                            <AdminImageGenerator slug={artikel.slug} onSuccess={fetchData} />
                            <Link
                              href={`/admin/artikel/${artikel.slug}`}
                              className="p-2 rounded-lg text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-muted)] hover:text-[var(--admin-text)] transition-colors"
                              title="Edit Artikel"
                            >
                              <Edit2 className="h-4 w-4" />
                            </Link>
                            {isPublished && (
                              <Link
                                href={`/artikel/${artikel.slug}`}
                                target="_blank"
                                className="p-2 rounded-lg text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-muted)] hover:text-[var(--admin-accent-text)] transition-colors"
                                title="Lihat artikel live"
                              >
                                <ExternalLink className="h-4 w-4" />
                              </Link>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSlug(artikel.slug)}
                              className="p-2 rounded-lg text-[var(--admin-text-secondary)] hover:bg-[var(--admin-danger-soft)] hover:text-[var(--admin-danger)] transition-colors"
                              title="Hapus Artikel"
                              aria-label={`Hapus artikel ${artikel.judul}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Metadata */}
                    <div className="flex items-center gap-3 mt-3 flex-wrap">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isPublished
                            ? 'bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]'
                            : 'bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)]'
                        }`}
                      >
                        {isPublished ? 'Published' : 'Draft'}
                      </span>
                      <span className="inline-flex items-center rounded-full bg-[var(--admin-info-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--admin-info-text)]">
                        {artikel.kategori}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-[var(--admin-text-secondary)]">
                        <User className="h-3.5 w-3.5 text-[var(--admin-text-muted)]" />
                        {artikel.penulis}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-[var(--admin-text-muted)]">
                        <Calendar className="h-3.5 w-3.5" />
                        {artikel.tanggal}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-[var(--admin-text-muted)]">
                        <Eye className="h-3.5 w-3.5" />
                        {artikel.waktuBaca ?? 1} mnt
                      </span>
                      {artikel.gambar && artikel.gambar !== '/images/og-default.png' && (
                        <span className="inline-flex items-center gap-1 text-xs text-[var(--admin-accent-text)]">
                          <ImageIcon className="h-3.5 w-3.5" />
                          {artikel.gambar.includes('res.cloudinary.com') ? 'Cloudinary' : 'Lokal'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-1">
          <span className="text-xs text-[var(--admin-text-muted)]">
            Menampilkan {safePage * LIMIT + 1}–{Math.min((safePage + 1) * LIMIT, total)} dari {total} artikel · Halaman {safePage + 1} dari {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={safePage === 0}
              className="admin-btn-secondary p-2 disabled:opacity-40"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={safePage >= totalPages - 1}
              className="admin-btn-secondary p-2 disabled:opacity-40"
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
