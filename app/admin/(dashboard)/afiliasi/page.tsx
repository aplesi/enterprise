'use client'

import { useState, useEffect } from 'react'
import {
  DollarSign,
  MousePointerClick,
  Link2,
  Check,
  Copy,
  Edit,
  Trash2,
  Lightbulb,
  Plus,
  ExternalLink,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface LinkAfiliasi {
  id: string
  nama: string
  url: string
  platform: string
  kategori: string
  komisiPersen: number
  totalKlik: number
  totalKomisi: number
  aktif: boolean
  createdAt: string
}

const PLATFORM_LIST = ['Shopee', 'Bukalapak', 'Blibli', 'Website Sendiri', 'Lainnya']
const KATEGORI_LIST = [
  'Pakan',
  'Bibit & Induk',
  'Peralatan Kolam',
  'Obat & Suplemen',
  'Buku & Kursus',
  'Lainnya',
]

const DATA_DEFAULT: LinkAfiliasi[] = [
  {
    id: '1',
    nama: 'Pakan Ikan HiPro-Vite 781',
    url: 'https://shopee.co.id/xxx',
    platform: 'Shopee',
    kategori: 'Pakan',
    komisiPersen: 5,
    totalKlik: 234,
    totalKomisi: 185000,
    aktif: true,
    createdAt: '2024-01-15',
  },
  {
    id: '2',
    nama: 'Benih Ikan Nila Unggul',
    url: 'https://shopee.co.id/xxx',
    platform: 'Shopee',
    kategori: 'Bibit & Induk',
    komisiPersen: 8,
    totalKlik: 187,
    totalKomisi: 320000,
    aktif: true,
    createdAt: '2024-01-20',
  },
  {
    id: '3',
    nama: 'Probiotik EM4 Peternakan',
    url: 'https://shopee.co.id/xxx',
    platform: 'Shopee',
    kategori: 'Obat & Suplemen',
    komisiPersen: 6,
    totalKlik: 156,
    totalKomisi: 125000,
    aktif: true,
    createdAt: '2024-02-01',
  },
  {
    id: '4',
    nama: 'Aerator Kolam 50 Watt',
    url: 'https://shopee.co.id/xxx',
    platform: 'Shopee',
    kategori: 'Peralatan Kolam',
    komisiPersen: 4,
    totalKlik: 98,
    totalKomisi: 210000,
    aktif: false,
    createdAt: '2024-02-10',
  },
]

function slugLink(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '-')
    .replace(/-+/g, '-')
}

