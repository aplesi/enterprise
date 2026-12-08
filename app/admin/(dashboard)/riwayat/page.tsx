// app/admin/(dashboard)/riwayat/page.tsx
'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  ClipboardList,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  FileText,
  Image as ImageIcon,
  TrendingUp,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface GenerateLog {
  id: number
  topik: string
  kategori: string
  panjang: string
  tone: string
  status: 'pending' | 'success' | 'error' | 'partial'
  slug: string | null
  judul: string | null
  wordCount: number
  hasGambar: boolean
  errorMessage: string | null
  errorStage: string | null
  durationMs: number
  groqTokens: number
  createdAt: string
  publishedAt: string | null
}

interface Stats {
  total: number
  success: number
  error: number
  partial: number
  avgDurationMs: number
  successRate: number
  topErrors: { message: string; count: number }[]
}

const STATUS_CONFIG: Record<
  GenerateLog['status'],
  { label: string; badgeClass: string; icon: typeof CheckCircle2 }
> = {
  success: {
    label: 'Berhasil',
    badgeClass: 'bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]',
    icon: CheckCircle2,
  },
  error: {
    label: 'Gagal',
    badgeClass: 'bg-[var(--admin-danger-soft)] text-[var(--admin-danger)]',
    icon: XCircle,
  },
  partial: {
    label: 'Sebagian',
    badgeClass: 'bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)]',
    icon: AlertTriangle,
  },
  pending: {
    label: 'Pending',
    badgeClass: 'bg-[var(--admin-surface-muted)] text-[var(--admin-text-muted)]',
    icon: Clock,
  },
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`
  return `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`
}

function formatTanggal(iso: string): string {
  if (!iso) return '-'
  const d = new Date(iso)
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function RiwayatGeneratePage() {
  const [logs, setLogs] = useState<GenerateLog[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [filterStatus, setFilterStatus] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const limit = 15

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        limit: String(limit),
        offset: String(page * limit),
      })
      if (filterStatus) params.set('status', filterStatus)

      const [logsRes, statsRes] = await Promise.all([
        fetch(`/api/generate/log?${params}`),
        fetch('/api/generate/log?action=stats'),
      ])

      const logsData = (await logsRes.json()) as {
        success?: boolean
        data?: { logs: GenerateLog[]; total: number }
      }
      const statsData = (await statsRes.json()) as {
        success?: boolean
        data?: Stats
      }

      if (logsData.success && logsData.data) {
        setLogs(logsData.data.logs)
        setTotal(logsData.data.total)
      }
      if (statsData.success && statsData.data) {
        setStats(statsData.data)
      }
    } catch (err) {
      console.error('Gagal memuat riwayat:', err)
    } finally {
      setLoading(false)
    }
  }, [page, filterStatus])

  useEffect(() => {
    void fetchData()
  }, [fetchData])

  const totalPages = Math.ceil(total / limit)

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--admin-text)] flex items-center gap-2.5">
            <ClipboardList className="h-6 w-6 text-[var(--admin-accent)]" />
            Riwayat Generate
          </h1>
          <p className="text-sm text-[var(--admin-text-secondary)] mt-1">
            Log semua aktivitas generate artikel AI
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchData()}
          disabled={loading}
          className="admin-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-sm disabled:opacity-50"
        >
          <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          Refresh
        </button>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Total Generate" value={String(stats.total)} icon={FileText} />
          <StatCard
            label="Berhasil"
            value={`${stats.successRate}%`}
            icon={TrendingUp}
            accent="emerald"
          />
          <StatCard
            label="Rata-rata Waktu"
            value={formatDuration(stats.avgDurationMs)}
            icon={Clock}
          />
          <StatCard label="Gagal" value={String(stats.error)} icon={XCircle} accent="red" />
        </div>
      )}

      {/* Top Errors */}
      {stats && stats.topErrors.length > 0 && (
        <div className="rounded-xl border border-[var(--admin-danger)]/30 bg-[var(--admin-danger-soft)] p-5">
          <h3 className="text-sm font-semibold text-[var(--admin-danger)] mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Error Paling Sering
          </h3>
          <div className="space-y-2">
            {stats.topErrors.map((err, i) => (
              <div key={i} className="flex items-center justify-between gap-4 text-sm">
                <span className="text-[var(--admin-text-secondary)] truncate max-w-lg">
                  {err.message}
                </span>
                <span className="text-[var(--admin-danger)] font-semibold shrink-0">
                  {err.count}x
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter */}
      <div className="flex flex-wrap items-center gap-2">
        {(['', 'success', 'error', 'partial'] as const).map((s) => {
          const active = filterStatus === s
          return (
            <button
              key={s || 'all'}
              type="button"
              onClick={() => {
                setFilterStatus(s)
                setPage(0)
              }}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border',
                active
                  ? 'bg-[var(--admin-accent)] border-[var(--admin-accent)] text-white'
                  : 'bg-[var(--admin-surface)] border-[var(--admin-border-strong)] text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-hover)]'
              )}
            >
              {s === '' ? 'Semua' : STATUS_CONFIG[s].label}
            </button>
          )
        })}
      </div>

      {/* Table */}
      <div className="admin-card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-[var(--admin-accent)]">
            <RefreshCw className="h-6 w-6 animate-spin" />
          </div>
        ) : logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-[var(--admin-text-muted)]">
            <ClipboardList className="h-10 w-10 mb-3 opacity-50" />
            <p className="font-medium text-[var(--admin-text-secondary)]">
              Belum ada riwayat generate
            </p>
            <p className="text-sm mt-1">Mulai generate artikel dari halaman Generate AI</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-table w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-muted)]">
                  <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)]">
                    Status
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)]">
                    Topik / Judul
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)]">
                    Kategori
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)]">
                    Detail
                  </th>
                  <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)]">
                    Waktu
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-border)]">
                {logs.map((log) => {
                  const cfg = STATUS_CONFIG[log.status]
                  const StatusIcon = cfg.icon
                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-[var(--admin-surface-hover)] transition-colors"
                    >
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold',
                            cfg.badgeClass
                          )}
                        >
                          <StatusIcon className="h-3.5 w-3.5" />
                          {cfg.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-[var(--admin-text)] font-medium truncate max-w-xs">
                          {log.judul || log.topik}
                        </div>
                        {log.slug && (
                          <div className="text-[var(--admin-text-muted)] text-xs font-mono mt-0.5">
                            /artikel/{log.slug}
                          </div>
                        )}
                        {log.errorMessage && log.status === 'error' && (
                          <div className="text-[var(--admin-danger)] text-xs mt-1 truncate max-w-xs">
                            {log.errorMessage}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-[var(--admin-text)] font-medium">
                          {log.kategori}
                        </span>
                        <div className="text-[var(--admin-text-muted)] text-xs">
                          {log.panjang} · {log.tone}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3 text-xs text-[var(--admin-text-secondary)]">
                          {log.wordCount > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <FileText className="h-3.5 w-3.5" />
                              {log.wordCount.toLocaleString('id-ID')} kata
                            </span>
                          )}
                          {log.hasGambar && (
                            <span className="inline-flex items-center gap-1 text-[var(--admin-accent-text)] font-medium">
                              <ImageIcon className="h-3.5 w-3.5" />
                              Gambar
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-[var(--admin-text-secondary)] text-xs">
                          {formatTanggal(log.createdAt)}
                        </div>
                        {log.durationMs > 0 && (
                          <div className="text-[var(--admin-text-muted)] text-xs mt-0.5">
                            {formatDuration(log.durationMs)}
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--admin-border)] bg-[var(--admin-surface-muted)]">
            <span className="text-xs text-[var(--admin-text-secondary)]">
              {total} total · Halaman {page + 1} dari {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                className="admin-btn-secondary p-1.5 disabled:opacity-40"
                aria-label="Halaman sebelumnya"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={page >= totalPages - 1}
                className="admin-btn-secondary p-1.5 disabled:opacity-40"
                aria-label="Halaman berikutnya"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function StatCard({
  label,
  value,
  icon: Icon,
  accent,
}: {
  label: string
  value: string
  icon: React.ComponentType<{ className?: string }>
  accent?: 'emerald' | 'red'
}) {
  const accentClass =
    accent === 'emerald'
      ? 'text-[var(--admin-accent-text)]'
      : accent === 'red'
        ? 'text-[var(--admin-danger)]'
        : 'text-[var(--admin-text)]'

  return (
    <div className="admin-card p-4">
      <div className="flex items-center gap-2 mb-2">
        <Icon className={cn('h-4 w-4', accentClass)} />
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-muted)]">
          {label}
        </span>
      </div>
      <div className={cn('text-xl font-bold', accentClass)}>{value}</div>
    </div>
  )
}
