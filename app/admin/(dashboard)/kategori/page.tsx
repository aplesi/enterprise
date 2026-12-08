'use client'

import { useState, useEffect } from 'react'
import { Folder, Tag as TagIcon, Check, Edit, Trash2, Plus, X } from 'lucide-react'

interface Kategori {
  id: string
  nama: string
  slug: string
  deskripsi: string
  icon: string
  warna: string
  jumlahArtikel: number
  aktif: boolean
}

interface Tag {
  id: string
  nama: string
  slug: string
  jumlahArtikel: number
}

const WARNA_OPTIONS = [
  { label: 'Hijau (Utama)', value: 'aqua', kelas: 'bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)] border-[var(--admin-accent)]' },
  { label: 'Biru (Info)', value: 'accent', kelas: 'bg-[var(--admin-info-soft)] text-[var(--admin-info-text)] border-[var(--admin-info-text)]' },
  { label: 'Kuning', value: 'amber', kelas: 'bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)] border-[var(--admin-warning-text)]' },
  { label: 'Merah', value: 'red', kelas: 'bg-[var(--admin-danger-soft)] text-[var(--admin-danger)] border-[var(--admin-danger)]' },
  { label: 'Netral', value: 'gray', kelas: 'bg-[var(--admin-surface-muted)] text-[var(--admin-text-secondary)] border-[var(--admin-border-strong)]' },
]

const KATEGORI_DEFAULT: Kategori[] = [
  { id: '1', nama: 'Pembenihan', slug: 'pembenihan', deskripsi: 'Panduan pembenihan dan pembibitan ikan', icon: 'folder', warna: 'aqua', jumlahArtikel: 0, aktif: true },
  { id: '2', nama: 'Pakan', slug: 'pakan', deskripsi: 'Tips pakan dan nutrisi ikan', icon: 'folder', warna: 'aqua', jumlahArtikel: 0, aktif: true },
  { id: '3', nama: 'Penyakit & Pengobatan', slug: 'penyakit', deskripsi: 'Diagnosis dan pengobatan penyakit ikan', icon: 'folder', warna: 'red', jumlahArtikel: 0, aktif: true },
  { id: '4', nama: 'Manajemen Kolam', slug: 'kolam', deskripsi: 'Pengelolaan kolam budidaya ikan', icon: 'folder', warna: 'accent', jumlahArtikel: 0, aktif: true },
  { id: '5', nama: 'Panen & Pascapanen', slug: 'panen', deskripsi: 'Teknik panen dan pengolahan ikan', icon: 'folder', warna: 'amber', jumlahArtikel: 0, aktif: true },
  { id: '6', nama: 'Bisnis & Pemasaran', slug: 'bisnis', deskripsi: 'Strategi bisnis dan pemasaran ikan', icon: 'folder', warna: 'amber', jumlahArtikel: 0, aktif: true },
  { id: '7', nama: 'Tips & Trik', slug: 'tips', deskripsi: 'Tips praktis budidaya ikan', icon: 'folder', warna: 'gray', jumlahArtikel: 0, aktif: true },
]

function slugifyText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim()
}

