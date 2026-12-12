'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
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
  RefreshCw,
  CheckCircle2,
  Clock,
  Key,
  Zap,
  Cpu,
  Plus,
  Trash2,
  AlertTriangle,
  Sparkles,
  Image as ImageIcon,
  Bot,
  Copy,
  ShieldCheck,
  Globe,
} from 'lucide-react'
import type { AiImageTestResult, GoogleSeoTestResult } from '@/types'

const IMAGE_MODEL_PRESETS = [
  'ag/gemini-3.1-flash-image-16x9',
  'ag/gemini-3.1-flash-image',
]

type SettingsTab = 'ai' | 'media' | 'muse' | 'system'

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

interface GroqKeyInfo {
  label: string
  keySuffix: string
  isAvailable: boolean
  successCount: number
  failCount: number
  rateLimitedAt: number | null
  retryAfterSec: number
  readyAt: number | null
}

interface GroqStatus {
  totalKeys: number
  available: number
  rateLimited: number
  keys: GroqKeyInfo[]
}

interface GroqKeyEntry {
  label: string
  keySuffix: string
  isSet: boolean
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

const TABS: { id: SettingsTab; label: string; icon: typeof Cpu }[] = [
  { id: 'ai', label: 'AI & Teks (Groq)', icon: Cpu },
  { id: 'media', label: 'Media (Cloudinary & Router)', icon: ImageIcon },
  { id: 'muse', label: 'Agen Muse.ai', icon: Bot },
  { id: 'system', label: 'Cloudflare & Sistem', icon: Cloud },
]

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>('ai')
  const [values, setValues] = useState<Record<string, string>>({})
  const [show, setShow] = useState<Record<string, boolean>>({})
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<Record<string, boolean>>({})
  const [error, setError] = useState('')
  const [globalSavedMsg, setGlobalSavedMsg] = useState('')

  // Groq status
  const [groqStatus, setGroqStatus] = useState<GroqStatus | null>(null)
  const [groqLoading, setGroqLoading] = useState(true)

