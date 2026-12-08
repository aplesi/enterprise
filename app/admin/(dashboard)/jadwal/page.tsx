'use client'

import { useState, useEffect } from 'react'
import {
  Clock,
  Loader2,
  CheckCircle2,
  XCircle,
  Settings,
  Save,
  ClipboardList,
  Calendar,
  Camera,
  Trash2,
  Info,
  Check,
  Plus,
  Play,
  Lightbulb,
} from 'lucide-react'
import { KATEGORI_LIST as KATEGORI_TAKSONOMI } from '@/config/kategori'
import { cn } from '@/lib/utils'

interface JadwalItem {
  id: string
  topik: string
  kategori: string
  waktu: string
  status: 'menunggu' | 'proses' | 'selesai' | 'gagal'
  panjang: string
  generateGambar: boolean
}

const KATEGORI_LIST = KATEGORI_TAKSONOMI.map((k) => k.nama)

const TOPIK_OTOMATIS = [
  'cara budidaya ikan nila untuk pemula',
  'pakan alternatif hemat untuk ikan',
  'mengatasi penyakit white spot pada ikan',
  'kolam terpal vs kolam tanah perbandingan',
  'sistem bioflok untuk budidaya ikan intensif',
  'cara panen ikan yang benar dan menguntungkan',
  'manajemen kualitas air kolam ikan',
  'suplemen probiotik untuk pertumbuhan ikan',
  'bisnis olahan ikan peluang usaha menjanjikan',
  'teknik pembenihan ikan modern',
]

const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']

