'use client'

import { useState, useEffect } from 'react'
import {
  Cloud,
  Mail,
  Lock,
  DollarSign,
  Settings as SettingsIcon,
  Loader2,
  Save,
  XCircle,
  Check,
  Eye,
  EyeOff,
  ExternalLink,
  CheckCircle2,
  Key,
  AlertTriangle,
  Sparkles,
  Image as ImageIcon,
  Bot,
  Copy,
  ShieldCheck,
  Globe,
  Zap,
} from 'lucide-react'
import type { GoogleSeoTestResult } from '@/types'

type SettingsTab = 'muse' | 'media' | 'system'

interface SettingField {
  key: string
  label: string
  placeholder: string
  tipe: 'text' | 'password' | 'url' | 'email'
  required: boolean
  keterangan: string
  link?: string
  linkLabel?: string
}

const SYSTEM_SETTINGS: { grup: string; icon: typeof Cloud; deskripsi?: string; fields: SettingField[] }[] = [
  {
    grup: 'Cloudflare',
    icon: Cloud,
    fields: [
      {
        key: 'CF_ACCOUNT_ID',
        label: 'Cloudflare Account ID',
        placeholder: 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        tipe: 'text',
        required: true,
        keterangan: 'Dari Cloudflare Dashboard → kanan bawah',
      },
      {
        key: 'CF_API_TOKEN',
        label: 'Cloudflare API Token',
        placeholder: 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        tipe: 'password',
        required: true,
        keterangan: 'Dashboard → My Profile → API Tokens',
        link: 'https://dash.cloudflare.com/profile/api-tokens',
        linkLabel: 'Buat API Token',
      },
      {
        key: 'CF_KV_NAMESPACE_ID',
        label: 'KV Namespace ID',
        placeholder: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
        tipe: 'text',
        required: false,
        keterangan: 'Untuk menyimpan pengaturan. Buat via: wrangler kv:namespace create aplesi-kv',
      },
    ],
  },
  {
    grup: 'Email — Newsletter',
    icon: Mail,
    fields: [
      {
        key: 'RESEND_API_KEY',
        label: 'Resend API Key',
        placeholder: 're_xxxxxxxxxxxxxxxxxxxx',
        tipe: 'password',
        required: false,
        keterangan: 'Untuk kirim email newsletter ke subscriber (gratis 3.000 email/bulan)',
        link: 'https://resend.com',
        linkLabel: 'Daftar di resend.com',
      },
      {
        key: 'EMAIL_FROM',
        label: 'Email Pengirim',
        placeholder: 'noreply@aplesi.my.id',
        tipe: 'email',
        required: false,
        keterangan: 'Alamat email pengirim newsletter',
      },
    ],
  },
  {
    grup: 'Admin Panel',
    icon: Lock,
    fields: [
      {
        key: 'ADMIN_EMAIL',
        label: 'Email Admin',
        placeholder: 'admin@aplesi.my.id',
        tipe: 'email',
        required: true,
        keterangan: 'Email untuk login ke panel admin',
      },
      {
        key: 'ADMIN_PASSWORD',
        label: 'Password Admin',
        placeholder: 'min. 12 karakter',
        tipe: 'password',
        required: true,
        keterangan: 'Password harus kuat: huruf besar, angka, dan simbol',
      },
      {
        key: 'NEXTAUTH_SECRET',
        label: 'Session Secret',
        placeholder: 'random string 32 karakter',
        tipe: 'password',
        required: true,
        keterangan: 'Generate dengan: openssl rand -base64 32',
      },
    ],
  },
  {
    grup: 'Analitik & Monetisasi',
    icon: DollarSign,
    fields: [
      {
        key: 'NEXT_PUBLIC_GA_ID',
        label: 'Google Analytics 4 ID',
        placeholder: 'G-XXXXXXXXXX',
        tipe: 'text',
        required: false,
        keterangan: 'Measurement ID dari Google Analytics 4',
      },
      {
        key: 'AFFILIATE_SECRET',
        label: 'Affiliate Secret Key',
        placeholder: 'random string untuk HMAC',
        tipe: 'password',
        required: false,
        keterangan: 'Secret untuk tracking link afiliasi',
      },
    ],
  },
]

