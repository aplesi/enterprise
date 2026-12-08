'use client'

import { useState, useEffect } from 'react'
import {
  Eye,
  Calendar,
  FileText,
  DollarSign,
  TrendingUp,
  Flame,
  Globe,
  Info,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface StatCard {
  label: string
  value: string
  perubahan: string
  naik: boolean
  icon: typeof Eye
}

interface ArtikelPopuler {
  judul: string
  slug: string
  views: number
  kategori: string
}

interface TrafficSource {
  sumber: string
  persentase: number
  warna: string
}

// Simulasi data analytics — production: ambil dari Cloudflare Analytics API / GA4
function generateDataDummy() {
  const statCards: StatCard[] = [
    {
      label: 'Pengunjung Hari Ini',
      value: String(Math.floor(Math.random() * 500 + 200)),
      perubahan: '+12%',
      naik: true,
      icon: Eye,
    },
    {
      label: 'Pengunjung Bulan Ini',
      value: String(Math.floor(Math.random() * 15000 + 5000).toLocaleString('id-ID')),
      perubahan: '+23%',
      naik: true,
      icon: Calendar,
    },
    {
      label: 'Total Artikel',
      value: '48',
      perubahan: '+8 bulan ini',
      naik: true,
      icon: FileText,
    },
    {
      label: 'Pendapatan Afiliasi',
      value: 'Rp 1.240.000',
      perubahan: '+18%',
      naik: true,
      icon: DollarSign,
    },
  ]

  const artikelPopuler: ArtikelPopuler[] = [
    {
      judul: 'Cara Budidaya Ikan Nila untuk Pemula Lengkap',
      slug: 'cara-budidaya-ikan-nila-pemula',
      views: 4823,
      kategori: 'Pembenihan',
    },
    {
      judul: 'Pakan Alternatif Hemat untuk Ikan: Panduan Lengkap',
      slug: 'pakan-alternatif-hemat-ikan',
      views: 3210,
      kategori: 'Pakan',
    },
    {
      judul: 'Mengatasi Penyakit White Spot pada Ikan dengan Cepat',
      slug: 'mengatasi-white-spot-ikan',
      views: 2987,
      kategori: 'Penyakit & Pengobatan',
    },
    {
      judul: 'Sistem Bioflok: Budidaya Ikan Intensif Modern',
      slug: 'sistem-bioflok-ikan',
      views: 2341,
      kategori: 'Manajemen Kolam',
    },
    {
      judul: 'Kolam Terpal vs Kolam Tanah: Mana yang Lebih Untung?',
      slug: 'kolam-terpal-vs-kolam-tanah',
      views: 1876,
      kategori: 'Manajemen Kolam',
    },
  ]

  const trafficSources: TrafficSource[] = [
    { sumber: 'Google Organik', persentase: 58, warna: 'bg-emerald-500' },
    { sumber: 'Langsung', persentase: 18, warna: 'bg-blue-500' },
    { sumber: 'Media Sosial', persentase: 14, warna: 'bg-violet-500' },
    { sumber: 'Referral', persentase: 7, warna: 'bg-amber-500' },
    { sumber: 'Lainnya', persentase: 3, warna: 'bg-zinc-400' },
  ]

  return { statCards, artikelPopuler, trafficSources }
}

const dataGrafik = [
  { hari: 'Sen', nilai: 312 },
  { hari: 'Sel', nilai: 478 },
  { hari: 'Rab', nilai: 392 },
  { hari: 'Kam', nilai: 521 },
  { hari: 'Jum', nilai: 689 },
  { hari: 'Sab', nilai: 445 },
  { hari: 'Min', nilai: 287 },
]

export default function AnalyticsPage() {
  const [periode, setPeriode] = useState<'7d' | '30d' | '90d'>('7d')
  const [data, setData] = useState(() => generateDataDummy())
  const maxNilai = Math.max(...dataGrafik.map((d) => d.nilai))

  useEffect(() => {
    setData(generateDataDummy())
  }, [periode])

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--admin-text)]">
            Analytics
          </h1>
          <p className="text-sm text-[var(--admin-text-secondary)] mt-1">
            Pantau performa pengunjung, artikel populer, dan monetisasi APLESI
          </p>
        </div>
        <div className="flex gap-2">
          {(['7d', '30d', '90d'] as const).map((p) => {
            const active = periode === p
            return (
              <button
                key={p}
                type="button"
                onClick={() => setPeriode(p)}
                className={cn(
                  'px-3 py-1.5 text-xs rounded-lg border font-semibold transition-colors',
                  active
                    ? 'bg-[var(--admin-accent)] border-[var(--admin-accent)] text-white'
                    : 'bg-[var(--admin-surface)] border-[var(--admin-border-strong)] text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-hover)]'
                )}
              >
                {p === '7d' ? '7 Hari' : p === '30d' ? '30 Hari' : '90 Hari'}
              </button>
            )
          })}
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {data.statCards.map((stat) => {
          const Icon = stat.icon
          return (
            <div key={stat.label} className="admin-card p-5">
              <div className="flex items-center justify-between mb-3">
                <Icon className="h-5 w-5 text-[var(--admin-accent)]" />
                <span
                  className={cn(
                    'text-xs font-semibold px-2 py-0.5 rounded-full',
                    stat.naik
                      ? 'bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]'
                      : 'bg-[var(--admin-danger-soft)] text-[var(--admin-danger)]'
                  )}
                >
                  {stat.perubahan}
                </span>
              </div>
              <div className="text-xl font-bold text-[var(--admin-text)]">{stat.value}</div>
              <div className="text-xs text-[var(--admin-text-muted)] mt-1">{stat.label}</div>
            </div>
          )
        })}
      </div>

      {/* Grafik Pengunjung */}
      <div className="admin-card p-6">
        <h2 className="text-base font-semibold text-[var(--admin-text)] mb-5 flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-[var(--admin-accent)]" />
          Pengunjung 7 Hari Terakhir
        </h2>
        <div className="flex items-end gap-3 h-44">
          {dataGrafik.map((d, i) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
              <span className="text-xs text-[var(--admin-text-secondary)] font-medium">
                {d.nilai}
              </span>
              <div
                className="w-full bg-[var(--admin-accent)] rounded-t-md transition-opacity hover:opacity-80 cursor-pointer"
                style={{ height: `${(d.nilai / maxNilai) * 100}%`, minHeight: '6px' }}
                title={`${d.hari}: ${d.nilai} pengunjung`}
              />
              <span className="text-xs text-[var(--admin-text-muted)] font-medium">{d.hari}</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-[var(--admin-text-muted)] mt-4 text-center">
          Data simulasi — hubungkan Google Analytics atau Cloudflare Analytics untuk data real
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Artikel Terpopuler */}
        <div className="admin-card p-6">
          <h2 className="text-base font-semibold text-[var(--admin-text)] mb-4 flex items-center gap-2">
            <Flame className="h-5 w-5 text-[var(--admin-warning-text)]" />
            Artikel Terpopuler
          </h2>
          <div className="space-y-4">
            {data.artikelPopuler.map((artikel, i) => (
              <div key={artikel.slug} className="flex items-start gap-3">
                <span
                  className={cn(
                    'shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold',
                    i === 0
                      ? 'bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)]'
                      : i === 1
                        ? 'bg-[var(--admin-info-soft)] text-[var(--admin-info-text)]'
                        : 'bg-[var(--admin-surface-muted)] text-[var(--admin-text-secondary)]'
                  )}
                >
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <a
                    href={`/artikel/${artikel.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-[var(--admin-text)] hover:text-[var(--admin-accent-text)] font-medium line-clamp-1 transition-colors"
                  >
                    {artikel.judul}
                  </a>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-[var(--admin-text-muted)]">
                      {artikel.kategori}
                    </span>
                    <span className="text-xs text-[var(--admin-text-muted)]">·</span>
                    <span className="text-xs font-semibold text-[var(--admin-accent-text)]">
                      {artikel.views.toLocaleString('id-ID')} views
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 bg-[var(--admin-surface-muted)] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[var(--admin-accent)] rounded-full"
                      style={{
                        width: `${(artikel.views / data.artikelPopuler[0].views) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Sumber Traffic */}
        <div className="admin-card p-6">
          <h2 className="text-base font-semibold text-[var(--admin-text)] mb-4 flex items-center gap-2">
            <Globe className="h-5 w-5 text-[var(--admin-accent)]" />
            Sumber Traffic
          </h2>
          <div className="space-y-3.5">
            {data.trafficSources.map((src) => (
              <div key={src.sumber}>
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="text-[var(--admin-text-secondary)] font-medium">
                    {src.sumber}
                  </span>
                  <span className="font-semibold text-[var(--admin-text)]">
                    {src.persentase}%
                  </span>
                </div>
                <div className="h-2 bg-[var(--admin-surface-muted)] rounded-full overflow-hidden">
                  <div
                    className={cn('h-full rounded-full', src.warna)}
                    style={{ width: `${src.persentase}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Pendapatan */}
          <div className="mt-6 pt-5 border-t border-[var(--admin-border)]">
            <h3 className="text-sm font-semibold text-[var(--admin-text)] mb-3 flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-[var(--admin-accent)]" />
              Estimasi Pendapatan
            </h3>
            <div className="space-y-2">
              {[
                {
                  label: 'Google AdSense',
                  nilai: 'Rp 450.000',
                  warna: 'text-[var(--admin-info-text)]',
                },
                {
                  label: 'Komisi Afiliasi',
                  nilai: 'Rp 790.000',
                  warna: 'text-[var(--admin-accent-text)]',
                },
              ].map((item) => (
                <div key={item.label} className="flex justify-between text-sm">
                  <span className="text-[var(--admin-text-secondary)]">{item.label}</span>
                  <span className={cn('font-semibold', item.warna)}>{item.nilai}</span>
                </div>
              ))}
              <div className="flex justify-between text-sm font-bold pt-2 border-t border-[var(--admin-border)]">
                <span className="text-[var(--admin-text)]">Total Bulan Ini</span>
                <span className="text-[var(--admin-accent-text)]">Rp 1.240.000</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Setup GA */}
      <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-info-soft)] p-5 text-sm">
        <div className="flex items-start gap-3">
          <Info className="h-5 w-5 text-[var(--admin-info-text)] shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-[var(--admin-text)] mb-1.5">Setup Analytics Real</h3>
            <p className="text-[var(--admin-text-secondary)] mb-3">
              Data di atas adalah simulasi. Untuk data real, hubungkan salah satu:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="admin-card p-3.5">
                <div className="font-semibold text-[var(--admin-text)]">Google Analytics 4</div>
                <div className="text-xs text-[var(--admin-text-secondary)] mt-1">
                  Tambahkan{' '}
                  <code className="rounded border border-[var(--admin-border)] bg-[var(--admin-surface-muted)] px-1.5 py-0.5 font-mono text-[var(--admin-text)]">
                    NEXT_PUBLIC_GA_ID
                  </code>{' '}
                  di Pengaturan
                </div>
              </div>
              <div className="admin-card p-3.5">
                <div className="font-semibold text-[var(--admin-text)]">Cloudflare Analytics</div>
                <div className="text-xs text-[var(--admin-text-secondary)] mt-1">
                  Aktifkan di Cloudflare Dashboard → Analytics &amp; Logs
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
