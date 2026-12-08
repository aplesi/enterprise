'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  ShoppingBag,
  Plus,
  Edit,
  Trash2,
  ExternalLink,
  Eye,
  EyeOff,
  Save,
  X,
  Image as ImageIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface ProdukItem {
  id: number
  slug: string
  nama: string
  deskripsi: string
  harga: number
  hargaAsli: number | null
  gambar: string[]
  kategori: string
  platform: string
  urlAfiliasi: string
  rating: number | null
  terjual: number
  aktif: boolean
  createdAt: string
}

const KATEGORI_LIST = [
  'Pakan',
  'Bibit & Induk',
  'Peralatan Kolam',
  'Obat & Suplemen',
  'Buku & Kursus',
  'Lainnya',
]
const PLATFORM_LIST = ['Shopee', 'Tokopedia', 'Bukalapak', 'Blibli', 'Website Sendiri', 'Lainnya']

const FORM_DEFAULT = {
  nama: '',
  deskripsi: '',
  harga: '',
  hargaAsli: '',
  gambarUrl: '',
  kategori: KATEGORI_LIST[0],
  platform: PLATFORM_LIST[0],
  urlAfiliasi: '',
  rating: '',
  terjual: '',
}

function formatRupiah(n: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(n)
}

export default function AdminProdukPage() {
  const [produkList, setProdukList] = useState<ProdukItem[]>([])
  const [loading, setLoading] = useState(true)
  const [modeTambah, setModeTambah] = useState(false)
  const [modeEdit, setModeEdit] = useState<number | null>(null)
  const [form, setForm] = useState(FORM_DEFAULT)
  const [submitting, setSubmitting] = useState(false)
  const [pesan, setPesan] = useState<{ teks: string; tipe: 'sukses' | 'error' } | null>(null)
  const [konfirmasiHapus, setKonfirmasiHapus] = useState<number | null>(null)

  const fetchProduk = useCallback(async () => {
    try {
      const res = await fetch('/api/produk')
      const data = (await res.json()) as { success?: boolean; data?: ProdukItem[] }
      if (data.success && data.data) {
        setProdukList(data.data)
      }
    } catch {
      setPesan({ teks: 'Gagal memuat data produk', tipe: 'error' })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void fetchProduk()
  }, [fetchProduk])

  function tampilPesan(teks: string, tipe: 'sukses' | 'error') {
    setPesan({ teks, tipe })
    setTimeout(() => setPesan(null), 4000)
  }

  function mulaiEdit(p: ProdukItem) {
    setModeEdit(p.id)
    setModeTambah(false)
    setForm({
      nama: p.nama,
      deskripsi: p.deskripsi,
      harga: String(p.harga),
      hargaAsli: p.hargaAsli ? String(p.hargaAsli) : '',
      gambarUrl: p.gambar[0] || '',
      kategori: p.kategori,
      platform: p.platform,
      urlAfiliasi: p.urlAfiliasi,
      rating: p.rating ? String(p.rating) : '',
      terjual: String(p.terjual),
    })
  }

  function batal() {
    setModeTambah(false)
    setModeEdit(null)
    setForm(FORM_DEFAULT)
  }

  async function simpan() {
    if (!form.nama || !form.urlAfiliasi) {
      tampilPesan('Nama produk dan URL afiliasi wajib diisi', 'error')
      return
    }
    setSubmitting(true)
    try {
      const payload = {
        nama: form.nama,
        deskripsi: form.deskripsi,
        harga: Number(form.harga) || 0,
        hargaAsli: form.hargaAsli ? Number(form.hargaAsli) : null,
        gambar: form.gambarUrl ? [form.gambarUrl] : [],
        kategori: form.kategori,
        platform: form.platform,
        urlAfiliasi: form.urlAfiliasi,
        rating: form.rating ? Number(form.rating) : null,
        terjual: form.terjual ? Number(form.terjual) : 0,
      }

      if (modeEdit) {
        await fetch('/api/produk', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: modeEdit, ...payload }),
        })
        tampilPesan('Produk berhasil diperbarui', 'sukses')
      } else {
        await fetch('/api/produk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        tampilPesan(`Produk "${form.nama}" berhasil ditambahkan`, 'sukses')
      }

      batal()
      await fetchProduk()
    } catch {
      tampilPesan('Gagal menyimpan produk', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  async function hapus(id: number) {
    try {
      await fetch(`/api/produk?id=${id}`, { method: 'DELETE' })
      tampilPesan('Produk berhasil dihapus', 'sukses')
      setKonfirmasiHapus(null)
      await fetchProduk()
    } catch {
      tampilPesan('Gagal menghapus produk', 'error')
    }
  }

  async function toggleAktif(p: ProdukItem) {
    try {
      await fetch('/api/produk', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: p.id, aktif: !p.aktif }),
      })
      await fetchProduk()
    } catch {
      tampilPesan('Gagal mengubah status produk', 'error')
    }
  }

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--admin-text)] flex items-center gap-2.5">
            <ShoppingBag className="h-6 w-6 text-[var(--admin-accent)]" />
            Manajemen Produk
          </h1>
          <p className="text-sm text-[var(--admin-text-secondary)] mt-1">
            Kelola produk afiliasi yang ditampilkan di website
          </p>
        </div>
        {!modeTambah && !modeEdit && (
          <button
            type="button"
            onClick={() => {
              setModeTambah(true)
              setForm(FORM_DEFAULT)
            }}
            className="admin-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm"
          >
            <Plus className="h-4 w-4" />
            Tambah Produk
          </button>
        )}
      </div>

      {/* Pesan */}
      {pesan && (
        <div
          className={cn(
            'p-4 rounded-xl border text-sm font-medium',
            pesan.tipe === 'sukses'
              ? 'bg-[var(--admin-accent-soft)] border-[var(--admin-accent)]/30 text-[var(--admin-accent-text)]'
              : 'bg-[var(--admin-danger-soft)] border-[var(--admin-danger)]/30 text-[var(--admin-danger)]'
          )}
        >
          {pesan.teks}
        </div>
      )}

      {/* Panel Tambah / Edit */}
      {(modeTambah || modeEdit) && (
        <div className="admin-card p-6 space-y-4">
          <h2 className="text-base font-semibold text-[var(--admin-text)]">
            {modeEdit ? 'Edit Produk' : 'Tambah Produk Baru'}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-1.5">
                URL Afiliasi Shopee *
              </label>
              <input
                type="url"
                value={form.urlAfiliasi}
                onChange={(e) => setForm({ ...form, urlAfiliasi: e.target.value })}
                placeholder="https://s.shopee.co.id/AKYyISBZop"
                className="admin-input w-full text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-1.5">
                Nama Produk *
              </label>
              <input
                type="text"
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                placeholder="Pakan Ikan HiPro-Vite 781"
                className="admin-input w-full text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-1.5">
                Harga (Rp)
              </label>
              <input
                type="number"
                value={form.harga}
                onChange={(e) => setForm({ ...form, harga: e.target.value })}
                placeholder="150000"
                className="admin-input w-full text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-1.5">
                Harga Asli (sebelum diskon)
              </label>
              <input
                type="number"
                value={form.hargaAsli}
                onChange={(e) => setForm({ ...form, hargaAsli: e.target.value })}
                placeholder="200000"
                className="admin-input w-full text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-1.5">
                Kategori
              </label>
              <select
                value={form.kategori}
                onChange={(e) => setForm({ ...form, kategori: e.target.value })}
                className="admin-input w-full text-sm"
              >
                {KATEGORI_LIST.map((k) => (
                  <option
                    key={k}
                    value={k}
                    className="bg-[var(--admin-surface)] text-[var(--admin-text)]"
                  >
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-1.5">
                Platform
              </label>
              <select
                value={form.platform}
                onChange={(e) => setForm({ ...form, platform: e.target.value })}
                className="admin-input w-full text-sm"
              >
                {PLATFORM_LIST.map((p) => (
                  <option
                    key={p}
                    value={p}
                    className="bg-[var(--admin-surface)] text-[var(--admin-text)]"
                  >
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-1.5">
                Rating (0-5)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="5"
                value={form.rating}
                onChange={(e) => setForm({ ...form, rating: e.target.value })}
                placeholder="4.8"
                className="admin-input w-full text-sm"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-1.5">
                URL Gambar Produk
              </label>
              <input
                type="url"
                value={form.gambarUrl}
                onChange={(e) => setForm({ ...form, gambarUrl: e.target.value })}
                placeholder="https://cf.shopee.co.id/file/..."
                className="admin-input w-full text-sm"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-1.5">
                Deskripsi Singkat
              </label>
              <textarea
                value={form.deskripsi}
                onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
                placeholder="Deskripsi produk untuk ditampilkan di website..."
                rows={3}
                className="admin-input w-full text-sm resize-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void simpan()}
              disabled={submitting}
              className="admin-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {submitting ? 'Menyimpan...' : 'Simpan'}
            </button>
            <button
              type="button"
              onClick={batal}
              className="admin-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-sm"
            >
              <X className="h-4 w-4" />
              Batal
            </button>
          </div>
        </div>
      )}

      {/* Daftar Produk */}
      {loading ? (
        <div className="admin-card text-center py-12 text-sm text-[var(--admin-text-muted)]">
          Memuat data produk...
        </div>
      ) : produkList.length === 0 ? (
        <div className="admin-card text-center py-16">
          <ShoppingBag className="h-10 w-10 text-[var(--admin-text-muted)] opacity-50 mx-auto mb-3" />
          <p className="text-[var(--admin-text-secondary)] font-medium">Belum ada produk</p>
          <p className="text-[var(--admin-text-muted)] text-sm mt-1">
            Klik &quot;Tambah Produk&quot; untuk menambahkan produk afiliasi pertama Anda
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {produkList.map((p) => (
            <div
              key={p.id}
              className={cn(
                'admin-card overflow-hidden transition-opacity',
                !p.aktif && 'opacity-65'
              )}
            >
              {/* Gambar */}
              <div className="h-40 bg-[var(--admin-surface-muted)] flex items-center justify-center border-b border-[var(--admin-border)]">
                {p.gambar[0] ? (
                  <img src={p.gambar[0]} alt={p.nama} className="h-full w-full object-cover" />
                ) : (
                  <ImageIcon className="h-10 w-10 text-[var(--admin-text-muted)] opacity-40" />
                )}
              </div>

              {/* Info */}
              <div className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-[var(--admin-text)] text-sm leading-snug line-clamp-2">
                    {p.nama}
                  </h3>
                  <span
                    className={cn(
                      'shrink-0 text-[11px] px-2 py-0.5 rounded-full font-semibold',
                      p.aktif
                        ? 'bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]'
                        : 'bg-[var(--admin-danger-soft)] text-[var(--admin-danger)]'
                    )}
                  >
                    {p.aktif ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>

                <div className="flex items-baseline gap-2">
                  <span className="text-[var(--admin-accent-text)] font-bold">
                    {formatRupiah(p.harga)}
                  </span>
                  {p.hargaAsli && p.hargaAsli > p.harga && (
                    <span className="text-[var(--admin-text-muted)] text-xs line-through">
                      {formatRupiah(p.hargaAsli)}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs text-[var(--admin-text-muted)]">
                  <span>{p.platform}</span>
                  <span>•</span>
                  <span>{p.kategori}</span>
                  {p.rating && (
                    <>
                      <span>•</span>
                      <span>★ {p.rating}</span>
                    </>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 pt-2.5 border-t border-[var(--admin-border)]">
                  <button
                    type="button"
                    onClick={() => mulaiEdit(p)}
                    className="p-2 rounded-lg text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-text)] transition-colors"
                    title="Edit"
                  >
                    <Edit className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleAktif(p)}
                    className="p-2 rounded-lg text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-text)] transition-colors"
                    title={p.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                  >
                    {p.aktif ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                  <a
                    href={p.urlAfiliasi}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 rounded-lg text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-text)] transition-colors"
                    title="Buka tautan produk"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                  {konfirmasiHapus === p.id ? (
                    <div className="ml-auto flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void hapus(p.id)}
                        className="admin-btn-danger px-2.5 py-1 text-xs font-semibold"
                      >
                        Yakin Hapus?
                      </button>
                      <button
                        type="button"
                        onClick={() => setKonfirmasiHapus(null)}
                        className="admin-btn-secondary px-2 py-1 text-xs"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setKonfirmasiHapus(p.id)}
                      className="p-2 rounded-lg text-[var(--admin-text-muted)] hover:bg-[var(--admin-danger-soft)] hover:text-[var(--admin-danger)] transition-colors ml-auto"
                      title="Hapus"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
