'use client'
// app/admin/(dashboard)/page.tsx
import Link from 'next/link'
import { useState, useEffect } from 'react'
import {
  FileText,
  FileEdit,
  Folder,
  Sparkles,
  Calendar,
  BarChart3,
  DollarSign,
  Users,
  KeyRound,
  PenSquare,
  Settings,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
} from 'lucide-react'
import { KATEGORI_LIST } from '@/config/kategori'

interface ArtikelItem {
  slug: string
  judul: string
  kategori: string
  penulis?: string
  tanggal: string
  status: string
}

interface ArticlesApiResponse {
  data?: ArtikelItem[]
  total?: number
}

export default function AdminDashboard() {
  const [artikelList, setArtikelList] = useState<ArtikelItem[]>([])
  const [totalArtikel, setTotalArtikel] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/articles?limit=500')
      .then((r) => r.json())
      .then((d: ArticlesApiResponse) => {
        const list = d.data ?? []
        setArtikelList(list)
        setTotalArtikel(d.total ?? list.length)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  const publishedCount = artikelList.filter((a) => a.status === 'published').length
  const draftCount = artikelList.filter((a) => a.status !== 'published').length

  const stats = [
    {
      label: 'Total Artikel',
      value: loading ? '—' : String(totalArtikel),
      sub: 'Semua status di D1',
      icon: FileText,
      href: '/admin/artikel',
      tone: 'bg-[var(--admin-info-soft)] text-[var(--admin-info-text)]',
    },
    {
      label: 'Artikel Published',
      value: loading ? '—' : String(publishedCount),
      sub: 'Tayang di situs publik',
      icon: CheckCircle2,
      href: '/admin/artikel',
      tone: 'bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]',
    },
    {
      label: 'Artikel Draft',
      value: loading ? '—' : String(draftCount),
      sub: 'Menunggu review editor',
      icon: FileEdit,
      href: '/admin/artikel',
      tone: 'bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)]',
    },
    {
      label: 'Kategori Aktif',
      value: String(KATEGORI_LIST.length),
      sub: 'Taksonomi APLESI',
      icon: Folder,
      href: '/admin/kategori',
      tone: 'bg-[var(--admin-surface-muted)] text-[var(--admin-text-secondary)]',
    },
  ]

  const pintasanCepat = [
    {
      href: '/admin/artikel/baru',
      icon: PenSquare,
      judul: 'Tulis Artikel Manual',
      deskripsi: 'Buat artikel langsung ke Cloudflare D1 & upload foto Cloudinary.',
    },
    {
      href: '/admin/generate',
      icon: Sparkles,
      judul: 'Generate Artikel AI',
      deskripsi: 'Susun draf artikel terstruktur dengan Groq AI & gambar Cloudinary.',
    },
    {
      href: '/admin/settings',
      icon: Settings,
      judul: 'Pengaturan & Integrasi',
      deskripsi: 'Kelola Groq, Cloudinary, Agen Muse.ai, dan toggle Auto-Publish.',
    },
  ]

  const menuLainnya = [
    { href: '/admin/jadwal', icon: Calendar, judul: 'Jadwal Auto-Post', deskripsi: 'Antrian topik otomatis ke Draft D1' },
    { href: '/admin/kategori', icon: Folder, judul: 'Kategori & Tag', deskripsi: 'Kelola taksonomi & tag artikel' },
    { href: '/admin/analytics', icon: BarChart3, judul: 'Analytics', deskripsi: 'Pantau performa & distribusi konten' },
    { href: '/admin/afiliasi', icon: DollarSign, judul: 'Afiliasi', deskripsi: 'Kelola link afiliasi & klik' },
    { href: '/admin/ai-accounts', icon: KeyRound, judul: 'Akun AI Router', deskripsi: 'OAuth & kuota router gambar' },
    { href: '/admin/pengguna', icon: Users, judul: 'Pengguna', deskripsi: 'Manajemen peran & akses admin' },
  ]

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--admin-text)]">Dashboard</h1>
          <p className="text-sm text-[var(--admin-text-secondary)] mt-1">
            Ringkasan operasional CMS APLESI (Cloudflare D1 &amp; Cloudinary).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/admin/generate" className="admin-btn-secondary inline-flex items-center gap-2 px-3.5 py-2 text-sm">
            <Sparkles className="h-4 w-4" />
            Generate AI
          </Link>
          <Link href="/admin/artikel/baru" className="admin-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm">
            <PenSquare className="h-4 w-4" />
            Tulis Artikel
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon
          return (
            <Link
              key={stat.label}
              href={stat.href}
              className="admin-card p-5 transition-colors hover:border-[var(--admin-border-strong)] block"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--admin-text-secondary)]">{stat.label}</span>
                <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${stat.tone}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 text-2xl font-bold tracking-tight text-[var(--admin-text)]">
                {stat.value}
              </div>
              <p className="mt-1 text-xs text-[var(--admin-text-muted)]">{stat.sub}</p>
            </Link>
          )
        })}
      </div>

      {/* Pintasan Utama */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--admin-text)]">Pintasan Cepat</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {pintasanCepat.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                className="admin-card p-5 transition-colors hover:border-[var(--admin-accent)] group flex flex-col justify-between"
              >
                <div>
                  <div className="h-9 w-9 rounded-lg bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)] flex items-center justify-center mb-3">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--admin-text)] group-hover:text-[var(--admin-accent-text)] transition-colors">
                    {item.judul}
                  </h3>
                  <p className="text-xs text-[var(--admin-text-secondary)] mt-1 leading-relaxed">
                    {item.deskripsi}
                  </p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[var(--admin-accent-text)]">
                  <span>Buka</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            )
          })}
        </div>
      </div>

      {/* Artikel Terbaru */}
      <div className="admin-card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--admin-border)]">
          <div>
            <h2 className="text-sm font-semibold text-[var(--admin-text)]">Artikel Terbaru</h2>
            <p className="text-xs text-[var(--admin-text-muted)] mt-0.5">
              5 artikel terakhir yang diperbarui atau ditambahkan ke D1
            </p>
          </div>
          <Link
            href="/admin/artikel"
            className="text-xs font-semibold text-[var(--admin-accent-text)] hover:underline inline-flex items-center gap-1"
          >
            Lihat semua
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="admin-table w-full text-sm">
            <thead>
              <tr>
                <th className="text-left px-5 py-3 text-xs font-semibold text-[var(--admin-text-secondary)]">Judul</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-[var(--admin-text-secondary)] hidden md:table-cell">Kategori</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-[var(--admin-text-secondary)] hidden sm:table-cell">Tanggal</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-[var(--admin-text-secondary)]">Status</th>
                <th className="text-right px-5 py-3 text-xs font-semibold text-[var(--admin-text-secondary)]">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-xs text-[var(--admin-text-muted)]">
                    Memuat data artikel...
                  </td>
                </tr>
              ) : artikelList.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-xs text-[var(--admin-text-muted)]">
                    Belum ada artikel tersimpan.
                  </td>
                </tr>
              ) : (
                artikelList.slice(0, 5).map((artikel) => {
                  const isPublished = artikel.status === 'published'
                  return (
                    <tr key={artikel.slug}>
                      <td className="px-5 py-3.5">
                        <Link
                          href={`/admin/artikel/${artikel.slug}`}
                          className="font-medium text-[var(--admin-text)] hover:text-[var(--admin-accent-text)] line-clamp-1"
                        >
                          {artikel.judul}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[var(--admin-text-secondary)] hidden md:table-cell">
                        {artikel.kategori}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[var(--admin-text-muted)] hidden sm:table-cell whitespace-nowrap">
                        {artikel.tanggal}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            isPublished
                              ? 'bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]'
                              : 'bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)]'
                          }`}
                        >
                          {isPublished ? 'Published' : 'Draft'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            href={`/admin/artikel/${artikel.slug}`}
                            className="text-xs font-medium text-[var(--admin-text-secondary)] hover:text-[var(--admin-text)]"
                          >
                            Edit
                          </Link>
                          {isPublished && (
                            <Link
                              href={`/artikel/${artikel.slug}`}
                              target="_blank"
                              className="text-[var(--admin-text-muted)] hover:text-[var(--admin-accent-text)]"
                              title="Lihat di situs"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Menu Pendukung */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--admin-text)]">Modul Lainnya</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {menuLainnya.map((menu) => {
            const Icon = menu.icon
            return (
              <Link
                key={menu.href}
                href={menu.href}
                className="admin-card p-4 flex items-start gap-3 transition-colors hover:border-[var(--admin-border-strong)]"
              >
                <div className="h-8 w-8 shrink-0 rounded-lg bg-[var(--admin-surface-muted)] text-[var(--admin-text-secondary)] flex items-center justify-center">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-[var(--admin-text)]">{menu.judul}</h3>
                  <p className="text-xs text-[var(--admin-text-muted)] mt-0.5">{menu.deskripsi}</p>
                </div>
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}