  // Dynamic Groq key management
  const [groqKeys, setGroqKeys] = useState<GroqKeyEntry[]>([])
  const [newKeyValue, setNewKeyValue] = useState('')
  const [addingKey, setAddingKey] = useState(false)
  const [deletingKey, setDeletingKey] = useState<string | null>(null)
  const [keyActionMsg, setKeyActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // AI Image Router state
  const [testingImage, setTestingImage] = useState(false)
  const [imageTestResult, setImageTestResult] = useState<AiImageTestResult | null>(null)
  const [isCustomModel, setIsCustomModel] = useState(false)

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
          const loaded = data.data || {}
          setValues(loaded)
          if (loaded.IMAGE_ROUTER_MODEL && !IMAGE_MODEL_PRESETS.includes(loaded.IMAGE_ROUTER_MODEL)) {
            setIsCustomModel(true)
          }
        }
      })
      .catch(() => {})
  }, [])

  const fetchGroqStatus = useCallback(() => {
    setGroqLoading(true)
    fetch('/api/groq/status')
      .then((r) => r.json())
      .then((data: { success?: boolean; data?: GroqStatus }) => {
        if (data.success && data.data) setGroqStatus(data.data)
      })
      .catch(() => {})
      .finally(() => setGroqLoading(false))
  }, [])

  const fetchGroqKeys = useCallback(() => {
    fetch('/api/groq/keys')
      .then((r) => r.json())
      .then((data: { success?: boolean; data?: { keys?: GroqKeyEntry[] } }) => {
        if (data.success) setGroqKeys(data.data?.keys || [])
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    fetchGroqStatus()
    fetchGroqKeys()
    const interval = setInterval(fetchGroqStatus, 30000)
    return () => clearInterval(interval)
  }, [fetchGroqStatus, fetchGroqKeys])

  async function tambahGroqKey() {
    if (!newKeyValue.trim() || newKeyValue.trim().length < 10) {
      setKeyActionMsg({ type: 'error', text: 'API key tidak valid (minimal 10 karakter)' })
      return
    }
    setAddingKey(true)
    setKeyActionMsg(null)
    try {
      const res = await fetch('/api/groq/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: newKeyValue.trim() }),
      })
      const data = (await res.json()) as { success?: boolean; message?: string; error?: string }
      if (!data.success) throw new Error(data.error || 'Gagal menambahkan key')
      setKeyActionMsg({ type: 'success', text: data.message || 'API key berhasil ditambahkan' })
      setNewKeyValue('')
      fetchGroqKeys()
      fetchGroqStatus()
    } catch (err: unknown) {
      setKeyActionMsg({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menambahkan key' })
    } finally {
      setAddingKey(false)
    }
  }

  async function hapusGroqKey(label: string) {
    if (!confirm(`Yakin ingin menghapus ${label}? Key ini tidak akan bisa dipakai lagi untuk generate.`)) return
    setDeletingKey(label)
    setKeyActionMsg(null)
    try {
      const res = await fetch('/api/groq/keys', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label }),
      })
      const data = (await res.json()) as { success?: boolean; message?: string; error?: string }
      if (!data.success) throw new Error(data.error || 'Gagal menghapus key')
      setKeyActionMsg({ type: 'success', text: data.message || 'API key berhasil dihapus' })
      fetchGroqKeys()
      fetchGroqStatus()
    } catch (err: unknown) {
      setKeyActionMsg({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menghapus key' })
    } finally {
      setDeletingKey(null)
    }
  }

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

  async function testImageGeneration() {
    setTestingImage(true)
    setImageTestResult(null)
    try {
      const res = await fetch('/api/settings/test-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          baseUrl: values['IMAGE_ROUTER_URL'] || '',
          apiKey: values['IMAGE_ROUTER_KEY'] || '',
          model: values['IMAGE_ROUTER_MODEL'] || 'ag/gemini-3.1-flash-image-16x9',
          enabled: values['IMAGE_ROUTER_ENABLED'] === 'true',
        }),
      })
      const data = (await res.json()) as AiImageTestResult
      setImageTestResult(data)
    } catch (err: unknown) {
      setImageTestResult({
        success: false,
        message: err instanceof Error ? err.message : 'Koneksi gagal atau jaringan terputus',
      })
    } finally {
      setTestingImage(false)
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

  async function simpanImageRouter() {
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          IMAGE_ROUTER_ENABLED: values['IMAGE_ROUTER_ENABLED'] || 'false',
          IMAGE_ROUTER_URL: values['IMAGE_ROUTER_URL'] || '',
          IMAGE_ROUTER_KEY: values['IMAGE_ROUTER_KEY'] || '',
          IMAGE_ROUTER_MODEL: values['IMAGE_ROUTER_MODEL'] || 'ag/gemini-3.1-flash-image-16x9',
        }),
      })
      const data = (await res.json()) as { success?: boolean; error?: string }
      if (!data.success) throw new Error(data.error || 'Gagal menyimpan pengaturan router')
      setSaved((prev) => ({
        ...prev,
        IMAGE_ROUTER_ENABLED: true,
        IMAGE_ROUTER_URL: true,
        IMAGE_ROUTER_KEY: true,
        IMAGE_ROUTER_MODEL: true,
      }))
      setTimeout(() => {
        setSaved((prev) => {
          const copy = { ...prev }
          delete copy.IMAGE_ROUTER_ENABLED
          delete copy.IMAGE_ROUTER_URL
          delete copy.IMAGE_ROUTER_KEY
          delete copy.IMAGE_ROUTER_MODEL
          return copy
        })
      }, 3000)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan router')
    } finally {
      setSaving(false)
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

  function formatTimeRemaining(readyAt: number): string {
    const diff = readyAt - Date.now()
    if (diff <= 0) return 'Siap digunakan'
    const minutes = Math.floor(diff / 60000)
    const seconds = Math.floor((diff % 60000) / 1000)
    return `${minutes}m ${seconds}s lagi`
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

      {/* ==================== TAB 1: AI & TEKS (GROQ) ==================== */}
      {activeTab === 'ai' && (
        <div className="admin-card p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[var(--admin-text)] flex items-center gap-2">
                <Cpu className="h-5 w-5 text-[var(--admin-accent-text)]" />
                Groq AI — API Keys &amp; Kuota
              </h2>
              <p className="text-xs text-[var(--admin-text-secondary)] mt-1">
                Dapatkan API key gratis (14.400 request/hari) di{' '}
                <a
                  href="https://console.groq.com/keys"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--admin-accent-text)] font-semibold hover:underline inline-flex items-center gap-1"
                >
                  console.groq.com/keys <ExternalLink className="h-3 w-3" />
                </a>
                . Mendukung rotasi otomatis hingga 10 key.
              </p>
            </div>
            <button
              type="button"
              onClick={fetchGroqStatus}
              disabled={groqLoading}
              className="admin-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold disabled:opacity-50 self-start sm:self-auto"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${groqLoading ? 'animate-spin' : ''}`} />
              Refresh Status
            </button>
          </div>

          {groqStatus && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="admin-card-muted p-4 flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-[var(--admin-info-soft)] text-[var(--admin-info-text)] flex items-center justify-center">
                  <Key className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[var(--admin-text-muted)]">Total Key</p>
                  <p className="text-lg font-bold text-[var(--admin-text)]">{groqStatus.totalKeys}</p>
                </div>
              </div>
              <div className="admin-card-muted p-4 flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)] flex items-center justify-center">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[var(--admin-text-muted)]">Tersedia</p>
                  <p className="text-lg font-bold text-[var(--admin-accent-text)]">{groqStatus.available}</p>
                </div>
              </div>
              <div className="admin-card-muted p-4 flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-[var(--admin-danger-soft)] text-[var(--admin-danger)] flex items-center justify-center">
                  <XCircle className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[var(--admin-text-muted)]">Rate Limited</p>
                  <p className="text-lg font-bold text-[var(--admin-danger)]">{groqStatus.rateLimited}</p>
                </div>
              </div>
            </div>
          )}

          {groqStatus && (
            <div className="admin-card-muted p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--admin-text)] flex items-center gap-1.5">
                  <Zap className="h-3.5 w-3.5 text-[var(--admin-accent-text)]" />
                  Kapasitas Pool Key
                </span>
                <span className="text-[var(--admin-text-muted)]">
                  {groqStatus.available} dari {groqStatus.totalKeys} key aktif (
                  {Math.round((groqStatus.available / Math.max(groqStatus.totalKeys, 1)) * 100)}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--admin-border)]">
                <div
                  className="h-full rounded-full bg-[var(--admin-accent)] transition-all duration-300"
                  style={{ width: `${(groqStatus.available / Math.max(groqStatus.totalKeys, 1)) * 100}%` }}
                />
              </div>
            </div>
          )}

          {groqStatus && groqStatus.keys.length > 0 && (
            <div className="rounded-lg border border-[var(--admin-border)] overflow-x-auto">
              <table className="admin-table w-full text-xs">
                <thead>
                  <tr>
                    <th className="px-4 py-2.5 text-left font-semibold text-[var(--admin-text-secondary)]">Key</th>
                    <th className="px-4 py-2.5 text-left font-semibold text-[var(--admin-text-secondary)]">Status</th>
                    <th className="px-4 py-2.5 text-right font-semibold text-[var(--admin-text-secondary)]">Sukses</th>
                    <th className="px-4 py-2.5 text-right font-semibold text-[var(--admin-text-secondary)]">Gagal</th>
                    <th className="px-4 py-2.5 text-left font-semibold text-[var(--admin-text-secondary)]">Pulih Dalam</th>
                  </tr>
                </thead>
                <tbody>
                  {groqStatus.keys.map((keyInfo, i) => (
                    <tr key={i}>
                      <td className="px-4 py-2.5">
                        <span className="font-semibold text-[var(--admin-text)]">{keyInfo.label}</span>
                        <span className="text-[var(--admin-text-muted)] ml-1.5 font-mono">(...{keyInfo.keySuffix})</span>
                      </td>
                      <td className="px-4 py-2.5">
                        {keyInfo.isAvailable ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--admin-accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--admin-accent-text)]">
                            Aktif
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--admin-danger-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--admin-danger)]">
                            Limited
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-[var(--admin-accent-text)]">{keyInfo.successCount}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-[var(--admin-danger)]">{keyInfo.failCount}</td>
                      <td className="px-4 py-2.5">
                        {keyInfo.readyAt ? (
                          <span className="inline-flex items-center gap-1 text-[var(--admin-warning-text)]">
                            <Clock className="h-3 w-3" />
                            {formatTimeRemaining(keyInfo.readyAt)}
                          </span>
                        ) : (
                          <span className="text-[var(--admin-text-muted)]">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Kelola Key */}
          <div className="space-y-4 pt-4 border-t border-[var(--admin-border)]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--admin-text-secondary)]">
              Kelola API Key ({groqKeys.length} terdaftar)
            </h3>

            {keyActionMsg && (
              <div
                className={`flex items-start gap-2.5 rounded-lg p-3 text-xs border ${
                  keyActionMsg.type === 'success'
                    ? 'border-[var(--admin-accent)] bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]'
                    : 'border-[var(--admin-danger)] bg-[var(--admin-danger-soft)] text-[var(--admin-danger)]'
                }`}
              >
                {keyActionMsg.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                )}
                <span>{keyActionMsg.text}</span>
              </div>
            )}

            {groqKeys.length > 0 && (
              <div className="space-y-2">
                {groqKeys.map((gk) => (
                  <div
                    key={gk.label}
                    className="admin-card-muted flex items-center justify-between px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <Key className="h-4 w-4 text-[var(--admin-accent-text)]" />
                      <div>
                        <p className="text-sm font-semibold text-[var(--admin-text)]">{gk.label}</p>
                        <p className="text-xs text-[var(--admin-text-muted)] font-mono">...{gk.keySuffix}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => hapusGroqKey(gk.label)}
                      disabled={deletingKey === gk.label}
                      className="admin-btn-danger inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                    >
                      {deletingKey === gk.label ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      Hapus
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-lg border border-dashed border-[var(--admin-border-strong)] bg-[var(--admin-surface-muted)] p-4 space-y-3">
              <label className="block text-xs font-semibold text-[var(--admin-text-secondary)]">
                Tambah API Key Baru
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <input
                    type={show['new_groq_key'] ? 'text' : 'password'}
                    value={newKeyValue}
                    onChange={(e) => setNewKeyValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') tambahGroqKey()
                    }}
                    placeholder="gsk_xxxxxxxxxxxxxxxxxxxx"
                    className="admin-input w-full pr-10 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShow((prev) => ({ ...prev, new_groq_key: !prev['new_groq_key'] }))}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                  >
                    {show['new_groq_key'] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={tambahGroqKey}
                  disabled={addingKey || !newKeyValue.trim()}
                  className="admin-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm disabled:opacity-50 shrink-0"
                >
                  {addingKey ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  Tambah
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: MEDIA (CLOUDINARY & IMAGE ROUTER) ==================== */}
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

          {/* AI Image Generator & Router */}
          <div className="admin-card p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[var(--admin-text)] flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-[var(--admin-accent-text)]" />
                  AI Image Generator &amp; Router
                </h2>
                <p className="text-xs text-[var(--admin-text-secondary)] mt-1">
                  Atur AI Image Router (Google Gemini 3.1 Flash Image). Jika gagal atau nonaktif, gambar dapat digenerate langsung oleh agen Muse.ai atau diunggah manual ke Cloudinary.
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={values['IMAGE_ROUTER_ENABLED'] === 'true'}
                  onClick={() => {
                    const nextVal = values['IMAGE_ROUTER_ENABLED'] === 'true' ? 'false' : 'true'
                    setValues((prev) => ({ ...prev, IMAGE_ROUTER_ENABLED: nextVal }))
                  }}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    values['IMAGE_ROUTER_ENABLED'] === 'true'
                      ? 'bg-[var(--admin-accent)]'
                      : 'bg-[var(--admin-border-strong)]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      values['IMAGE_ROUTER_ENABLED'] === 'true' ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
                <span className="text-xs font-semibold text-[var(--admin-text)]">
                  {values['IMAGE_ROUTER_ENABLED'] === 'true' ? 'AI Image Router (Gemini)' : 'Nonaktif (Muse.ai / Manual)'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-1.5">
                  Image Router Base URL
                </label>
                <input
                  type="text"
                  value={values['IMAGE_ROUTER_URL'] || ''}
                  onChange={(e) => setValues((prev) => ({ ...prev, IMAGE_ROUTER_URL: e.target.value }))}
                  placeholder="https://ai.aplesi.my.id/v1"
                  className="admin-input w-full text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-1.5">
                  Image Router API Key
                </label>
                <div className="relative">
                  <input
                    type={show['IMAGE_ROUTER_KEY'] ? 'text' : 'password'}
                    value={values['IMAGE_ROUTER_KEY'] || ''}
                    onChange={(e) => setValues((prev) => ({ ...prev, IMAGE_ROUTER_KEY: e.target.value }))}
                    placeholder="Bearer token / API Key router"
                    className="admin-input w-full pr-10 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShow((prev) => ({ ...prev, IMAGE_ROUTER_KEY: !prev['IMAGE_ROUTER_KEY'] }))}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
                  >
                    {show['IMAGE_ROUTER_KEY'] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[var(--admin-text-secondary)]">
                Pilihan Model Gambar
              </label>
              <select
                value={
                  isCustomModel
                    ? 'custom'
                    : values['IMAGE_ROUTER_MODEL'] || 'ag/gemini-3.1-flash-image-16x9'
                }
                onChange={(e) => {
                  const val = e.target.value
                  if (val === 'custom') {
                    setIsCustomModel(true)
                    if (IMAGE_MODEL_PRESETS.includes(values['IMAGE_ROUTER_MODEL'] || '')) {
                      setValues((prev) => ({ ...prev, IMAGE_ROUTER_MODEL: '' }))
                    }
                  } else {
                    setIsCustomModel(false)
                    setValues((prev) => ({ ...prev, IMAGE_ROUTER_MODEL: val }))
                  }
                }}
                className="admin-input w-full text-sm"
              >
                <option value="ag/gemini-3.1-flash-image-16x9">Google Gemini 3.1 Flash Image 16:9 (Rekomendasi)</option>
                <option value="ag/gemini-3.1-flash-image">Google Gemini 3.1 Flash Image (Kotak 1:1)</option>
                <option value="custom">Model Kustom Lainnya...</option>
              </select>

              {isCustomModel && (
                <input
                  type="text"
                  value={values['IMAGE_ROUTER_MODEL'] || ''}
                  onChange={(e) => setValues((prev) => ({ ...prev, IMAGE_ROUTER_MODEL: e.target.value }))}
                  placeholder="Masukkan nama model kustom..."
                  className="admin-input w-full text-sm"
                />
              )}
            </div>

            <div className="pt-4 border-t border-[var(--admin-border)] space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={testImageGeneration}
                  disabled={testingImage}
                  className="admin-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold disabled:opacity-50"
                >
                  {testingImage ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Menguji...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 text-[var(--admin-accent-text)]" />
                      Uji Generate Gambar
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={simpanImageRouter}
                  disabled={saving}
                  className="admin-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Simpan Pengaturan Router
                </button>
                <Link
                  href="/admin/ai-accounts"
                  className="admin-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
                >
                  <Key className="h-3.5 w-3.5 text-[var(--admin-accent-text)]" />
                  Kelola Akun Google AI
                </Link>
              </div>

              {imageTestResult && (
                <div
                  className={`rounded-lg border p-4 text-xs space-y-2 ${
                    imageTestResult.success
                      ? 'border-[var(--admin-accent)] bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]'
                      : 'border-[var(--admin-danger)] bg-[var(--admin-danger-soft)] text-[var(--admin-danger)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      {imageTestResult.success ? 'Koneksi Berhasil!' : 'Koneksi Gagal'}
                    </span>
                    {imageTestResult.latencyMs !== undefined && (
                      <span className="font-mono text-[11px]">{imageTestResult.latencyMs} ms</span>
                    )}
                  </div>
                  <p>{imageTestResult.message}</p>
                  {imageTestResult.previewUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageTestResult.previewUrl}
                      alt="Preview hasil generate"
                      className="h-36 w-36 object-cover rounded-lg border border-[var(--admin-border)] mt-2"
                    />
                  )}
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