export default function JadwalPage() {
  const [jadwalList, setJadwalList] = useState<JadwalItem[]>([])
  const [modeTambah, setModeTambah] = useState(false)
  const [formTopik, setFormTopik] = useState('')
  const [formKategori, setFormKategori] = useState(KATEGORI_LIST[0])
  const [formWaktu, setFormWaktu] = useState('07:00')
  const [formPanjang, setFormPanjang] = useState('sedang')
  const [formGambar, setFormGambar] = useState(true)
  const [autoPostAktif, setAutoPostAktif] = useState(true)
  const [jamAutoPost, setJamAutoPost] = useState('07:00')
  const [hariAktif, setHariAktif] = useState<string[]>([
    'Senin',
    'Selasa',
    'Rabu',
    'Kamis',
    'Jumat',
  ])
  const [loading, setLoading] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [konfirmasiHapus, setKonfirmasiHapus] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/jadwal')
      .then((res) => res.json())
      .then((data: { success?: boolean; data?: JadwalItem[] }) => {
        if (data.success && data.data) {
          setJadwalList(data.data)
        }
      })
      .catch(() => {})

    fetch('/api/jadwal/settings')
      .then((res) => res.json())
      .then(
        (data: {
          success?: boolean
          data?: { aktif?: boolean; jam?: string; hari?: string[] }
        }) => {
          if (data.success && data.data) {
            const s = data.data
            setAutoPostAktif(s.aktif ?? true)
            setJamAutoPost(s.jam ?? '07:00')
            setHariAktif(s.hari ?? ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'])
          }
        }
      )
      .catch(() => {})
  }, [])

  async function simpanJadwal(list: JadwalItem[]) {
    setJadwalList(list)
    try {
      await fetch('/api/jadwal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(list),
      })
    } catch (err) {
      console.error('Gagal simpan jadwal', err)
    }
  }

  function tambahJadwal() {
    if (!formTopik.trim()) return
    const baru: JadwalItem = {
      id: Date.now().toString(),
      topik: formTopik,
      kategori: formKategori,
      waktu: formWaktu,
      status: 'menunggu',
      panjang: formPanjang,
      generateGambar: formGambar,
    }
    void simpanJadwal([...jadwalList, baru])
    setFormTopik('')
    setModeTambah(false)
  }

  function hapusJadwal(id: string) {
    void simpanJadwal(jadwalList.filter((j) => j.id !== id))
    setKonfirmasiHapus(null)
  }

  async function simpanSettings() {
    setSavingSettings(true)
    setNotice(null)
    try {
      const res = await fetch('/api/jadwal/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aktif: autoPostAktif,
          jam: jamAutoPost,
          hari: hariAktif,
        }),
      })
      if (res.ok) {
        setNotice({ type: 'success', text: 'Pengaturan auto-post berhasil disimpan.' })
      } else {
        setNotice({ type: 'error', text: 'Gagal menyimpan pengaturan auto-post.' })
      }
    } catch {
      setNotice({ type: 'error', text: 'Terjadi kesalahan saat menyimpan pengaturan.' })
    } finally {
      setSavingSettings(false)
    }
  }

  function toggleHari(hari: string) {
    setHariAktif((prev) =>
      prev.includes(hari) ? prev.filter((h) => h !== hari) : [...prev, hari]
    )
  }

  async function jalankanSekarang(item: JadwalItem) {
    setLoading(true)
    const updated = jadwalList.map((j) =>
      j.id === item.id ? { ...j, status: 'proses' as const } : j
    )
    void simpanJadwal(updated)

    try {
      const res = await fetch('/api/generate/artikel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topik: item.topik,
          kategori: item.kategori,
          keywords: [],
          panjang: item.panjang,
          tone: 'informatif',
          generateGambar: item.generateGambar,
        }),
      })

      if (res.ok) {
        const data = (await res.json()) as { data?: unknown }
        await fetch('/api/generate/artikel/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ artikel: data.data, kategori: item.kategori }),
        })
        void simpanJadwal(
          jadwalList.map((j) =>
            j.id === item.id ? { ...j, status: 'selesai' as const } : j
          )
        )
      } else {
        throw new Error('Generate gagal')
      }
    } catch {
      void simpanJadwal(
        jadwalList.map((j) =>
          j.id === item.id ? { ...j, status: 'gagal' as const } : j
        )
      )
    } finally {
      setLoading(false)
    }
  }

  const statusConfig: Record<
    JadwalItem['status'],
    { badge: string; icon: typeof Clock; label: string }
  > = {
    menunggu: {
      badge: 'bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)]',
      icon: Clock,
      label: 'Menunggu',
    },
    proses: {
      badge: 'bg-[var(--admin-info-soft)] text-[var(--admin-info-text)]',
      icon: Loader2,
      label: 'Diproses',
    },
    selesai: {
      badge: 'bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]',
      icon: CheckCircle2,
      label: 'Selesai',
    },
    gagal: {
      badge: 'bg-[var(--admin-danger-soft)] text-[var(--admin-danger)]',
      icon: XCircle,
      label: 'Gagal',
    },
  }

  const utcHour = String((parseInt(jamAutoPost, 10) - 7 + 24) % 24).padStart(2, '0')
  const cronDays = hariAktif
    .map((h) => HARI.indexOf(h) + 1)
    .sort((a, b) => a - b)
    .join(',')

  return (
    <div className="w-full space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--admin-text)]">
          Jadwal Auto-Post
        </h1>
        <p className="text-sm text-[var(--admin-text-secondary)] mt-1">
          Atur antrian topik dan jadwal generate artikel otomatis langsung ke Cloudflare D1 (Draft) + Cloudinary CDN
        </p>
      </div>

      {notice && (
        <div
          className={cn(
            'rounded-xl border px-4 py-3 text-sm font-medium flex items-center justify-between gap-3',
            notice.type === 'success'
              ? 'border-[var(--admin-accent)]/30 bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]'
              : 'border-[var(--admin-danger)]/30 bg-[var(--admin-danger-soft)] text-[var(--admin-danger)]'
          )}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-semibold opacity-75 hover:opacity-100"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Pengaturan Global */}
      <div className="admin-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Settings className="h-5 w-5 text-[var(--admin-accent)]" />
            <h2 className="text-base font-semibold text-[var(--admin-text)]">
              Pengaturan Auto-Post
            </h2>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={autoPostAktif}
            onClick={() => setAutoPostAktif(!autoPostAktif)}
            className="inline-flex items-center gap-3 cursor-pointer"
          >
            <span
              className={cn(
                'relative inline-flex h-6 w-11 items-center rounded-full transition-colors',
                autoPostAktif ? 'bg-[var(--admin-accent)]' : 'bg-[var(--admin-border-strong)]'
              )}
            >
              <span
                className={cn(
                  'inline-block h-4 w-4 rounded-full bg-white shadow transition-transform',
                  autoPostAktif ? 'translate-x-6' : 'translate-x-1'
                )}
              />
            </span>
            <span className="text-sm font-medium text-[var(--admin-text)]">
              {autoPostAktif ? 'Aktif' : 'Nonaktif'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-2">
              Jam Posting (WIB)
            </label>
            <input
              type="time"
              value={jamAutoPost}
              onChange={(e) => setJamAutoPost(e.target.value)}
              disabled={!autoPostAktif}
              className="admin-input w-full text-sm disabled:opacity-50"
            />
            <p className="text-xs text-[var(--admin-text-muted)] mt-1.5">
              Konversi zona waktu UTC — {jamAutoPost} WIB = jam {utcHour}:00 UTC
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-2">
              Hari Posting
            </label>
            <div className="flex flex-wrap gap-2">
              {HARI.map((hari) => {
                const selected = hariAktif.includes(hari)
                return (
                  <button
                    key={hari}
                    type="button"
                    onClick={() => toggleHari(hari)}
                    disabled={!autoPostAktif}
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors border disabled:opacity-40',
                      selected
                        ? 'bg-[var(--admin-accent)] border-[var(--admin-accent)] text-white'
                        : 'bg-[var(--admin-surface)] border-[var(--admin-border-strong)] text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-hover)]'
                    )}
                  >
                    {hari.slice(0, 3)}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-[var(--admin-border)] bg-[var(--admin-info-soft)] p-4 text-sm text-[var(--admin-text-secondary)]">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="text-[var(--admin-text)] font-semibold">
              Cron expression referensi (UTC):
            </strong>
            <code className="rounded border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2 py-0.5 font-mono text-xs text-[var(--admin-info-text)]">
              0 {utcHour} * * {cronDays || '*'}
            </code>
          </div>
          <p className="mt-2 text-xs text-[var(--admin-text-secondary)]">
            Pengaturan antrian tersimpan di Cloudflare KV. Setiap eksekusi menyimpan artikel sebagai{' '}
            <strong className="text-[var(--admin-text)]">Draft</strong> di Cloudflare D1 dengan gambar di Cloudinary CDN untuk ditinjau editor sebelum terbit.
          </p>
        </div>

        <div>
          <button
            type="button"
            onClick={() => void simpanSettings()}
            disabled={savingSettings}
            className="admin-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm disabled:opacity-50"
          >
            {savingSettings ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Simpan Pengaturan
          </button>
        </div>
      </div>

      {/* Daftar Topik Terjadwal */}
      <div className="admin-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ClipboardList className="h-5 w-5 text-[var(--admin-accent)]" />
            <h2 className="text-base font-semibold text-[var(--admin-text)]">Antrian Topik</h2>
          </div>
          <button
            type="button"
            onClick={() => setModeTambah(!modeTambah)}
            className="admin-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm"
          >
            <Plus className="h-4 w-4" />
            Tambah Topik
          </button>
        </div>

        {/* Panel Tambah Topik */}
        {modeTambah && (
          <div className="admin-card-muted p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[var(--admin-text)] flex items-center gap-2">
              <Plus className="h-4 w-4 text-[var(--admin-accent)]" />
              Tambah Topik Baru
            </h3>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-1.5">
                Topik
              </label>
              <input
                type="text"
                value={formTopik}
                onChange={(e) => setFormTopik(e.target.value)}
                placeholder="cth: cara membuat kolam terpal untuk ikan"
                className="admin-input w-full text-sm"
              />
              <div className="flex flex-wrap items-center gap-2 mt-2.5">
                <span className="inline-flex items-center gap-1 text-xs text-[var(--admin-text-muted)]">
                  <Lightbulb className="h-3.5 w-3.5" />
                  Saran:
                </span>
                {TOPIK_OTOMATIS.slice(0, 4).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setFormTopik(t)}
                    className="rounded-full border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-2.5 py-1 text-xs text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-text)] transition-colors"
                  >
                    {t.slice(0, 30)}...
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-1.5">
                  Kategori
                </label>
                <select
                  value={formKategori}
                  onChange={(e) => setFormKategori(e.target.value)}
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
                  Panjang
                </label>
                <select
                  value={formPanjang}
                  onChange={(e) => setFormPanjang(e.target.value)}
                  className="admin-input w-full text-sm"
                >
                  <option
                    value="pendek"
                    className="bg-[var(--admin-surface)] text-[var(--admin-text)]"
                  >
                    Pendek
                  </option>
                  <option
                    value="sedang"
                    className="bg-[var(--admin-surface)] text-[var(--admin-text)]"
                  >
                    Sedang
                  </option>
                  <option
                    value="panjang"
                    className="bg-[var(--admin-surface)] text-[var(--admin-text)]"
                  >
                    Panjang
                  </option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-1.5">
                  Jam Khusus
                </label>
                <input
                  type="time"
                  value={formWaktu}
                  onChange={(e) => setFormWaktu(e.target.value)}
                  className="admin-input w-full text-sm"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-sm font-medium text-[var(--admin-text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={formGambar}
                onChange={(e) => setFormGambar(e.target.checked)}
                className="h-4 w-4 rounded accent-[var(--admin-accent)]"
              />
              Generate gambar otomatis
            </label>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={tambahJadwal}
                className="admin-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm"
              >
                <Check className="h-4 w-4" />
                Tambahkan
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

        {/* Daftar Jadwal */}
        {jadwalList.length === 0 ? (
          <div className="text-center py-12 text-[var(--admin-text-muted)]">
            <Calendar className="h-10 w-10 mx-auto mb-3 opacity-50" />
            <p className="text-sm font-medium text-[var(--admin-text-secondary)]">
              Belum ada topik dalam antrian
            </p>
            <p className="text-xs mt-1">Klik &quot;Tambah Topik&quot; untuk menambahkan</p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--admin-border)]">
            {jadwalList.map((item) => {
              const cfg = statusConfig[item.status]
              const StatusIcon = cfg.icon
              return (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between py-3.5 gap-3"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold',
                          cfg.badge
                        )}
                      >
                        <StatusIcon
                          className={cn(
                            'h-3.5 w-3.5',
                            item.status === 'proses' && 'animate-spin'
                          )}
                        />
                        {cfg.label}
                      </span>
                      <span className="inline-flex items-center rounded-full border border-[var(--admin-border)] bg-[var(--admin-surface-muted)] px-2.5 py-0.5 text-xs font-medium text-[var(--admin-text-secondary)]">
                        {item.kategori}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--admin-border)] bg-[var(--admin-surface-muted)] px-2.5 py-0.5 text-xs font-medium text-[var(--admin-text-secondary)]">
                        <Camera className="h-3 w-3" />
                        {item.generateGambar ? 'Dengan Gambar' : 'Tanpa Gambar'}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[var(--admin-text)] mt-1.5 line-clamp-1">
                      {item.topik}
                    </p>
                    <p className="text-xs text-[var(--admin-text-muted)] mt-0.5 flex items-center gap-1.5">
                      <Clock className="h-3 w-3" />
                      {item.waktu} WIB · {item.panjang}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.status !== 'selesai' && (
                      <button
                        type="button"
                        onClick={() => void jalankanSekarang(item)}
                        disabled={loading || item.status === 'proses'}
                        className="admin-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs disabled:opacity-50"
                      >
                        {item.status === 'proses' ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                        {item.status === 'proses' ? 'Proses...' : 'Jalankan'}
                      </button>
                    )}

                    {konfirmasiHapus === item.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => hapusJadwal(item.id)}
                          className="admin-btn-danger px-3 py-1.5 text-xs font-semibold"
                        >
                          Hapus?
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
                        onClick={() => setKonfirmasiHapus(item.id)}
                        className="rounded-lg p-1.5 text-[var(--admin-text-muted)] hover:bg-[var(--admin-danger-soft)] hover:text-[var(--admin-danger)] transition-colors"
                        title="Hapus jadwal"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Info Alur Auto-Post D1 + Cloudinary */}
      <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-info-soft)] p-5 text-sm">
        <div className="flex items-start gap-3">
          <Info className="h-5 w-5 text-[var(--admin-info-text)] shrink-0 mt-0.5" />
          <div>
            <h3 className="font-semibold text-[var(--admin-text)] mb-2">
              Cara Kerja Auto-Post (Cloudflare D1 + Cloudinary)
            </h3>
            <ol className="space-y-1 text-[var(--admin-text-secondary)] list-decimal list-inside">
              <li>Topik dari antrian dijalankan langsung dari panel ini atau pemicu terjadwal</li>
              <li>Sistem memanggil Groq API untuk menyusun draf artikel terstruktur</li>
              <li>
                AI Image Generator membuat gambar utama lalu mengunggahnya ke{' '}
                <strong className="text-[var(--admin-text)]">Cloudinary CDN</strong>
              </li>
              <li>
                Artikel langsung tersimpan ke database{' '}
                <strong className="text-[var(--admin-text)]">Cloudflare D1</strong> dengan status{' '}
                <strong className="text-[var(--admin-text)]">Draft</strong> (aman bagi review Google AdSense)
              </li>
              <li>
                Editor meninjau, menyunting, dan menerbitkan artikel dari menu{' '}
                <strong className="text-[var(--admin-text)]">Semua Artikel</strong> secara instan tanpa rebuild
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  )
}
