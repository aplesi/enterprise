'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  ExternalLink,
  KeyRound,
  Link2,
  Plus,
  Power,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type {
  RouterAccountQuotaResult,
  RouterHealthStatus,
  RouterStorageSource,
  SanitizedRouterAccount,
} from '@/types'

interface OAuthSessionState {
  authUrl: string
  state: string
  redirectUri: string
  mode: 'auto_popup' | 'manual_copy'
  expiresInSec: number
}

interface NoticeBanner {
  type: 'success' | 'error' | 'info'
  message: string
}

const MODEL_LABELS: Record<string, string> = {
  'gemini-3.1-flash-image': 'Gambar (Gemini 3.1 Flash Image)',
  'gemini-3-flash': 'Teks Cepat (Gemini 3 Flash)',
  'claude-sonnet-4-6': 'Artikel (Claude Sonnet 4.6)',
  'claude-opus-4-6-thinking': 'Thinking (Claude Opus 4.6)',
  'gemini-2.5-pro': 'Pro (Gemini 2.5 Pro)',
}

function formatDateTimeId(iso?: string | null): string {
  if (!iso) return '-'
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return '-'
  return parsed.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatCooldownRemaining(cooldownUntilMs: number | null, nowMs: number): string {
  if (!cooldownUntilMs || cooldownUntilMs <= nowMs) return ''
  const sec = Math.max(1, Math.ceil((cooldownUntilMs - nowMs) / 1000))
  if (sec < 60) return `${sec} detik`
  const min = Math.ceil(sec / 60)
  return `${min} menit`
}

function getQuotaBarColor(percent: number | null): string {
  if (percent === null) return 'bg-[var(--admin-border-strong)]'
  if (percent >= 50) return 'bg-emerald-500'
  if (percent >= 20) return 'bg-amber-500'
  return 'bg-red-500'
}

export default function AiAccountsPage() {
  const [accounts, setAccounts] = useState<SanitizedRouterAccount[]>([])
  const [totalAccounts, setTotalAccounts] = useState(0)
  const [activeAccounts, setActiveAccounts] = useState(0)
  const [storageSource, setStorageSource] = useState<RouterStorageSource>('env_secret_fallback')
  const [health, setHealth] = useState<RouterHealthStatus | null>(null)
  const [quotaMap, setQuotaMap] = useState<Record<string, RouterAccountQuotaResult>>({})
  const [lastQuotaCheckedAt, setLastQuotaCheckedAt] = useState<string | null>(null)

  const [loading, setLoading] = useState(true)
  const [checkingAllQuota, setCheckingAllQuota] = useState(false)
  const [checkingAccountEmail, setCheckingAccountEmail] = useState<string | null>(null)
  const [mutatingEmail, setMutatingEmail] = useState<string | null>(null)
  const [confirmDeleteEmail, setConfirmDeleteEmail] = useState<string | null>(null)
  const [syncingEnv, setSyncingEnv] = useState(false)
  const [notice, setNotice] = useState<NoticeBanner | null>(null)
  const [nowMs, setNowMs] = useState<number>(() => Date.now())

  // State modal OAuth
  const [oauthModalOpen, setOauthModalOpen] = useState(false)
  const [oauthTargetLabel, setOauthTargetLabel] = useState<string | null>(null)
  const [oauthSession, setOauthSession] = useState<OAuthSessionState | null>(null)
  const [oauthLoading, setOauthLoading] = useState(false)
  const [oauthExchanging, setOauthExchanging] = useState(false)
  const [callbackInput, setCallbackInput] = useState('')

  const loadAccounts = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const res = await fetch(`/api/admin/router-accounts?_t=${Date.now()}`, {
        cache: 'no-store',
      })
      const json = (await res.json()) as {
        success: boolean
        error?: string
        data?: {
          accounts: SanitizedRouterAccount[]
          totalAccounts: number
          activeAccounts: number
          storageSource: RouterStorageSource
          health: RouterHealthStatus | null
        }
      }

      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error || 'Gagal memuat daftar akun AI Router')
      }

      setAccounts(json.data.accounts)
      setTotalAccounts(json.data.totalAccounts)
      setActiveAccounts(json.data.activeAccounts)
      setStorageSource(json.data.storageSource)
      setHealth(json.data.health)
      setNowMs(Date.now())
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal memuat daftar akun AI Router',
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAccounts()
  }, [loadAccounts])

  const submitOAuthExchange = useCallback(
    async (payload: { callbackUrl?: string; code?: string; state?: string }) => {
      setOauthExchanging(true)
      setNotice(null)
      try {
        const res = await fetch('/api/admin/router-accounts/oauth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'exchange',
            ...payload,
          }),
        })
        const json = (await res.json()) as {
          success: boolean
          error?: string
          data?: {
            action: 'created' | 'updated'
            account: SanitizedRouterAccount
          }
        }

        if (!res.ok || !json.success || !json.data) {
          throw new Error(json.error || 'Gagal menukarkan kode OAuth Google')
        }

        const verb = json.data.action === 'created' ? 'ditambahkan' : 'diperbarui (re-login)'
        setNotice({
          type: 'success',
          message: `Akun ${json.data.account.email} (${json.data.account.projectId}) berhasil ${verb} ke pool Cloudflare 24/7.`,
        })
        setOauthModalOpen(false)
        setOauthSession(null)
        setCallbackInput('')
        setOauthTargetLabel(null)
        await loadAccounts(true)
      } catch (err) {
        setNotice({
          type: 'error',
          message: err instanceof Error ? err.message : 'Gagal menyimpan akun Google OAuth',
        })
      } finally {
        setOauthExchanging(false)
      }
    },
    [loadAccounts]
  )

  useEffect(() => {
    if (!oauthModalOpen) return

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return
      const payload = event.data as
        | {
            type?: string
            code?: string
            state?: string
            error?: string
            errorDescription?: string
          }
        | undefined

      if (!payload || payload.type !== 'aplesi_ag_oauth_callback') return

      if (payload.error && !payload.code) {
        setNotice({
          type: 'error',
          message: `Otorisasi Google dibatalkan: ${payload.errorDescription || payload.error}`,
        })
        return
      }

      if (payload.code && payload.state) {
        void submitOAuthExchange({
          code: payload.code,
          state: payload.state,
        })
      }
    }

    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [oauthModalOpen, submitOAuthExchange])

  const openOAuthModal = async (reloginEmail?: string) => {
    setOauthModalOpen(true)
    setOauthTargetLabel(reloginEmail ?? null)
    setCallbackInput('')
    setOauthLoading(true)
    setNotice(null)

    try {
      const res = await fetch('/api/admin/router-accounts/oauth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'authorize' }),
      })
      const json = (await res.json()) as {
        success: boolean
        error?: string
        data?: OAuthSessionState
      }

      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error || 'Gagal membuat link otorisasi OAuth Google')
      }

      setOauthSession(json.data)
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menyiapkan sesi OAuth Google',
      })
      setOauthSession(null)
    } finally {
      setOauthLoading(false)
    }
  }

  const handleOpenGooglePopup = () => {
    if (!oauthSession?.authUrl) return
    const width = 560
    const height = 720
    const left = Math.max(0, window.screenX + (window.outerWidth - width) / 2)
    const top = Math.max(0, window.screenY + (window.outerHeight - height) / 2)
    window.open(
      oauthSession.authUrl,
      'aplesi_antigravity_oauth',
      `width=${width},height=${height},left=${left},top=${top},popup=yes`
    )
  }

  const handleCheckQuota = async (email?: string) => {
    if (email) {
      setCheckingAccountEmail(email)
    } else {
      setCheckingAllQuota(true)
    }
    setNotice(null)

    try {
      const res = await fetch('/api/admin/router-accounts/quota', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(email ? { email } : {}),
      })
      const json = (await res.json()) as {
        success: boolean
        error?: string
        data?: {
          checkedAt: string
          totalChecked: number
          results: RouterAccountQuotaResult[]
        }
      }

      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error || 'Gagal memeriksa kuota akun Google')
      }

      const checkedResults = json.data.results
      setQuotaMap((prev) => {
        const next = { ...prev }
        for (const item of checkedResults) {
          next[item.email.toLowerCase()] = item
        }
        return next
      })
      setLastQuotaCheckedAt(json.data.checkedAt)

      const revokedCount = checkedResults.filter((item) => item.authStatus === 'revoked').length
      if (revokedCount > 0) {
        setNotice({
          type: 'error',
          message: `Pengecekan kuota selesai (${checkedResults.length} akun), tetapi ${revokedCount} akun berstatus token kedaluwarsa/revoked. Segera klik Re-login pada akun tersebut.`,
        })
      } else {
        setNotice({
          type: 'success',
          message: `Status kuota real-time untuk ${checkedResults.length} akun berhasil diperbarui.`,
        })
      }
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal mengecek kuota akun',
      })
    } finally {
      setCheckingAllQuota(false)
      setCheckingAccountEmail(null)
    }
  }

  const handleToggleAccount = async (account: SanitizedRouterAccount) => {
    setMutatingEmail(account.email)
    setNotice(null)
    try {
      const nextActive = !account.isActive
      const res = await fetch('/api/admin/router-accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: account.email,
          isActive: nextActive,
        }),
      })
      const json = (await res.json()) as { success: boolean; error?: string }
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal mengubah status akun')
      }
      setNotice({
        type: 'success',
        message: `Akun ${account.email} sekarang ${nextActive ? 'diaktifkan' : 'dinonaktifkan'}.`,
      })
      await loadAccounts(true)
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal memperbarui status akun',
      })
    } finally {
      setMutatingEmail(null)
    }
  }

  const handleAdjustPriority = async (account: SanitizedRouterAccount, delta: -1 | 1) => {
    const nextPriority = Math.max(1, account.priority + delta)
    if (nextPriority === account.priority) return

    setMutatingEmail(account.email)
    setNotice(null)
    try {
      const res = await fetch('/api/admin/router-accounts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: account.email,
          priority: nextPriority,
        }),
      })
      const json = (await res.json()) as { success: boolean; error?: string }
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal mengubah prioritas akun')
      }
      await loadAccounts(true)
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal mengubah prioritas akun',
      })
    } finally {
      setMutatingEmail(null)
    }
  }

  const handleDeleteAccount = async (email: string) => {
    setMutatingEmail(email)
    setNotice(null)
    try {
      const res = await fetch(
        `/api/admin/router-accounts?email=${encodeURIComponent(email)}`,
        { method: 'DELETE' }
      )
      const json = (await res.json()) as {
        success: boolean
        error?: string
        data?: {
          remainingCount: number
          totalAccounts?: number
          activeAccounts?: number
          accounts?: SanitizedRouterAccount[]
        }
      }
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal menghapus akun')
      }
      setConfirmDeleteEmail(null)
      setQuotaMap((prev) => {
        const next = { ...prev }
        delete next[email.toLowerCase()]
        return next
      })
      if (Array.isArray(json.data?.accounts)) {
        const nextAccounts = json.data.accounts
        setAccounts(nextAccounts)
        setTotalAccounts(json.data.totalAccounts ?? nextAccounts.length)
        setActiveAccounts(
          json.data.activeAccounts ?? nextAccounts.filter((item) => item.isActive).length
        )
      } else {
        setAccounts((prev) => {
          const next = prev.filter(
            (item) => item.email.trim().toLowerCase() !== email.trim().toLowerCase()
          )
          setTotalAccounts(next.length)
          setActiveAccounts(next.filter((item) => item.isActive).length)
          return next
        })
      }
      setNotice({
        type: 'success',
        message: `Akun ${email} berhasil dihapus dari pool Worker. Tersisa ${json.data?.remainingCount ?? 0} akun.`,
      })
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menghapus akun',
      })
    } finally {
      setMutatingEmail(null)
    }
  }

  const handleSyncFromEnv = async (mode: 'merge' | 'reset') => {
    setSyncingEnv(true)
    setNotice(null)
    try {
      const res = await fetch('/api/admin/router-accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync-env', mode }),
      })
      const json = (await res.json()) as {
        success: boolean
        error?: string
        data?: { added: number; updated: number; total: number }
      }
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error || 'Gagal melakukan sinkronisasi dengan env secret')
      }
      setNotice({
        type: 'success',
        message: `Sinkronisasi (${mode === 'merge' ? 'Gabung Aman' : 'Reset ke Env'}) selesai: +${json.data.added} baru, ${json.data.updated} diperbarui, total ${json.data.total} akun.`,
      })
      await loadAccounts(true)
    } catch (err) {
      setNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menyinkronkan akun dari Env Secret',
      })
    } finally {
      setSyncingEnv(false)
    }
  }

  const revokedAccountsCount = Object.values(quotaMap).filter(
    (item) => item.authStatus === 'revoked'
  ).length

  return (
    <div className="w-full space-y-6">
      {/* Header & Aksi Utama */}
      <div className="admin-card p-5 md:p-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--admin-accent-text)]">
            <Sparkles className="h-4 w-4 shrink-0" />
            Cloudflare Edge Pool 24/7 (Mandiri)
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--admin-text)] mt-1">
            Manajemen Akun Google AI Router
          </h1>
          <p className="text-sm text-[var(--admin-text-secondary)] mt-1 leading-relaxed">
            Tambah, hapus, nonaktifkan, atau cek kuota akun Google Antigravity langsung dari panel
            tanpa bergantung pada 9Router lokal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 xl:justify-end shrink-0">
          <button
            type="button"
            onClick={() => void openOAuthModal()}
            className="admin-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm"
          >
            <Plus className="h-4 w-4" />
            Hubungkan Akun Google
          </button>

          <button
            type="button"
            onClick={() => void handleCheckQuota()}
            disabled={checkingAllQuota || accounts.length === 0}
            className="admin-btn-secondary inline-flex items-center gap-2 px-3.5 py-2 text-sm disabled:opacity-45"
          >
            <Activity
              className={cn(
                'h-4 w-4 text-[var(--admin-accent)]',
                checkingAllQuota && 'animate-spin'
              )}
            />
            {checkingAllQuota ? 'Mengecek Kuota...' : 'Cek Semua Kuota'}
          </button>

          <button
            type="button"
            onClick={() => void handleSyncFromEnv('merge')}
            disabled={syncingEnv}
            title="Gabungkan akun dari secret ANTIGRAVITY_ACCOUNTS tanpa menimpa akun OAuth baru"
            className="admin-btn-secondary inline-flex items-center gap-2 px-3.5 py-2 text-sm disabled:opacity-45"
          >
            <RefreshCw className={cn('h-4 w-4', syncingEnv && 'animate-spin')} />
            Sync Env (Merge)
          </button>

          <Link
            href="/admin/settings"
            className="admin-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-sm"
          >
            Pengaturan Router
          </Link>
        </div>
      </div>

      {/* Banner Notifikasi */}
      {notice && (
        <div
          className={cn(
            'rounded-xl border px-4 py-3.5 text-sm font-medium flex items-start justify-between gap-3',
            notice.type === 'success' &&
              'border-[var(--admin-accent)]/30 bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]',
            notice.type === 'error' &&
              'border-[var(--admin-danger)]/30 bg-[var(--admin-danger-soft)] text-[var(--admin-danger)]',
            notice.type === 'info' &&
              'border-[var(--admin-border)] bg-[var(--admin-info-soft)] text-[var(--admin-info-text)]'
          )}
        >
          <div className="flex items-start gap-2.5">
            {notice.type === 'error' ? (
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            )}
            <span>{notice.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="opacity-70 hover:opacity-100 shrink-0"
            aria-label="Tutup notifikasi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Ringkasan Status Edge & Pool */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="admin-card p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-muted)]">
            Status Cloudflare Worker
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-lg font-bold text-[var(--admin-text)]">
              {health?.status === 'online' ? 'Online 24/7' : loading ? 'Memuat...' : 'Perlu Cek'}
            </span>
            <span
              className={cn(
                'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                health?.status === 'online'
                  ? 'bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]'
                  : 'bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)]'
              )}
            >
              {health?.version ? `v${health.version}` : 'Edge'}
            </span>
          </div>
          <div className="mt-2 text-xs text-[var(--admin-text-secondary)]">
            Sumber data:{' '}
            <span className="text-[var(--admin-text)] font-medium">
              {storageSource === 'kv' ? 'Cloudflare KV (Terenkripsi)' : 'Env Secret Fallback'}
            </span>
          </div>
        </div>

        <div className="admin-card p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-muted)]">
            Pool Akun Aktif
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[var(--admin-accent-text)]">
              {activeAccounts}
            </span>
            <span className="text-sm text-[var(--admin-text-secondary)] font-medium">
              / {totalAccounts} akun terdaftar
            </span>
          </div>
          <div className="mt-2 text-xs text-[var(--admin-text-muted)]">
            Rotasi round-robin otomatis + auto-skip cooldown 429
          </div>
        </div>

        <div className="admin-card p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-muted)]">
            Keamanan &amp; OAuth
          </div>
          <div className="mt-2 flex items-center gap-2 text-sm font-semibold text-[var(--admin-text)]">
            <ShieldCheck
              className={cn(
                'h-4 w-4 shrink-0',
                health?.encryptionConfigured
                  ? 'text-[var(--admin-accent-text)]'
                  : 'text-[var(--admin-warning-text)]'
              )}
            />
            {health?.encryptionConfigured ? 'AES-256-GCM Aktif' : 'Kunci Enkripsi Fallback'}
          </div>
          <div className="mt-2 text-xs text-[var(--admin-text-secondary)] flex items-center gap-1.5">
            <KeyRound className="h-3.5 w-3.5 text-[var(--admin-accent)] shrink-0" />
            {health?.oauthConfigured
              ? 'Client ID Google OAuth siap'
              : 'Cek secret ANTIGRAVITY_CLIENT_ID'}
          </div>
        </div>

        <div className="admin-card p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-muted)]">
            Kesehatan Token &amp; Kuota
          </div>
          <div className="mt-2 text-lg font-bold">
            {revokedAccountsCount > 0 ? (
              <span className="text-[var(--admin-danger)]">
                {revokedAccountsCount} Perlu Re-login
              </span>
            ) : lastQuotaCheckedAt ? (
              <span className="text-[var(--admin-accent-text)]">Semua Terverifikasi</span>
            ) : (
              <span className="text-[var(--admin-text)]">Belum Dicek</span>
            )}
          </div>
          <div className="mt-2 text-xs text-[var(--admin-text-muted)]">
            {lastQuotaCheckedAt
              ? `Terakhir dicek: ${formatDateTimeId(lastQuotaCheckedAt)}`
              : 'Klik "Cek Semua Kuota" untuk menarik data Google'}
          </div>
        </div>
      </div>

      {/* Daftar Akun */}
      {loading ? (
        <div className="admin-card p-8 text-center text-sm text-[var(--admin-text-secondary)]">
          Memuat daftar akun Google AI Router dari Cloudflare Worker...
        </div>
      ) : accounts.length === 0 ? (
        <div className="admin-card p-8 text-center space-y-2">
          <p className="text-base font-semibold text-[var(--admin-text)]">
            Belum ada akun Google Antigravity di pool Worker
          </p>
          <p className="text-sm text-[var(--admin-text-secondary)] max-w-lg mx-auto">
            Klik &ldquo;Hubungkan Akun Google&rdquo; untuk login OAuth atau klik &ldquo;Sync Env
            (Merge)&rdquo; jika secret{' '}
            <code className="rounded border border-[var(--admin-border)] bg-[var(--admin-surface-muted)] px-1.5 py-0.5 font-mono text-xs text-[var(--admin-text)]">
              ANTIGRAVITY_ACCOUNTS
            </code>{' '}
            sudah terpasang di Cloudflare.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {accounts.map((account) => {
            const quota = quotaMap[account.email.toLowerCase()]
            const cooldownText = formatCooldownRemaining(account.cooldownUntilMs, nowMs)
            const isMutating = mutatingEmail === account.email
            const isCheckingQuota = checkingAccountEmail === account.email
            const isRevoked = quota?.authStatus === 'revoked'
            const isQuotaError = quota?.authStatus === 'error'

            return (
              <div
                key={account.email}
                className={cn(
                  'admin-card p-4 md:p-5 transition-opacity',
                  isRevoked && 'border-[var(--admin-danger)]/50',
                  !account.isActive && !isRevoked && 'opacity-70'
                )}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  {/* Info Utama Akun */}
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-md border border-[var(--admin-border-strong)] bg-[var(--admin-surface-muted)] px-2 py-0.5 text-xs font-mono font-semibold text-[var(--admin-text)]">
                        #{account.priority}
                      </span>
                      <h2 className="text-base font-semibold text-[var(--admin-text)] break-all">
                        {account.email}
                      </h2>

                      {isRevoked ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--admin-danger-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--admin-danger)]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Token Kedaluwarsa — Perlu Re-login
                        </span>
                      ) : !account.isActive ? (
                        <span className="inline-flex items-center rounded-full bg-[var(--admin-surface-muted)] px-2.5 py-0.5 text-xs font-semibold text-[var(--admin-text-muted)]">
                          Nonaktif
                        </span>
                      ) : cooldownText ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--admin-warning-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--admin-warning-text)]">
                          <Clock className="h-3.5 w-3.5" />
                          Cooldown {cooldownText}
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-[var(--admin-accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--admin-accent-text)]">
                          Aktif
                        </span>
                      )}

                      {isQuotaError && quota?.errorMessage && (
                        <span className="inline-flex items-center rounded-full bg-[var(--admin-warning-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--admin-warning-text)]">
                          Error cek kuota
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[var(--admin-text-secondary)]">
                      <span>
                        Project ID:{' '}
                        <code className="rounded border border-[var(--admin-border)] bg-[var(--admin-surface-muted)] px-1.5 py-0.5 text-[var(--admin-accent-text)] font-mono font-medium">
                          {account.projectId}
                        </code>
                      </span>
                      <span>
                        Mask:{' '}
                        <span className="text-[var(--admin-text)] font-medium">
                          {account.maskedEmail}
                        </span>
                      </span>
                      {account.updatedAt && (
                        <span>
                          Diperbarui:{' '}
                          <span className="text-[var(--admin-text)] font-medium">
                            {formatDateTimeId(account.updatedAt)}
                          </span>
                        </span>
                      )}
                    </div>

                    {quota?.errorMessage && (
                      <p className="text-xs font-medium text-[var(--admin-danger)] mt-1">
                        {quota.errorMessage}
                      </p>
                    )}
                  </div>

                  {/* Tombol Aksi Per Akun */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <div className="inline-flex items-center rounded-lg border border-[var(--admin-border-strong)] bg-[var(--admin-surface)]">
                      <button
                        type="button"
                        disabled={isMutating || account.priority <= 1}
                        onClick={() => void handleAdjustPriority(account, -1)}
                        title="Naikkan prioritas rotasi"
                        className="p-1.5 text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-text)] rounded-l-lg disabled:opacity-35"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isMutating}
                        onClick={() => void handleAdjustPriority(account, 1)}
                        title="Turunkan prioritas rotasi"
                        className="p-1.5 text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-text)] rounded-r-lg border-l border-[var(--admin-border)] disabled:opacity-35"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={isCheckingQuota || checkingAllQuota}
                      onClick={() => void handleCheckQuota(account.email)}
                      className="admin-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold disabled:opacity-45"
                    >
                      <Activity
                        className={cn(
                          'h-3.5 w-3.5 text-[var(--admin-accent)]',
                          isCheckingQuota && 'animate-spin'
                        )}
                      />
                      Cek Kuota
                    </button>

                    <button
                      type="button"
                      onClick={() => void openOAuthModal(account.email)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors',
                        isRevoked
                          ? 'admin-btn-danger'
                          : 'border-[var(--admin-border-strong)] bg-[var(--admin-info-soft)] text-[var(--admin-info-text)] hover:opacity-85'
                      )}
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      Re-login
                    </button>

                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => void handleToggleAccount(account)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-45',
                        account.isActive
                          ? 'border-amber-500/30 bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)] hover:opacity-85'
                          : 'border-[var(--admin-accent)]/30 bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)] hover:opacity-85'
                      )}
                    >
                      <Power className="h-3.5 w-3.5" />
                      {account.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>

                    {confirmDeleteEmail === account.email ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() => void handleDeleteAccount(account.email)}
                          className="admin-btn-danger px-2.5 py-1.5 text-xs font-semibold disabled:opacity-45"
                        >
                          Ya, Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteEmail(null)}
                          className="admin-btn-secondary px-2.5 py-1.5 text-xs"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteEmail(account.email)}
                        title="Hapus akun dari pool"
                        className="admin-btn-danger inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress Bar Kuota Per Model */}
                {quota && quota.models.length > 0 && (
                  <div className="mt-4 pt-3.5 border-t border-[var(--admin-border)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    {quota.models.map((model) => (
                      <div key={model.modelId} className="admin-card-muted p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span
                            className="font-medium text-[var(--admin-text-secondary)] truncate"
                            title={model.modelId}
                          >
                            {MODEL_LABELS[model.modelId] ?? model.modelId}
                          </span>
                          <span className="font-mono font-semibold text-[var(--admin-text)] shrink-0">
                            {model.remainingPercent !== null
                              ? `${model.remainingPercent}%`
                              : 'N/A'}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[var(--admin-border)] overflow-hidden">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all',
                              getQuotaBarColor(model.remainingPercent)
                            )}
                            style={{ width: `${model.remainingPercent ?? 0}%` }}
                          />
                        </div>
                        {model.resetTime && (
                          <div className="text-xs text-[var(--admin-text-muted)] truncate">
                            Reset: {formatDateTimeId(model.resetTime)}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Aksi Lanjutan: Reset ke Env Secret */}
      <div className="admin-card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="text-xs text-[var(--admin-text-secondary)] leading-relaxed">
          <span className="font-semibold text-[var(--admin-text)]">Catatan Sinkronisasi:</span>{' '}
          &ldquo;Sync Env (Merge)&rdquo; menjaga akun baru hasil OAuth di KV. Gunakan Reset hanya
          bila ingin menyamakan seluruh daftar dengan secret Cloudflare{' '}
          <code className="rounded border border-[var(--admin-border)] bg-[var(--admin-surface-muted)] px-1.5 py-0.5 text-[var(--admin-accent-text)] font-mono">
            ANTIGRAVITY_ACCOUNTS
          </code>
          .
        </div>
        <button
          type="button"
          disabled={syncingEnv}
          onClick={() => void handleSyncFromEnv('reset')}
          className="shrink-0 rounded-lg border border-amber-500/35 bg-[var(--admin-warning-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--admin-warning-text)] hover:opacity-85 disabled:opacity-45 transition-opacity"
        >
          Reset Pool ke Env Secret
        </button>
      </div>

      {/* Modal Tambah / Re-login Akun Google OAuth */}
      {oauthModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="admin-card w-full max-w-xl p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-[var(--admin-text)]">
                  {oauthTargetLabel
                    ? `Re-login Akun ${oauthTargetLabel}`
                    : 'Hubungkan Akun Google Baru'}
                </h2>
                <p className="text-xs text-[var(--admin-text-secondary)] mt-1 leading-relaxed">
                  Login via Google OAuth Antigravity, ambil project Cloud Code otomatis, lalu
                  simpan refresh token terenkripsi AES-256-GCM ke Cloudflare KV.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOauthModalOpen(false)
                  setOauthSession(null)
                }}
                className="rounded-lg p-1.5 text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-text)]"
                aria-label="Tutup modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {oauthLoading ? (
              <div className="py-8 text-center text-sm text-[var(--admin-text-secondary)]">
                Menyiapkan sesi &amp; link OAuth Google dari Cloudflare Worker...
              </div>
            ) : oauthSession ? (
              <div className="space-y-4">
                <div className="admin-card-muted p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--admin-accent-text)]">
                      Langkah 1 — Login di Akun Google
                    </span>
                    <span className="rounded-full border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2.5 py-0.5 text-xs font-medium text-[var(--admin-text-secondary)]">
                      {oauthSession.mode === 'auto_popup'
                        ? 'Mode Otomatis (Localhost)'
                        : 'Mode Produksi (Salin Callback)'}
                    </span>
                  </div>

                  <p className="text-xs text-[var(--admin-text-secondary)] leading-relaxed">
                    {oauthSession.mode === 'auto_popup'
                      ? 'Klik tombol di bawah untuk membuka popup login Google. Setelah Anda klik Allow/Izinkan, jendela akan mengirim kode ke panel ini dan tertutup otomatis.'
                      : 'Klik tombol di bawah untuk login Google di tab baru. Setelah selesai, browser akan mengarah ke http://localhost:8080/callback?code=... (tampilan "This site can\'t be reached" adalah NORMAL). Salin seluruh URL di address bar lalu tempelkan pada Langkah 2.'}
                  </p>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleOpenGooglePopup}
                      className="admin-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm"
                    >
                      <ExternalLink className="h-4 w-4" />
                      Buka Halaman Login Google
                    </button>
                    <a
                      href={oauthSession.authUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="admin-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
                    >
                      Buka di Tab Baru
                    </a>
                  </div>
                </div>

                <div className="admin-card-muted p-4 space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--admin-text)]">
                    Langkah 2 — Tempel URL Callback atau Authorization Code
                  </div>
                  <p className="text-xs text-[var(--admin-text-secondary)] leading-relaxed">
                    Mendukung URL lengkap (
                    <code className="font-mono text-[var(--admin-accent-text)]">
                      http://localhost:8080/callback?...
                    </code>
                    ), query string (
                    <code className="font-mono text-[var(--admin-accent-text)]">
                      ?code=...&amp;state=...
                    </code>
                    ), maupun kode mentah (
                    <code className="font-mono text-[var(--admin-accent-text)]">4/0A...</code>).
                    Jika popup otomatis di localhost berhasil, bagian ini tidak perlu diisi.
                  </p>
                  <textarea
                    rows={3}
                    value={callbackInput}
                    onChange={(e) => setCallbackInput(e.target.value)}
                    placeholder="Tempel URL dari address bar browser setelah login Google (contoh: http://localhost:8080/callback?state=...&code=4/0A...)"
                    className="admin-input w-full text-xs font-mono"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => void openOAuthModal(oauthTargetLabel ?? undefined)}
                      className="admin-btn-secondary px-3.5 py-2 text-xs font-semibold"
                    >
                      Muat Ulang State
                    </button>
                    <button
                      type="button"
                      disabled={oauthExchanging || !callbackInput.trim()}
                      onClick={() =>
                        void submitOAuthExchange({
                          callbackUrl: callbackInput,
                          state: oauthSession.state,
                        })
                      }
                      className="admin-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs disabled:opacity-45"
                    >
                      {oauthExchanging ? 'Memproses Token...' : 'Simpan & Verifikasi Akun'}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-4 text-center space-y-3">
                <p className="text-sm font-medium text-[var(--admin-danger)]">
                  Gagal memuat link otorisasi OAuth.
                </p>
                <button
                  type="button"
                  onClick={() => void openOAuthModal(oauthTargetLabel ?? undefined)}
                  className="admin-btn-secondary px-4 py-2 text-xs font-semibold"
                >
                  Coba Lagi
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