const TABS: { id: SettingsTab; label: string; icon: typeof Cloud }[] = [
  { id: 'muse', label: 'Agen Muse.ai & Google SEO', icon: Bot },
  { id: 'media', label: 'Media (Cloudinary)', icon: ImageIcon },
  { id: 'system', label: 'Cloudflare & Sistem', icon: Cloud },
]

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>('muse')
  const [values, setValues] = useState<Record<string, string>>({})
  const [show, setShow] = useState<Record<string, boolean>>({})
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<Record<string, boolean>>({})
  const [error, setError] = useState('')
  const [globalSavedMsg, setGlobalSavedMsg] = useState('')

  // Cloudinary state
  const [testingCloudinary, setTestingCloudinary] = useState(false)
  const [cloudinaryTestResult, setCloudinaryTestResult] = useState<{ success: boolean; message: string } | null>(null)

  // Muse.ai Agent state
  const [copiedField, setCopiedField] = useState<string | null>(null)

  // Google SEO (GSC, GA4, Keyword Planner) state
  const [testingGoogleSeo, setTestingGoogleSeo] = useState<'gsc' | 'ga4' | 'google_ads' | null>(null)
  const [connectingGoogleOAuth, setConnectingGoogleOAuth] = useState(false)
  const [googleSeoTestResult, setGoogleSeoTestResult] = useState<GoogleSeoTestResult | null>(null)

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => r.json())
      .then((data: { success?: boolean; data?: Record<string, string> }) => {
        if (data.success) {
          setValues(data.data || {})
        }
      })
      .catch(() => {})
  }, [])

  async function simpanSemua() {
    setSaving(true)
    setError('')
    setGlobalSavedMsg('')
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      })
      const data = (await res.json()) as { success?: boolean; error?: string }
      if (!data.success) throw new Error(data.error || 'Gagal menyimpan pengaturan')
      const allKeys = Object.fromEntries(Object.keys(values).map((k) => [k, true]))
      setSaved(allKeys)
      setGlobalSavedMsg('Semua pengaturan berhasil disimpan ke Cloudflare KV.')
      setTimeout(() => {
        setSaved({})
        setGlobalSavedMsg('')
      }, 3000)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan')
    } finally {
      setSaving(false)
    }
  }

  async function simpanGoogleSeo() {
    setSaving(true)
    setError('')
    try {
      const payload = {
        GOOGLE_SEO_OAUTH_CLIENT_ID: values['GOOGLE_SEO_OAUTH_CLIENT_ID'] || '',
        GOOGLE_SEO_OAUTH_CLIENT_SECRET: values['GOOGLE_SEO_OAUTH_CLIENT_SECRET'] || '',
        GOOGLE_SEO_OAUTH_REFRESH_TOKEN: values['GOOGLE_SEO_OAUTH_REFRESH_TOKEN'] || '',
        GOOGLE_SERVICE_ACCOUNT_EMAIL: values['GOOGLE_SERVICE_ACCOUNT_EMAIL'] || '',
        GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY: values['GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY'] || '',
        GSC_SITE_URL: values['GSC_SITE_URL'] || 'sc-domain:aplesi.my.id',
        GA4_PROPERTY_ID: values['GA4_PROPERTY_ID'] || '',
        GOOGLE_ADS_DEVELOPER_TOKEN: values['GOOGLE_ADS_DEVELOPER_TOKEN'] || '',
        GOOGLE_ADS_CUSTOMER_ID: values['GOOGLE_ADS_CUSTOMER_ID'] || '',
        GOOGLE_ADS_LOGIN_CUSTOMER_ID: values['GOOGLE_ADS_LOGIN_CUSTOMER_ID'] || '',
        GOOGLE_ADS_CLIENT_ID: values['GOOGLE_ADS_CLIENT_ID'] || '',
        GOOGLE_ADS_CLIENT_SECRET: values['GOOGLE_ADS_CLIENT_SECRET'] || '',
        GOOGLE_ADS_REFRESH_TOKEN: values['GOOGLE_ADS_REFRESH_TOKEN'] || '',
      }
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = (await res.json()) as { success?: boolean; error?: string }
      if (!data.success) throw new Error(data.error || 'Gagal menyimpan pengaturan Google SEO')
      setSaved((prev) => ({
        ...prev,
        GOOGLE_SERVICE_ACCOUNT_EMAIL: true,
        GOOGLE_ADS_DEVELOPER_TOKEN: true,
      }))
      setTimeout(() => {
        setSaved((prev) => {
          const copy = { ...prev }
          delete copy.GOOGLE_SERVICE_ACCOUNT_EMAIL
          delete copy.GOOGLE_ADS_DEVELOPER_TOKEN
          return copy
        })
      }, 3000)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan Google SEO')
    } finally {
      setSaving(false)
    }
  }

  async function testGoogleSeoConnection(service: 'gsc' | 'ga4' | 'google_ads') {
    setTestingGoogleSeo(service)
    setGoogleSeoTestResult(null)
    try {
      const res = await fetch('/api/settings/test-google-seo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service,
          overrides: {
            oauthClientId: values['GOOGLE_SEO_OAUTH_CLIENT_ID'] || '',
            oauthClientSecret: values['GOOGLE_SEO_OAUTH_CLIENT_SECRET'] || '',
            oauthRefreshToken: values['GOOGLE_SEO_OAUTH_REFRESH_TOKEN'] || '',
            serviceAccountEmail: values['GOOGLE_SERVICE_ACCOUNT_EMAIL'] || '',
            serviceAccountPrivateKey: values['GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY'] || '',
            gscSiteUrl: values['GSC_SITE_URL'] || 'sc-domain:aplesi.my.id',
            ga4PropertyId: values['GA4_PROPERTY_ID'] || '',
            googleAdsDeveloperToken: values['GOOGLE_ADS_DEVELOPER_TOKEN'] || '',
            googleAdsCustomerId: values['GOOGLE_ADS_CUSTOMER_ID'] || '',
            googleAdsLoginCustomerId: values['GOOGLE_ADS_LOGIN_CUSTOMER_ID'] || '',
            googleAdsClientId: values['GOOGLE_ADS_CLIENT_ID'] || '',
            googleAdsClientSecret: values['GOOGLE_ADS_CLIENT_SECRET'] || '',
            googleAdsRefreshToken: values['GOOGLE_ADS_REFRESH_TOKEN'] || '',
          },
        }),
      })
      const data = (await res.json()) as GoogleSeoTestResult
      setGoogleSeoTestResult(data)
    } catch (err: unknown) {
      setGoogleSeoTestResult({
        service,
        success: false,
        latencyMs: 0,
        message: err instanceof Error ? err.message : 'Gagal menghubungi server pengujian Google SEO',
      })
    } finally {
      setTestingGoogleSeo(null)
    }
  }

  async function connectGoogleSeoOAuth(service: 'seo' | 'google_ads' = 'seo') {
    setConnectingGoogleOAuth(true)
    setGoogleSeoTestResult(null)
    try {
      const clientId =
        service === 'google_ads'
          ? values['GOOGLE_ADS_CLIENT_ID'] || values['GOOGLE_SEO_OAUTH_CLIENT_ID'] || ''
          : values['GOOGLE_SEO_OAUTH_CLIENT_ID'] || ''
      const clientSecret =
        service === 'google_ads'
          ? values['GOOGLE_ADS_CLIENT_SECRET'] || values['GOOGLE_SEO_OAUTH_CLIENT_SECRET'] || ''
          : values['GOOGLE_SEO_OAUTH_CLIENT_SECRET'] || ''

      const res = await fetch('/api/settings/google-seo-oauth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service,
          clientId,
          clientSecret,
        }),
      })
      const data = (await res.json()) as {
        success?: boolean
        error?: string
        data?: { authUrl?: string }
      }
      if (!res.ok || !data.success || !data.data?.authUrl) {
        throw new Error(data.error || 'Gagal memulai otorisasi Google OAuth 2.0')
      }
      window.location.href = data.data.authUrl
    } catch (err: unknown) {
      setGoogleSeoTestResult({
        service: service === 'google_ads' ? 'google_ads' : 'gsc',
        success: false,
        latencyMs: 0,
        message: err instanceof Error ? err.message : 'Gagal memulai otorisasi Google OAuth 2.0',
      })
      setConnectingGoogleOAuth(false)
    }
  }

  async function testCloudinaryConnection() {
    setTestingCloudinary(true)
    setCloudinaryTestResult(null)
    try {
      const res = await fetch('/api/settings/test-cloudinary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cloudName: values['CLOUDINARY_CLOUD_NAME'] || undefined,
          apiKey: values['CLOUDINARY_API_KEY'] || undefined,
          apiSecret: values['CLOUDINARY_API_SECRET'] || undefined,
        }),
      })
      const data = (await res.json()) as { success?: boolean; message?: string; error?: string }
      setCloudinaryTestResult({
        success: Boolean(data.success),
        message: data.message || data.error || (data.success ? 'Koneksi Cloudinary berhasil!' : 'Koneksi Cloudinary gagal'),
      })
    } catch (err: unknown) {
      setCloudinaryTestResult({
        success: false,
        message: err instanceof Error ? err.message : 'Gagal menghubungi endpoint tes Cloudinary',
      })
    } finally {
      setTestingCloudinary(false)
    }
  }

  async function simpanCloudinary() {
    setSaving(true)
    setError('')
    try {
      const payload = {
        CLOUDINARY_CLOUD_NAME: values['CLOUDINARY_CLOUD_NAME'] || '',
        CLOUDINARY_API_KEY: values['CLOUDINARY_API_KEY'] || '',
        CLOUDINARY_API_SECRET: values['CLOUDINARY_API_SECRET'] || '',
        CLOUDINARY_FOLDER: values['CLOUDINARY_FOLDER'] || 'aplesi/artikel',
      }
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = (await res.json()) as { success?: boolean; error?: string }
      if (!data.success) throw new Error(data.error || 'Gagal menyimpan pengaturan Cloudinary')
      setSaved((prev) => ({
        ...prev,
        CLOUDINARY_CLOUD_NAME: true,
        CLOUDINARY_API_KEY: true,
        CLOUDINARY_API_SECRET: true,
        CLOUDINARY_FOLDER: true,
      }))
      setTimeout(() => {
        setSaved((prev) => {
          const copy = { ...prev }
          delete copy.CLOUDINARY_CLOUD_NAME
          delete copy.CLOUDINARY_API_KEY
          delete copy.CLOUDINARY_API_SECRET
          delete copy.CLOUDINARY_FOLDER
          return copy
        })
      }, 3000)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan Cloudinary')
    } finally {
      setSaving(false)
    }
  }

  function generateSecureToken(prefix: string): string {
    const bytes = new Uint8Array(24)
    crypto.getRandomValues(bytes)
    const hex = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
    return `${prefix}${hex}`
  }

  async function copyToClipboard(fieldId: string, text: string) {
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      setCopiedField(fieldId)
      setTimeout(() => {
        setCopiedField((prev) => (prev === fieldId ? null : prev))
      }, 2000)
    } catch {
      setError('Gagal menyalin ke clipboard. Silakan salin secara manual.')
    }
  }

  async function simpanMuseAgent() {
    setSaving(true)
    setError('')
    try {
      const limitNum = parseInt(values['AGENT_DAILY_DRAFT_LIMIT'] || '3', 10)
      const normalizedLimit = Number.isFinite(limitNum) && limitNum > 0 ? String(limitNum) : '3'
      const allowAutoPublish = values['AGENT_ALLOW_AUTO_PUBLISH'] === 'true' ? 'true' : 'false'
      const payload = {
        MUSE_AGENT_API_KEY: values['MUSE_AGENT_API_KEY'] || '',
        MUSE_WEBHOOK_SECRET: values['MUSE_WEBHOOK_SECRET'] || '',
        AGENT_DAILY_DRAFT_LIMIT: normalizedLimit,
        AGENT_ALLOW_AUTO_PUBLISH: allowAutoPublish,
      }
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = (await res.json()) as { success?: boolean; error?: string }
      if (!data.success) throw new Error(data.error || 'Gagal menyimpan pengaturan Agen Muse.ai')
      setValues((prev) => ({
        ...prev,
        AGENT_DAILY_DRAFT_LIMIT: normalizedLimit,
        AGENT_ALLOW_AUTO_PUBLISH: allowAutoPublish,
      }))
      setSaved((prev) => ({
        ...prev,
        MUSE_AGENT_API_KEY: true,
        MUSE_WEBHOOK_SECRET: true,
        AGENT_DAILY_DRAFT_LIMIT: true,
        AGENT_ALLOW_AUTO_PUBLISH: true,
      }))
      setTimeout(() => {
        setSaved((prev) => {
          const copy = { ...prev }
          delete copy.MUSE_AGENT_API_KEY
          delete copy.MUSE_WEBHOOK_SECRET
          delete copy.AGENT_DAILY_DRAFT_LIMIT
          delete copy.AGENT_ALLOW_AUTO_PUBLISH
          return copy
        })
      }, 3000)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan Agen Muse.ai')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--admin-text)] flex items-center gap-2.5">
            <SettingsIcon className="h-6 w-6 text-[var(--admin-accent-text)]" />
            Pengaturan
          </h1>
          <p className="text-sm text-[var(--admin-text-secondary)] mt-1">
            Seluruh API key dan konfigurasi disimpan aman di Cloudflare KV.
          </p>
        </div>
        <button
          type="button"
          onClick={simpanSemua}
          disabled={saving}
          className="admin-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm disabled:opacity-50"
        >
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Menyimpan...
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              Simpan Semua
            </>
          )}
        </button>
      </div>

      {/* Feedback Alerts */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-[var(--admin-danger)] bg-[var(--admin-danger-soft)] p-4 text-sm text-[var(--admin-danger)]">
          <XCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {globalSavedMsg && (
        <div className="flex items-start gap-3 rounded-xl border border-[var(--admin-accent)] bg-[var(--admin-accent-soft)] p-4 text-sm text-[var(--admin-accent-text)]">
          <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{globalSavedMsg}</span>
        </div>
      )}

      {/* Navigasi Tab Pengaturan */}
      <div className="admin-card p-1.5 flex flex-wrap gap-1">
        {TABS.map((t) => {
          const Icon = t.icon
          const active = activeTab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`flex-1 min-w-[150px] inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[var(--admin-accent)] text-white'
                  : 'text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-text)]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{t.label}</span>
            </button>
          )
        })}
      </div>

      {/* ==================== TAB MEDIA (CLOUDINARY) ==================== */}
      {activeTab === 'media' && (
        <div className="space-y-6">
          {/* Cloudinary Media Storage */}
          <div className="admin-card p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[var(--admin-text)] flex items-center gap-2">
                  <ImageIcon className="h-5 w-5 text-[var(--admin-accent-text)]" />
                  Cloudinary Media Storage
                </h2>
                <p className="text-xs text-[var(--admin-text-secondary)] mt-1">
                  Penyimpanan CDN untuk gambar artikel (upload foto manual, AI, maupun agen Muse.ai) — langsung aktif instan tanpa rebuild.
                </p>
              </div>
              <a
                href="https://console.cloudinary.com/settings/api-keys"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--admin-accent-text)] hover:underline shrink-0"
              >
                Buka Cloudinary Console <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[var(--admin-text-secondary)]">
                    Cloudinary Cloud Name <span className="text-[var(--admin-danger)]">*</span>
                  </label>
                  {saved['CLOUDINARY_CLOUD_NAME'] && (
                    <span className="inline-flex items-center gap-1 text-xs text-[var(--admin-accent-text)] font-semibold">
                      <Check className="h-3.5 w-3.5" /> Tersimpan
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  value={values['CLOUDINARY_CLOUD_NAME'] || ''}
                  onChange={(e) => setValues((prev) => ({ ...prev, CLOUDINARY_CLOUD_NAME: e.target.value }))}
                  placeholder="cth: dxy123abc"
                  className="admin-input w-full text-sm"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[var(--admin-text-secondary)]">
                    Cloudinary Folder
                  </label>
                  {saved['CLOUDINARY_FOLDER'] && (
                    <span className="inline-flex items-center gap-1 text-xs text-[var(--admin-accent-text)] font-semibold">
                      <Check className="h-3.5 w-3.5" /> Tersimpan
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  value={values['CLOUDINARY_FOLDER'] || ''}
                  onChange={(e) => setValues((prev) => ({ ...prev, CLOUDINARY_FOLDER: e.target.value }))}
                  placeholder="aplesi/artikel"
                  className="admin-input w-full text-sm"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[var(--admin-text-secondary)]">
                    Cloudinary API Key <span className="text-[var(--admin-danger)]">*</span>
                  </label>
                  {saved['CLOUDINARY_API_KEY'] && (
                    <span className="inline-flex items-center gap-1 text-xs text-[var(--admin-accent-text)] font-semibold">
                      <Check className="h-3.5 w-3.5" /> Tersimpan
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  value={values['CLOUDINARY_API_KEY'] || ''}
                  onChange={(e) => setValues((prev) => ({ ...prev, CLOUDINARY_API_KEY: e.target.value }))}
                  placeholder="123456789012345"
                  className="admin-input w-full text-sm"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[var(--admin-text-secondary)]">
                    Cloudinary API Secret <span className="text-[var(--admin-danger)]">*</span>
                  </label>
                  {saved['CLOUDINARY_API_SECRET'] && (
                    <span className="inline-flex items-center gap-1 text-xs text-[var(--admin-accent-text)] font-semibold">
                      <Check className="h-3.5 w-3.5" /> Tersimpan
                    </span>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={show['CLOUDINARY_API_SECRET'] ? 'text' : 'password'}
                    value={values['CLOUDINARY_API_SECRET'] || ''}
                    onChange={(e) => setValues((prev) => ({ ...prev, CLOUDINARY_API_SECRET: e.target.value }))}
                    placeholder="xxxxxxxxxxxxxxxxxxxxxxxxxxx"
                    className="admin-input w-full pr-10 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setShow((prev) => ({ ...prev, CLOUDINARY_API_SECRET: !prev['CLOUDINARY_API_SECRET'] }))
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                  >
                    {show['CLOUDINARY_API_SECRET'] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--admin-border)] space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={testCloudinaryConnection}
                  disabled={testingCloudinary}
                  className="admin-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold disabled:opacity-50"
                >
                  {testingCloudinary ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Menguji Koneksi...
                    </>
                  ) : (
                    <>
                      <Zap className="h-4 w-4 text-[var(--admin-accent-text)]" />
                      Tes Koneksi Cloudinary
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={simpanCloudinary}
                  disabled={saving}
                  className="admin-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Simpan Pengaturan Cloudinary
                </button>
              </div>

              {cloudinaryTestResult && (
                <div
                  className={`rounded-lg border p-3.5 text-xs flex items-start gap-2.5 ${
                    cloudinaryTestResult.success
                      ? 'border-[var(--admin-accent)] bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]'
                      : 'border-[var(--admin-danger)] bg-[var(--admin-danger-soft)] text-[var(--admin-danger)]'
                  }`}
                >
                  {cloudinaryTestResult.success ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  )}
                  <span>{cloudinaryTestResult.message}</span>
                </div>
              )}
            </div>
          </div>

        </div>
      )}

      {/* ==================== TAB 3: AGEN MUSE.AI ==================== */}
      {activeTab === 'muse' && (
        <div className="admin-card p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[var(--admin-text)] flex items-center gap-2">
                <Bot className="h-5 w-5 text-[var(--admin-accent-text)]" />
                Integrasi Agen Muse.ai (MCP &amp; REST API)
              </h2>
              <p className="text-xs text-[var(--admin-text-secondary)] mt-1">
                Hubungkan agen Muse.ai secara aman ke portal APLESI melalui MCP Streamable HTTP, REST API v1, dan Webhook HMAC-SHA256.
              </p>
            </div>
            {values['AGENT_ALLOW_AUTO_PUBLISH'] === 'true' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--admin-warning-soft)] px-3 py-1 text-xs font-semibold text-[var(--admin-warning-text)] self-start sm:self-auto shrink-0">
                <AlertTriangle className="h-3.5 w-3.5" />
                Auto-Publish Aktif
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--admin-accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--admin-accent-text)] self-start sm:self-auto shrink-0">
                <ShieldCheck className="h-3.5 w-3.5" />
                Draft-Only &amp; AdSense-Safe
              </span>
            )}
          </div>

          <div className="admin-card-muted p-4 text-xs text-[var(--admin-text-secondary)] space-y-1.5 leading-relaxed">
            <p className="font-semibold text-[var(--admin-text)]">Pagar Keamanan Google AdSense &amp; Editorial:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>
                Default seluruh artikel dari agen <strong className="text-[var(--admin-text)]">muse.ai</strong> masuk sebagai{' '}
                <strong className="text-[var(--admin-warning-text)]">Draft</strong> di{' '}
                <code className="px-1 rounded bg-[var(--admin-surface)] border border-[var(--admin-border)]">/admin/artikel</code>.
              </li>
              <li>
                Wajib lolos <em>quality gate</em> otomatis (<strong className="text-[var(--admin-text)]">minimal 800 kata</strong> &amp; skor mutu{' '}
                <strong className="text-[var(--admin-text)]">≥ 80</strong>) serta kategori valid APLESI.
              </li>
              <li>
                Gambar ilustrasi agen otomatis diunggah dan disimpan ke <strong className="text-[var(--admin-text)]">Cloudinary</strong>.
              </li>
            </ul>
          </div>

          <div className="space-y-4">
            {/* MUSE_AGENT_API_KEY */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[var(--admin-text-secondary)]">
                  Muse Agent API Key <code className="font-normal text-[var(--admin-text-muted)] ml-1">(MUSE_AGENT_API_KEY)</code>
                </label>
                {saved['MUSE_AGENT_API_KEY'] && (
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--admin-accent-text)] font-semibold">
                    <Check className="h-3.5 w-3.5" /> Tersimpan
                  </span>
                )}
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <input
                    type={show['MUSE_AGENT_API_KEY'] ? 'text' : 'password'}
                    value={values['MUSE_AGENT_API_KEY'] || ''}
                    onChange={(e) => setValues((prev) => ({ ...prev, MUSE_AGENT_API_KEY: e.target.value }))}
                    placeholder="apl_agent_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                    className="admin-input w-full pr-10 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setShow((prev) => ({ ...prev, MUSE_AGENT_API_KEY: !prev['MUSE_AGENT_API_KEY'] }))
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                  >
                    {show['MUSE_AGENT_API_KEY'] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const nextKey = generateSecureToken('apl_agent_')
                      setValues((prev) => ({ ...prev, MUSE_AGENT_API_KEY: nextKey }))
                      setShow((prev) => ({ ...prev, MUSE_AGENT_API_KEY: true }))
                    }}
                    className="admin-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                  >
                    <Key className="h-3.5 w-3.5 text-[var(--admin-accent-text)]" />
                    Generate Key
                  </button>
                  <button
                    type="button"
                    onClick={() => copyToClipboard('MUSE_AGENT_API_KEY', values['MUSE_AGENT_API_KEY'] || '')}
                    disabled={!values['MUSE_AGENT_API_KEY']}
                    className="admin-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold disabled:opacity-40"
                  >
                    {copiedField === 'MUSE_AGENT_API_KEY' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[var(--admin-accent-text)]" />
                        Disalin
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Salin
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* MUSE_WEBHOOK_SECRET */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[var(--admin-text-secondary)]">
                  Muse Webhook Secret <code className="font-normal text-[var(--admin-text-muted)] ml-1">(MUSE_WEBHOOK_SECRET)</code>
                </label>
                {saved['MUSE_WEBHOOK_SECRET'] && (
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--admin-accent-text)] font-semibold">
                    <Check className="h-3.5 w-3.5" /> Tersimpan
                  </span>
                )}
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <input
                    type={show['MUSE_WEBHOOK_SECRET'] ? 'text' : 'password'}
                    value={values['MUSE_WEBHOOK_SECRET'] || ''}
                    onChange={(e) => setValues((prev) => ({ ...prev, MUSE_WEBHOOK_SECRET: e.target.value }))}
                    placeholder="apl_whsec_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                    className="admin-input w-full pr-10 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setShow((prev) => ({ ...prev, MUSE_WEBHOOK_SECRET: !prev['MUSE_WEBHOOK_SECRET'] }))
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                  >
                    {show['MUSE_WEBHOOK_SECRET'] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const nextSecret = generateSecureToken('apl_whsec_')
                      setValues((prev) => ({ ...prev, MUSE_WEBHOOK_SECRET: nextSecret }))
                      setShow((prev) => ({ ...prev, MUSE_WEBHOOK_SECRET: true }))
                    }}
                    className="admin-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                  >
                    <Key className="h-3.5 w-3.5 text-[var(--admin-accent-text)]" />
                    Generate Secret
                  </button>
                  <button
                    type="button"
                    onClick={() => copyToClipboard('MUSE_WEBHOOK_SECRET', values['MUSE_WEBHOOK_SECRET'] || '')}
                    disabled={!values['MUSE_WEBHOOK_SECRET']}
                    className="admin-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold disabled:opacity-40"
                  >
                    {copiedField === 'MUSE_WEBHOOK_SECRET' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[var(--admin-accent-text)]" />
                        Disalin
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Salin
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* AGENT_DAILY_DRAFT_LIMIT */}
            <div className="max-w-xs">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[var(--admin-text-secondary)]">
                  Batas Draft Harian Agen
                </label>
                {saved['AGENT_DAILY_DRAFT_LIMIT'] && (
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--admin-accent-text)] font-semibold">
                    <Check className="h-3.5 w-3.5" /> Tersimpan
                  </span>
                )}
              </div>
              <input
                type="number"
                min={1}
                max={20}
                value={values['AGENT_DAILY_DRAFT_LIMIT'] ?? '3'}
                onChange={(e) => setValues((prev) => ({ ...prev, AGENT_DAILY_DRAFT_LIMIT: e.target.value }))}
                placeholder="3"
                className="admin-input w-full text-sm"
              />
              <p className="text-xs text-[var(--admin-text-muted)] mt-1">
                Default <strong>3</strong> draft/hari demi menjaga kualitas konten &amp; keamanan Google AdSense.
              </p>
            </div>

            {/* AGENT_ALLOW_AUTO_PUBLISH Toggle */}
            <div className="admin-card-muted p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--admin-text)]">
                      Izinkan Agen Auto-Publish
                    </span>
                    <code className="text-[11px] font-mono text-[var(--admin-text-muted)]">(AGENT_ALLOW_AUTO_PUBLISH)</code>
                    {saved['AGENT_ALLOW_AUTO_PUBLISH'] && (
                      <span className="inline-flex items-center gap-1 text-xs text-[var(--admin-accent-text)] font-semibold">
                        <Check className="h-3.5 w-3.5" /> Tersimpan
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--admin-text-secondary)] mt-1">
                    Kontrol apakah Jon (muse.ai) hanya boleh membuat Draft (default OFF) atau boleh langsung menerbitkan artikel yang lolos quality gate.
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={values['AGENT_ALLOW_AUTO_PUBLISH'] === 'true'}
                    aria-label="Toggle Izinkan Agen Auto-Publish"
                    onClick={() => {
                      const nextVal = values['AGENT_ALLOW_AUTO_PUBLISH'] === 'true' ? 'false' : 'true'
                      setValues((prev) => ({ ...prev, AGENT_ALLOW_AUTO_PUBLISH: nextVal }))
                    }}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      values['AGENT_ALLOW_AUTO_PUBLISH'] === 'true'
                        ? 'bg-amber-500'
                        : 'bg-[var(--admin-border-strong)]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        values['AGENT_ALLOW_AUTO_PUBLISH'] === 'true' ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                  <span className="text-xs font-bold min-w-[30px]">
                    {values['AGENT_ALLOW_AUTO_PUBLISH'] === 'true' ? (
                      <span className="text-[var(--admin-warning-text)]">ON</span>
                    ) : (
                      <span className="text-[var(--admin-accent-text)]">OFF</span>
                    )}
                  </span>
                </div>
              </div>

              {values['AGENT_ALLOW_AUTO_PUBLISH'] === 'true' ? (
                <div className="flex items-start gap-2.5 rounded-lg border border-[var(--admin-warning-text)] bg-[var(--admin-warning-soft)] p-3 text-xs text-[var(--admin-warning-text)] leading-relaxed">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    <strong>Auto-Publish Aktif</strong> — Jon boleh langsung menayangkan artikel yang lolos quality gate (≥ 800 kata &amp; skor ≥ 80). Disarankan nyalakan hanya setelah Google AdSense disetujui.
                  </span>
                </div>
              ) : (
                <div className="flex items-start gap-2.5 rounded-lg border border-[var(--admin-accent)] bg-[var(--admin-accent-soft)] p-3 text-xs text-[var(--admin-accent-text)] leading-relaxed">
                  <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    <strong>Mode Draft-Only (Aman untuk Review AdSense)</strong> — semua artikel Jon masuk Draft di{' '}
                    <code className="px-1 rounded bg-[var(--admin-surface)] border border-[var(--admin-border)]">/admin/artikel</code>.
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--admin-border)]">
            <button
              type="button"
              onClick={simpanMuseAgent}
              disabled={saving}
              className="admin-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Simpan Pengaturan Agen Muse.ai
            </button>
          </div>

          {/* Endpoint Siap Pakai */}
          <div className="admin-card-muted p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--admin-text-secondary)]">
              Endpoint Siap Pakai
            </h3>
            <div className="space-y-2">
              {(
                [
                  { id: 'ep_mcp', label: 'MCP Streamable HTTP', url: 'https://aplesi.my.id/api/agent/mcp' },
                  { id: 'ep_rest', label: 'REST API v1', url: 'https://aplesi.my.id/api/agent/v1' },
                  { id: 'ep_webhook', label: 'Webhook Receiver (HMAC-SHA256)', url: 'https://aplesi.my.id/api/webhooks' },
                ] as const
              ).map((ep) => (
                <div
                  key={ep.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[var(--admin-text-secondary)]">{ep.label}</div>
                    <code className="text-xs font-mono text-[var(--admin-accent-text)] break-all">{ep.url}</code>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(ep.id, ep.url)}
                    className="admin-btn-secondary inline-flex items-center gap-1.5 self-start sm:self-center shrink-0 px-3 py-1.5 text-xs font-semibold"
                  >
                    {copiedField === ep.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[var(--admin-accent-text)]" />
                        Disalin
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Salin
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Integrasi Google SEO untuk Jon (GSC, GA4 & Keyword Planner) */}
          <div className="pt-5 border-t border-[var(--admin-border)] space-y-5">
            <div>
              <h3 className="text-base font-bold text-[var(--admin-text)] flex items-center gap-2">
                <Globe className="h-5 w-5 text-[var(--admin-accent-text)]" />
                Integrasi Google SEO untuk Jon (GSC, GA4 &amp; Keyword Planner)
              </h3>
              <p className="text-xs text-[var(--admin-text-secondary)] mt-1">
                Menyediakan tool MCP read-only <code className="font-mono">get_gsc_performance</code>,{' '}
                <code className="font-mono">get_ga4_report</code>, dan{' '}
                <code className="font-mono">research_keywords</code>. Google Autocomplete Indonesia langsung aktif tanpa API key.
              </p>
            </div>

            {/* Tahap 1: GSC & GA4 */}
            <div className="admin-card-muted p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--admin-text)]">
                  Tahap 1 — Google Search Console &amp; GA4 (OAuth 2.0 Rekomendasi / Service Account)
                </span>
                {saved['GOOGLE_SERVICE_ACCOUNT_EMAIL'] && (
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--admin-accent-text)] font-semibold">
                    <Check className="h-3.5 w-3.5" /> Tersimpan
                  </span>
                )}
              </div>

              <div className="rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--admin-text)]">
                    OAuth 2.0 Akun Pemilik (aplesi.co@gmail.com) — Langsung Jalan Tanpa Tambah User GSC
                  </span>
                  <button
                    type="button"
                    onClick={() => void connectGoogleSeoOAuth()}
                    disabled={connectingGoogleOAuth}
                    className="admin-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                  >
                    {connectingGoogleOAuth ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Globe className="h-3.5 w-3.5" />
                    )}
                    Hubungkan Akun Google (OAuth)
                  </button>
                </div>
                <p className="text-[11px] text-[var(--admin-text-muted)]">
                  Authorized Redirect URI di Google Cloud Console:{' '}
                  <code className="font-mono text-[var(--admin-accent-text)]">
                    https://aplesi.my.id/api/settings/google-seo-oauth
                  </code>
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-1">
                      OAuth Client ID
                    </label>
                    <input
                      type="text"
                      value={values['GOOGLE_SEO_OAUTH_CLIENT_ID'] || ''}
                      onChange={(e) =>
                        setValues((prev) => ({ ...prev, GOOGLE_SEO_OAUTH_CLIENT_ID: e.target.value }))
                      }
                      placeholder="xxxx.apps.googleusercontent.com"
                      className="admin-input w-full text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-1">
                      OAuth Client Secret
                    </label>
                    <input
                      type={show['GOOGLE_SEO_OAUTH_CLIENT_SECRET'] ? 'text' : 'password'}
                      value={values['GOOGLE_SEO_OAUTH_CLIENT_SECRET'] || ''}
                      onChange={(e) =>
                        setValues((prev) => ({
                          ...prev,
                          GOOGLE_SEO_OAUTH_CLIENT_SECRET: e.target.value,
                        }))
                      }
                      placeholder="GOCSPX-..."
                      className="admin-input w-full text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-1">
                      OAuth Refresh Token (otomatis terisi)
                    </label>
                    <input
                      type={show['GOOGLE_SEO_OAUTH_REFRESH_TOKEN'] ? 'text' : 'password'}
                      value={values['GOOGLE_SEO_OAUTH_REFRESH_TOKEN'] || ''}
                      onChange={(e) =>
                        setValues((prev) => ({
                          ...prev,
                          GOOGLE_SEO_OAUTH_REFRESH_TOKEN: e.target.value,
                        }))
                      }
                      placeholder="1//0g..."
                      className="admin-input w-full text-xs font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-1">
                    Service Account Email
                  </label>
                  <input
                    type="text"
                    value={values['GOOGLE_SERVICE_ACCOUNT_EMAIL'] || ''}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, GOOGLE_SERVICE_ACCOUNT_EMAIL: e.target.value }))
                    }
                    placeholder="aplesi-seo-bot@project-id.iam.gserviceaccount.com"
                    className="admin-input w-full text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-1">
                    GSC Site URL
                  </label>
                  <input
                    type="text"
                    value={values['GSC_SITE_URL'] || ''}
                    onChange={(e) => setValues((prev) => ({ ...prev, GSC_SITE_URL: e.target.value }))}
                    placeholder="sc-domain:aplesi.my.id"
                    className="admin-input w-full text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-1">
                    GA4 Property ID (angka)
                  </label>
                  <input
                    type="text"
                    value={values['GA4_PROPERTY_ID'] || ''}
                    onChange={(e) => setValues((prev) => ({ ...prev, GA4_PROPERTY_ID: e.target.value }))}
                    placeholder="123456789"
                    className="admin-input w-full text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-1">
                  Service Account Private Key (PEM PKCS#8 dari JSON Key Google Cloud)
                </label>
                <textarea
                  rows={3}
                  value={values['GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY'] || ''}
                  onChange={(e) =>
                    setValues((prev) => ({
                      ...prev,
                      GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY: e.target.value,
                    }))
                  }
                  placeholder="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----"
                  className="admin-input w-full text-xs font-mono resize-y"
                />
              </div>
            </div>

            {/* Tahap 2: Google Ads Keyword Planner */}
            <div className="admin-card-muted p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--admin-text)]">
                  Tahap 2 — Google Ads Keyword Planner (Volume &amp; Kompetisi)
                </span>
                <div className="flex items-center gap-2">
                  {(saved['GOOGLE_ADS_REFRESH_TOKEN'] || saved['GOOGLE_ADS_CUSTOMER_ID']) && (
                    <span className="inline-flex items-center gap-1 text-xs text-[var(--admin-accent-text)] font-semibold">
                      <Check className="h-3.5 w-3.5" /> Tersimpan
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => void connectGoogleSeoOAuth('google_ads')}
                    disabled={connectingGoogleOAuth}
                    className="admin-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                  >
                    {connectingGoogleOAuth ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Globe className="h-3.5 w-3.5" />
                    )}
                    Hubungkan Google Ads (OAuth)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-1">
                    Developer Token (Opsional — legacy)
                  </label>
                  <input
                    type={show['GOOGLE_ADS_DEVELOPER_TOKEN'] ? 'text' : 'password'}
                    value={values['GOOGLE_ADS_DEVELOPER_TOKEN'] || ''}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, GOOGLE_ADS_DEVELOPER_TOKEN: e.target.value }))
                    }
                    placeholder="Developer Token Google Ads"
                    className="admin-input w-full text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-1">
                    Customer ID (10 digit tanpa strip)
                  </label>
                  <input
                    type="text"
                    value={values['GOOGLE_ADS_CUSTOMER_ID'] || ''}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, GOOGLE_ADS_CUSTOMER_ID: e.target.value }))
                    }
                    placeholder="1234567890"
                    className="admin-input w-full text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-1">
                    Login Customer ID / MCC (opsional)
                  </label>
                  <input
                    type="text"
                    value={values['GOOGLE_ADS_LOGIN_CUSTOMER_ID'] || ''}
                    onChange={(e) =>
                      setValues((prev) => ({
                        ...prev,
                        GOOGLE_ADS_LOGIN_CUSTOMER_ID: e.target.value,
                      }))
                    }
                    placeholder="9876543210"
                    className="admin-input w-full text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-1">
                    OAuth Client ID
                  </label>
                  <input
                    type="text"
                    value={values['GOOGLE_ADS_CLIENT_ID'] || ''}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, GOOGLE_ADS_CLIENT_ID: e.target.value }))
                    }
                    placeholder="xxxx.apps.googleusercontent.com"
                    className="admin-input w-full text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-1">
                    OAuth Client Secret
                  </label>
                  <input
                    type={show['GOOGLE_ADS_CLIENT_SECRET'] ? 'text' : 'password'}
                    value={values['GOOGLE_ADS_CLIENT_SECRET'] || ''}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, GOOGLE_ADS_CLIENT_SECRET: e.target.value }))
                    }
                    placeholder="GOCSPX-..."
                    className="admin-input w-full text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-1">
                    OAuth Refresh Token
                  </label>
                  <input
                    type={show['GOOGLE_ADS_REFRESH_TOKEN'] ? 'text' : 'password'}
                    value={values['GOOGLE_ADS_REFRESH_TOKEN'] || ''}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, GOOGLE_ADS_REFRESH_TOKEN: e.target.value }))
                    }
                    placeholder="1//0g..."
                    className="admin-input w-full text-sm font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={simpanGoogleSeo}
                disabled={saving}
                className="admin-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Simpan Pengaturan Google SEO
              </button>
              <button
                type="button"
                onClick={() => void testGoogleSeoConnection('gsc')}
                disabled={testingGoogleSeo !== null}
                className="admin-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {testingGoogleSeo === 'gsc' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Tes GSC
              </button>
              <button
                type="button"
                onClick={() => void testGoogleSeoConnection('ga4')}
                disabled={testingGoogleSeo !== null}
                className="admin-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {testingGoogleSeo === 'ga4' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Tes GA4
              </button>
              <button
                type="button"
                onClick={() => void testGoogleSeoConnection('google_ads')}
                disabled={testingGoogleSeo !== null}
                className="admin-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {testingGoogleSeo === 'google_ads' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : null}
                Tes Keyword Planner
              </button>
            </div>

            {googleSeoTestResult && (
              <div
                className={`rounded-lg border p-3.5 text-xs ${
                  googleSeoTestResult.success
                    ? 'border-[var(--admin-accent)] bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]'
                    : 'border-[var(--admin-danger)] bg-[var(--admin-danger-soft)] text-[var(--admin-danger)]'
                }`}
              >
                <div className="font-semibold">
                  [{googleSeoTestResult.service.toUpperCase()}] {googleSeoTestResult.message}
                  {googleSeoTestResult.latencyMs > 0 ? ` (${googleSeoTestResult.latencyMs} ms)` : ''}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 4: CLOUDFLARE & SISTEM ==================== */}
      {activeTab === 'system' && (
        <div className="space-y-5">
          {SYSTEM_SETTINGS.map((grup) => {
            const Icon = grup.icon
            return (
              <div key={grup.grup} className="admin-card p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-[var(--admin-text)] flex items-center gap-2">
                    <Icon className="h-5 w-5 text-[var(--admin-accent-text)]" />
                    {grup.grup}
                  </h2>
                  {grup.deskripsi && (
                    <p className="text-xs text-[var(--admin-text-secondary)] mt-1">{grup.deskripsi}</p>
                  )}
                </div>
                <div className="space-y-4">
                  {grup.fields.map((field) => (
                    <div key={field.key}>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-[var(--admin-text-secondary)]">
                          {field.label}
                          {field.required && <span className="text-[var(--admin-danger)] ml-1">*</span>}
                        </label>
                        {saved[field.key] && (
                          <span className="inline-flex items-center gap-1 text-xs text-[var(--admin-accent-text)] font-semibold">
                            <Check className="h-3.5 w-3.5" />
                            Tersimpan
                          </span>
                        )}
                      </div>
                      <div className="relative">
                        <input
                          type={show[field.key] ? 'text' : field.tipe}
                          value={values[field.key] || ''}
                          onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                          placeholder={field.placeholder}
                          className="admin-input w-full pr-10 text-sm"
                        />
                        {field.tipe === 'password' && (
                          <button
                            type="button"
                            onClick={() => setShow((prev) => ({ ...prev, [field.key]: !prev[field.key] }))}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                          >
                            {show[field.key] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-[var(--admin-text-muted)] mt-1">
                        {field.keterangan}
                        {field.link && (
                          <>
                            {' — '}
                            <a
                              href={field.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[var(--admin-accent-text)] hover:underline inline-flex items-center gap-1"
                            >
                              {field.linkLabel}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </>
                        )}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}

          <div className="admin-card-muted p-4 text-xs text-[var(--admin-text-secondary)] flex items-start gap-3 leading-relaxed">
            <Lock className="h-4 w-4 text-[var(--admin-accent-text)] shrink-0 mt-0.5" />
            <div>
              <strong className="text-[var(--admin-text)]">Keamanan Penyimpanan:</strong> Semua API keys disimpan terenkripsi di Cloudflare KV, tidak di dalam kode sumber atau repositori. File{' '}
              <code className="px-1 rounded bg-[var(--admin-surface)] border border-[var(--admin-border)]">.env.local</code> hanya dipakai untuk development lokal.
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