export default function KategoriPage() {
  const [tab, setTab] = useState<'kategori' | 'tag'>('kategori')
  const [kategoriList, setKategoriList] = useState<Kategori[]>(KATEGORI_DEFAULT)
  const [tagList, setTagList] = useState<Tag[]>([])
  const [modeEdit, setModeEdit] = useState<string | null>(null)
  const [modeTambah, setModeTambah] = useState(false)
  const [form, setForm] = useState({ nama: '', deskripsi: '', icon: 'folder', warna: 'aqua' })
  const [tagInput, setTagInput] = useState('')
  const [konfirmasiHapus, setKonfirmasiHapus] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/kategori')
      .then((res) => res.json())
      .then((data: { success?: boolean; data?: Kategori[] }) => {
        if (data.success && data.data && data.data.length > 0) {
          setKategoriList(data.data)
        }
      })
      .catch(() => {})

    fetch('/api/kategori/tags')
      .then((res) => res.json())
      .then((data: { success?: boolean; data?: Tag[] }) => {
        if (data.success && data.data) {
          setTagList(data.data)
        }
      })
      .catch(() => {})
  }, [])

  async function simpanKategori(list: Kategori[]) {
    setKategoriList(list)
    try {
      await fetch('/api/kategori', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(list),
      })
    } catch (err: unknown) {
      console.error('Gagal simpan kategori', err)
    }
  }

  async function simpanTag(list: Tag[]) {
    setTagList(list)
    try {
      await fetch('/api/kategori/tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(list),
      })
    } catch (err: unknown) {
      console.error('Gagal simpan tag', err)
    }
  }

  function tambahKategori() {
    if (!form.nama.trim()) return
    const baru: Kategori = {
      id: Date.now().toString(),
      nama: form.nama.trim(),
      slug: slugifyText(form.nama),
      deskripsi: form.deskripsi.trim(),
      icon: form.icon,
      warna: form.warna,
      jumlahArtikel: 0,
      aktif: true,
    }
    simpanKategori([...kategoriList, baru])
    setForm({ nama: '', deskripsi: '', icon: 'folder', warna: 'aqua' })
    setModeTambah(false)
  }

  function updateKategori(id: string) {
    simpanKategori(
      kategoriList.map((k) =>
        k.id === id ? { ...k, ...form, slug: slugifyText(form.nama) } : k
      )
    )
    setModeEdit(null)
  }

  function toggleAktif(id: string) {
    simpanKategori(kategoriList.map((k) => (k.id === id ? { ...k, aktif: !k.aktif } : k)))
  }

  function hapusKategori(id: string) {
    simpanKategori(kategoriList.filter((k) => k.id !== id))
    setKonfirmasiHapus(null)
  }

  function tambahTag() {
    const tags = tagInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
    const baru: Tag[] = tags
      .filter((t) => !tagList.find((tg) => tg.nama.toLowerCase() === t.toLowerCase()))
      .map((t) => ({ id: Date.now().toString() + t, nama: t, slug: slugifyText(t), jumlahArtikel: 0 }))
    if (baru.length > 0) {
      simpanTag([...tagList, ...baru])
    }
    setTagInput('')
  }

  function hapusTag(id: string) {
    simpanTag(tagList.filter((t) => t.id !== id))
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--admin-text)]">Kategori &amp; Tag</h1>
        <p className="text-sm text-[var(--admin-text-secondary)] mt-1">
          Kelola taksonomi kategori dan daftar tag artikel APLESI.
        </p>
      </div>

      {/* Tab */}
      <div className="flex border-b border-[var(--admin-border)]">
        {(['kategori', 'tag'] as const).map((t) => {
          const active = tab === t
          return (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-colors capitalize ${
                active
                  ? 'border-[var(--admin-accent)] text-[var(--admin-accent-text)]'
                  : 'border-transparent text-[var(--admin-text-secondary)] hover:text-[var(--admin-text)]'
              }`}
            >
              {t === 'kategori' ? <Folder className="h-4 w-4" /> : <TagIcon className="h-4 w-4" />}
              {t === 'kategori' ? `Kategori (${kategoriList.length})` : `Tag (${tagList.length})`}
            </button>
          )
        })}
      </div>

      {/* === TAB KATEGORI === */}
      {tab === 'kategori' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setModeTambah(!modeTambah)}
              className="admin-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm"
            >
              <Plus className="h-4 w-4" />
              Tambah Kategori
            </button>
          </div>

          {modeTambah && (
            <div className="admin-card p-5 space-y-4 border-[var(--admin-accent)]">
              <h3 className="text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
                <Plus className="h-4 w-4 text-[var(--admin-accent-text)]" />
                Tambah Kategori Baru
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-1.5">
                    Nama Kategori *
                  </label>
                  <input
                    value={form.nama}
                    onChange={(e) => setForm({ ...form, nama: e.target.value })}
                    placeholder="cth: Nutrisi Ikan"
                    className="admin-input w-full text-sm"
                  />
                  {form.nama && (
                    <p className="text-xs text-[var(--admin-text-muted)] mt-1 font-mono">
                      slug: /{slugifyText(form.nama)}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-1.5">
                    Deskripsi
                  </label>
                  <input
                    value={form.deskripsi}
                    onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
                    placeholder="Deskripsi singkat kategori"
                    className="admin-input w-full text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-2">
                  Warna Label
                </label>
                <div className="flex flex-wrap gap-2">
                  {WARNA_OPTIONS.map((w) => (
                    <button
                      key={w.value}
                      type="button"
                      onClick={() => setForm({ ...form, warna: w.value })}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all ${w.kelas} ${
                        form.warna === w.value ? 'ring-2 ring-[var(--admin-accent)]' : 'opacity-80 hover:opacity-100'
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={tambahKategori}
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

          {/* Grid Kategori */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {kategoriList.map((kat) => (
              <div
                key={kat.id}
                className={`admin-card p-5 transition-opacity ${!kat.aktif ? 'opacity-60' : ''}`}
              >
                {modeEdit === kat.id ? (
                  <div className="space-y-3">
                    <input
                      value={form.nama}
                      onChange={(e) => setForm({ ...form, nama: e.target.value })}
                      className="admin-input w-full text-sm font-semibold"
                    />
                    <input
                      value={form.deskripsi}
                      onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
                      className="admin-input w-full text-sm"
                      placeholder="Deskripsi"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => updateKategori(kat.id)}
                        className="admin-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Simpan
                      </button>
                      <button
                        type="button"
                        onClick={() => setModeEdit(null)}
                        className="admin-btn-secondary px-3 py-1.5 text-xs"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold text-[var(--admin-text)]">{kat.nama}</h3>
                        <p className="text-xs text-[var(--admin-text-muted)] font-mono mt-0.5">
                          /{kat.slug} · {kat.jumlahArtikel} artikel
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleAktif(kat.id)}
                        className={`text-xs px-2.5 py-0.5 rounded-full font-semibold transition-colors ${
                          kat.aktif
                            ? 'bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]'
                            : 'bg-[var(--admin-surface-muted)] text-[var(--admin-text-muted)]'
                        }`}
                      >
                        {kat.aktif ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </div>
                    <p className="text-sm text-[var(--admin-text-secondary)] mt-3 leading-relaxed">
                      {kat.deskripsi}
                    </p>
                    <div className="flex items-center gap-2 mt-4 pt-3 border-t border-[var(--admin-border)]">
                      <button
                        type="button"
                        onClick={() => {
                          setModeEdit(kat.id)
                          setForm({ nama: kat.nama, deskripsi: kat.deskripsi, icon: kat.icon, warna: kat.warna })
                        }}
                        className="admin-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
                      >
                        <Edit className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      {konfirmasiHapus === kat.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => hapusKategori(kat.id)}
                            className="admin-btn-danger px-3 py-1.5 text-xs font-semibold"
                          >
                            Konfirmasi Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setKonfirmasiHapus(null)}
                            className="admin-btn-secondary px-3 py-1.5 text-xs"
                          >
                            Batal
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setKonfirmasiHapus(kat.id)}
                          className="p-1.5 rounded-lg text-[var(--admin-text-muted)] hover:text-[var(--admin-danger)] hover:bg-[var(--admin-danger-soft)] transition-colors"
                          title="Hapus kategori"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* === TAB TAG === */}
      {tab === 'tag' && (
        <div className="space-y-4">
          <div className="admin-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
              <Plus className="h-4 w-4 text-[var(--admin-accent-text)]" />
              Tambah Tag Baru
            </h3>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && tambahTag()}
                placeholder="ketik tag, pisah dengan koma: ikan nila, pakan alami, kolam terpal"
                className="admin-input flex-1 text-sm"
              />
              <button
                type="button"
                onClick={tambahTag}
                className="admin-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2 text-sm whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Tambah
              </button>
            </div>
            <p className="text-xs text-[var(--admin-text-muted)]">
              Pisahkan beberapa tag dengan koma. Tekan Enter untuk menambah.
            </p>
          </div>

          {tagList.length === 0 ? (
            <div className="admin-card p-12 text-center text-[var(--admin-text-muted)]">
              <TagIcon className="h-10 w-10 mx-auto mb-3 opacity-50" />
              <p className="text-sm font-semibold text-[var(--admin-text)]">Belum ada tag terdaftar</p>
            </div>
          ) : (
            <div className="admin-card p-5 space-y-4">
              <h3 className="text-sm font-bold text-[var(--admin-text)] flex items-center gap-2">
                <TagIcon className="h-4 w-4 text-[var(--admin-accent-text)]" />
                Semua Tag ({tagList.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                {tagList.map((tag) => (
                  <div
                    key={tag.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--admin-border)] bg-[var(--admin-surface-muted)] text-[var(--admin-text)] px-3 py-1 text-xs font-medium"
                  >
                    <span>#{tag.nama}</span>
                    <span className="text-[var(--admin-text-muted)]">({tag.jumlahArtikel})</span>
                    <button
                      type="button"
                      onClick={() => hapusTag(tag.id)}
                      className="ml-0.5 text-[var(--admin-text-muted)] hover:text-[var(--admin-danger)] transition-colors"
                      title={`Hapus tag ${tag.nama}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