export default function AfiliasiPage() {
  const [links, setLinks] = useState<LinkAfiliasi[]>(DATA_DEFAULT)
  const [modeTambah, setModeTambah] = useState(false)
  const [modeEdit, setModeEdit] = useState<string | null>(null)
  const [filterKategori, setFilterKategori] = useState('Semua')
  const [salinId, setSalinId] = useState<string | null>(null)
  const [konfirmasiHapus, setKonfirmasiHapus] = useState<string | null>(null)
  const [form, setForm] = useState({
    nama: '',
    url: '',
    platform: PLATFORM_LIST[0],
    kategori: KATEGORI_LIST[0],
    komisiPersen: 5,
  })

  useEffect(() => {
    fetch('/api/afiliasi')
      .then((res) => res.json())
      .then((data: { success?: boolean; data?: LinkAfiliasi[] }) => {
        if (data.success && data.data && data.data.length > 0) {
          setLinks(data.data)
        }
      })
      .catch(() => {})
  }, [])

  async function simpan(list: LinkAfiliasi[]) {
    setLinks(list)
    try {
      await fetch('/api/afiliasi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(list),
      })
    } catch (err) {
      console.error('Gagal simpan afiliasi', err)
    }
  }

  function tambah() {
    if (!form.nama || !form.url) return
    const baru: LinkAfiliasi = {
      id: Date.now().toString(),
      ...form,
      totalKlik: 0,
      totalKomisi: 0,
      aktif: true,
      createdAt: new Date().toISOString().split('T')[0],
    }
    void simpan([...links, baru])
    setForm({
      nama: '',
      url: '',
      platform: PLATFORM_LIST[0],
      kategori: KATEGORI_LIST[0],
      komisiPersen: 5,
    })
    setModeTambah(false)
  }

  function update(id: string) {
    void simpan(links.map((l) => (l.id === id ? { ...l, ...form } : l)))
    setModeEdit(null)
  }

  function toggleAktif(id: string) {
    void simpan(links.map((l) => (l.id === id ? { ...l, aktif: !l.aktif } : l)))
  }

  function hapus(id: string) {
    void simpan(links.filter((l) => l.id !== id))
    setKonfirmasiHapus(null)
  }

  function salinLink(link: LinkAfiliasi) {
    const trackingUrl = `https://aplesi.my.id/go/${slugLink(link.nama)}`
    void navigator.clipboard.writeText(trackingUrl)
    setSalinId(link.id)
    setTimeout(() => setSalinId(null), 2000)
  }

  const linkFiltered =
    filterKategori === 'Semua' ? links : links.filter((l) => l.kategori === filterKategori)

  const totalKomisi = links.reduce((s, l) => s + l.totalKomisi, 0)
  const totalKlik = links.reduce((s, l) => s + l.totalKlik, 0)
  const linkAktif = links.filter((l) => l.aktif).length

  const PLATFORM_WARNA: Record<string, string> = {
    Shopee: 'bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)]',
    Bukalapak: 'bg-[var(--admin-danger-soft)] text-[var(--admin-danger)]',
    Blibli: 'bg-[var(--admin-info-soft)] text-[var(--admin-info-text)]',
    default: 'bg-[var(--admin-surface-muted)] text-[var(--admin-text-secondary)]',
  }

  return (
    <div className="w-full space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--admin-text)]">
          Manajemen Afiliasi
        </h1>
        <p className="text-sm text-[var(--admin-text-secondary)] mt-1">
          Kelola link afiliasi dan pantau performa klik serta komisi
        </p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            label: 'Total Komisi',
            value: `Rp ${totalKomisi.toLocaleString('id-ID')}`,
            icon: DollarSign,
            warna: 'text-[var(--admin-accent-text)]',
          },
          {
            label: 'Total Klik',
            value: totalKlik.toLocaleString('id-ID'),
            icon: MousePointerClick,
            warna: 'text-[var(--admin-info-text)]',
          },
          {
            label: 'Link Aktif',
            value: `${linkAktif}/${links.length}`,
            icon: Link2,
            warna: 'text-[var(--admin-text)]',
          },
        ].map((s) => {
          const Icon = s.icon
          return (
            <div key={s.label} className="admin-card p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-muted)]">
                  {s.label}
                </span>
                <Icon className="h-4 w-4 text-[var(--admin-text-muted)]" />
              </div>
              <div className={cn('text-xl font-bold', s.warna)}>{s.value}</div>
            </div>
          )
        })}
      </div>

      {/* Filter & Tombol Tambah */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex gap-2 flex-wrap">
          {['Semua', ...KATEGORI_LIST].map((k) => {
            const active = filterKategori === k
            return (
              <button
                key={k}
                type="button"
                onClick={() => setFilterKategori(k)}
                className={cn(
                  'px-3 py-1.5 text-xs rounded-lg border font-semibold transition-colors',
                  active
                    ? 'bg-[var(--admin-accent)] border-[var(--admin-accent)] text-white'
                    : 'bg-[var(--admin-surface)] border-[var(--admin-border-strong)] text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-hover)]'
                )}
              >
                {k}
              </button>
            )
          })}
        </div>
        <button
          type="button"
          onClick={() => setModeTambah(!modeTambah)}
          className="admin-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm"
        >
          <Plus className="h-4 w-4" />
          Tambah Link Afiliasi
        </button>
      </div>

      {/* Panel Tambah */}
      {modeTambah && (
        <div className="admin-card-muted p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[var(--admin-text)] flex items-center gap-2">
            <Plus className="h-4 w-4 text-[var(--admin-accent)]" />
            Tambah Link Afiliasi Baru
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-1.5">
                Nama Produk *
              </label>
              <input
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                placeholder="cth: Pakan Ikan HiPro-Vite 781"
                className="admin-input w-full text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-1.5">
                URL Afiliasi *
              </label>
              <input
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
                placeholder="https://shopee.co.id/xxx"
                className="admin-input w-full text-sm"
              />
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
                Komisi (%)
              </label>
              <input
                type="number"
                value={form.komisiPersen}
                onChange={(e) => setForm({ ...form, komisiPersen: Number(e.target.value) })}
                min={1}
                max={100}
                className="admin-input w-full text-sm"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={tambah}
              className="admin-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm"
            >
              <Check className="h-4 w-4" />
              Simpan
            </button>
            <button
              type="button"
              onClick={() => setModeTambah(false)}
              className="admin-btn-secondary px-4 py-2 text-sm"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {/* Tabel Link */}
      <div className="admin-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="admin-table w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-muted)]">
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)]">
                  Produk
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] hidden md:table-cell">
                  Platform
                </th>
                <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] hidden md:table-cell">
                  Klik
                </th>
                <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] hidden md:table-cell">
                  Komisi
                </th>
                <th className="text-center px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)]">
                  Status
                </th>
                <th className="text-center px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)]">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--admin-border)]">
              {linkFiltered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-[var(--admin-text-muted)]">
                    <Link2 className="h-9 w-9 mx-auto mb-2 opacity-50" />
                    Belum ada link afiliasi
                  </td>
                </tr>
              ) : (
                linkFiltered.map((link) => (
                  <tr
                    key={link.id}
                    className={cn(
                      'hover:bg-[var(--admin-surface-hover)] transition-colors',
                      !link.aktif && 'opacity-55'
                    )}
                  >
                    <td className="px-4 py-3">
                      {modeEdit === link.id ? (
                        <div className="space-y-2">
                          <input
                            value={form.nama}
                            onChange={(e) => setForm({ ...form, nama: e.target.value })}
                            className="admin-input w-full text-xs"
                          />
                          <input
                            value={form.url}
                            onChange={(e) => setForm({ ...form, url: e.target.value })}
                            className="admin-input w-full text-xs"
                            placeholder="URL"
                          />
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => update(link.id)}
                              className="admin-btn-primary inline-flex items-center gap-1 px-2.5 py-1 text-xs"
                            >
                              <Check className="h-3 w-3" />
                              Simpan
                            </button>
                            <button
                              type="button"
                              onClick={() => setModeEdit(null)}
                              className="admin-btn-secondary px-2.5 py-1 text-xs"
                            >
                              Batal
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="font-medium text-[var(--admin-text)] line-clamp-1">
                            {link.nama}
                          </div>
                          <div className="text-xs text-[var(--admin-text-muted)] mt-0.5">
                            {link.kategori} · {link.komisiPersen}% komisi
                          </div>
                          <a
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-[var(--admin-accent-text)] hover:underline truncate inline-flex items-center gap-1 max-w-xs mt-0.5"
                          >
                            <ExternalLink className="h-3 w-3 shrink-0" />
                            <span className="truncate">{link.url}</span>
                          </a>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
                          PLATFORM_WARNA[link.platform] || PLATFORM_WARNA.default
                        )}
                      >
                        {link.platform}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right hidden md:table-cell">
                      <span className="font-semibold text-[var(--admin-text)]">
                        {link.totalKlik.toLocaleString('id-ID')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right hidden md:table-cell">
                      <span className="font-semibold text-[var(--admin-accent-text)]">
                        Rp {link.totalKomisi.toLocaleString('id-ID')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => toggleAktif(link.id)}
                        className={cn(
                          'text-xs px-2.5 py-1 rounded-full font-semibold transition-colors',
                          link.aktif
                            ? 'bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]'
                            : 'bg-[var(--admin-surface-muted)] text-[var(--admin-text-muted)]'
                        )}
                      >
                        {link.aktif ? 'Aktif' : 'Off'}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => salinLink(link)}
                          className={cn(
                            'inline-flex items-center gap-1 text-xs p-1.5 rounded-lg border transition-colors',
                            salinId === link.id
                              ? 'border-[var(--admin-accent)]/30 bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]'
                              : 'border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-hover)]'
                          )}
                          title="Salin tracking URL"
                        >
                          {salinId === link.id ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setModeEdit(link.id)
                            setForm({
                              nama: link.nama,
                              url: link.url,
                              platform: link.platform,
                              kategori: link.kategori,
                              komisiPersen: link.komisiPersen,
                            })
                          }}
                          className="p-1.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-text)] transition-colors"
                          title="Edit link"
                        >
                          <Edit className="h-3.5 w-3.5" />
                        </button>
                        {konfirmasiHapus === link.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => hapus(link.id)}
                              className="admin-btn-danger text-xs px-2 py-1 font-semibold"
                            >
                              Hapus?
                            </button>
                            <button
                              type="button"
                              onClick={() => setKonfirmasiHapus(null)}
                              className="admin-btn-secondary text-xs px-2 py-1"
                            >
                              ×
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setKonfirmasiHapus(link.id)}
                            className="p-1.5 rounded-lg text-[var(--admin-text-muted)] hover:bg-[var(--admin-danger-soft)] hover:text-[var(--admin-danger)] transition-colors"
                            title="Hapus link"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Info Cara Pakai */}
      <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-warning-soft)] p-5 text-sm">
        <div className="flex items-start gap-3">
          <Lightbulb className="h-5 w-5 text-[var(--admin-warning-text)] shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-[var(--admin-text)] mb-1.5">
              Cara Pakai Link Afiliasi di Artikel
            </h3>
            <p className="text-[var(--admin-text-secondary)] mb-2">
              Saat generate artikel, AI akan otomatis menyisipkan link afiliasi yang relevan.
              Atau, salin tracking URL dan tempel manual di konten artikel:
            </p>
            <code className="block rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 py-2 text-xs text-[var(--admin-accent-text)] font-mono">
              https://aplesi.my.id/go/nama-produk
            </code>
            <p className="text-xs text-[var(--admin-text-muted)] mt-2">
              Tracking URL ini akan redirect ke URL afiliasi asli dan mencatat klik secara otomatis.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
