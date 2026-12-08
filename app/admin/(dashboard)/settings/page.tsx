'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import {
  Cloud, Mail, Lock, DollarSign,
  Settings as SettingsIcon, Loader2, Save, XCircle, Check,
  Eye, EyeOff, ExternalLink, RefreshCw, CheckCircle2,
  Clock, Key, Zap, Cpu, Plus, Trash2, AlertTriangle,
  Sparkles, Image as ImageIcon, Bot, Copy, ShieldCheck
} from 'lucide-react'
import type { AiImageTestResult } from '@/types'

const IMAGE_MODEL_PRESETS = [
  'ag/gemini-3.1-flash-image-16x9',
  'ag/gemini-3.1-flash-image',
  '@cf/black-forest-labs/flux-1-schnell',
  '@cf/leonardoai/phoenix-1.0',
  '@cf/stabilityai/stable-diffusion-xl-base-1.0',
]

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

const SETTINGS: { grup: string; icon: typeof Cloud; deskripsi?: string; fields: SettingField[] }[] = [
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
        keterangan: 'Untuk menyimpan settings. Buat via: wrangler kv:namespace create aplesi-kv',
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
        keterangan: 'Untuk kirim email newsletter ke subscriber. Gratis 3000 email/bulan',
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
        keterangan: 'Email untuk login ke admin panel',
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
        label: 'NextAuth Secret',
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

export default function SettingsPage() {
  const [values, setValues] = useState<Record<string, string>>({})
  const [show, setShow] = useState<Record<string, boolean>>({})
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<Record<string, boolean>>({})
  const [error, setError] = useState('')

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

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => r.json())
      .then((data) => {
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
      .then((data) => {
        if (data.success) setGroqStatus(data.data)
      })
      .catch(() => {})
      .finally(() => setGroqLoading(false))
  }, [])

  useEffect(() => {
    fetchGroqStatus()
    fetchGroqKeys()
    const interval = setInterval(fetchGroqStatus, 30000)
    return () => clearInterval(interval)
  }, [fetchGroqStatus])

  // Fetch dynamic Groq keys from KV
  const fetchGroqKeys = useCallback(() => {
    fetch('/api/groq/keys')
      .then((r) => r.json())
      .then((data) => {
        if (data.success) setGroqKeys(data.data.keys || [])
      })
      .catch(() => {})
  }, [])

  // Add new Groq API key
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
      const data = await res.json()
      if (!data.success) throw new Error(data.error)
      setKeyActionMsg({ type: 'success', text: data.message })
      setNewKeyValue('')
      fetchGroqKeys()
      fetchGroqStatus()
    } catch (err: unknown) {
      setKeyActionMsg({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menambahkan key' })
    } finally {
      setAddingKey(false)
    }
  }

  // Delete Groq API key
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
      const data = await res.json()
      if (!data.success) throw new Error(data.error)
      setKeyActionMsg({ type: 'success', text: data.message })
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
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      })
      const data = await res.json()
      if (!data.success) throw new Error(data.error)
      const allKeys = Object.fromEntries(Object.keys(values).map((k) => [k, true]))
      setSaved(allKeys)
      setTimeout(() => setSaved({}), 3000)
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
      const data: AiImageTestResult = await res.json()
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
    const now = Date.now()
    const diff = readyAt - now
    if (diff <= 0) return 'Siap digunakan'
    const minutes = Math.floor(diff / 60000)
    const seconds = Math.floor((diff % 60000) / 1000)
    return `${minutes}m ${seconds}s lagi`
  }

  return (
    <div className="w-full space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white flex items-center gap-2">
            <SettingsIcon className="h-7 w-7 text-aqua-glow" />
            Settings
          </h1>
          <p className="text-white/60 text-sm mt-1">
            API keys & konfigurasi disimpan di Cloudflare KV — aman dan terenkripsi
          </p>
        </div>
        <button
          onClick={simpanSemua}
          disabled={saving}
          className="flex items-center gap-2 rounded-lg gradient-aqua px-4 py-2.5 font-bold text-white shadow-glow hover:opacity-90 transition-opacity disabled:opacity-50"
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

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-300">
          <XCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* ==================== GROQ AI API KEYS ==================== */}
      <div className="rounded-xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-white text-base flex items-center gap-2">
            <Cpu className="h-5 w-5 text-aqua-glow" />
            Groq AI — API Keys
          </h2>
          <button
            onClick={fetchGroqStatus}
            disabled={groqLoading}
            className="flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-bold text-white/70 hover:bg-white/10 transition-all disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${groqLoading ? 'animate-spin' : ''}`} />
            Refresh Status
          </button>
        </div>

        <p className="text-xs text-white/50">
          Dapatkan API Key gratis (14.400 request/hari) di{' '}
          <a href="https://console.groq.com/keys" target="_blank" rel="noopener noreferrer" className="text-aqua-glow hover:underline inline-flex items-center gap-1">
            console.groq.com/keys <ExternalLink className="h-3 w-3" />
          </a>
          . Masukkan hingga 5 key untuk kapasitas lebih besar.
        </p>

        {/* Quota Status Cards */}
        {groqStatus && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-lg border border-white/10 bg-white/5 p-4">
              <div className="flex items-center gap-2.5">
                <div className="grid h-8 w-8 place-items-center rounded-lg bg-blue-500/10">
                  <Key className="h-4 w-4 text-blue-400" />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">Total Key</p>
                  <p className="text-base font-semibold text-white">{groqStatus.totalKeys}</p>
                </div>
              </div>
            </div>
            <div className="rounded-lg border border-white/10 bg-white/5 p-4">
              <div className="flex items-center gap-2.5">
                <div className="grid h-8 w-8 place-items-center rounded-lg bg-green-500/10">
                  <CheckCircle2 className="h-4 w-4 text-green-400" />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">Tersedia</p>
                  <p className="text-base font-semibold text-green-400">{groqStatus.available}</p>
                </div>
              </div>
            </div>
            <div className="rounded-lg border border-white/10 bg-white/5 p-4">
              <div className="flex items-center gap-2.5">
                <div className="grid h-8 w-8 place-items-center rounded-lg bg-red-500/10">
                  <XCircle className="h-4 w-4 text-red-400" />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">Rate Limited</p>
                  <p className="text-base font-semibold text-red-400">{groqStatus.rateLimited}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Capacity Bar */}
        {groqStatus && (
          <div className="rounded-lg border border-white/10 bg-white/5 p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-aqua-glow" />
                Kapasitas
              </h3>
              <span className="text-[10px] text-white/50">
                {groqStatus.available} dari {groqStatus.totalKeys} key aktif ({Math.round((groqStatus.available / Math.max(groqStatus.totalKeys, 1)) * 100)}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full transition-all duration-500 gradient-aqua"
                style={{ width: `${(groqStatus.available / Math.max(groqStatus.totalKeys, 1)) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Per-Key Status Table */}
        {groqStatus && groqStatus.keys.length > 0 && (
          <div className="rounded-lg border border-white/10 overflow-hidden">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[10px] font-bold uppercase tracking-wider text-white/50">
                  <th className="px-4 py-2.5 text-left">Key</th>
                  <th className="px-4 py-2.5 text-left">Status</th>
                  <th className="px-4 py-2.5 text-right">Sukses</th>
                  <th className="px-4 py-2.5 text-right">Gagal</th>
                  <th className="px-4 py-2.5 text-left">Pulih Dalam</th>
                </tr>
              </thead>
              <tbody>
                {groqStatus.keys.map((keyInfo, i) => (
                  <tr key={i} className="border-b border-white/5 last:border-0">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <Key className="h-3 w-3 text-white/40" />
                        <span className="font-semibold text-white">{keyInfo.label}</span>
                        <span className="text-white/40">(...{keyInfo.keySuffix})</span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      {keyInfo.isAvailable ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-green-500/10 px-2 py-0.5 text-[10px] font-bold text-green-400">
                          <CheckCircle2 className="h-2.5 w-2.5" />
                          Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-400">
                          <XCircle className="h-2.5 w-2.5" />
                          Limited
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-green-400">{keyInfo.successCount}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-red-400">{keyInfo.failCount}</td>
                    <td className="px-4 py-2.5">
                      {keyInfo.readyAt ? (
                        <span className="flex items-center gap-1 text-yellow-400">
                          <Clock className="h-2.5 w-2.5" />
                          {formatTimeRemaining(keyInfo.readyAt)}
                        </span>
                      ) : (
                        <span className="text-white/30">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Dynamic API Key Management */}
        <div className="space-y-4 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white/60 flex items-center gap-1.5">
              <Key className="h-3.5 w-3.5" />
              Kelola API Key ({groqKeys.length} terdaftar)
            </h3>
          </div>

          {/* Action message */}
          {keyActionMsg && (
            <div className={`flex items-start gap-3 rounded-lg p-3 text-xs ${
              keyActionMsg.type === 'success'
                ? 'border border-green-400/30 bg-green-500/10 text-green-300'
                : 'border border-red-400/30 bg-red-500/10 text-red-300'
            }`}>
              {keyActionMsg.type === 'success'
                ? <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                : <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              }
              <span>{keyActionMsg.text}</span>
            </div>
          )}

          {/* Existing keys list */}
          {groqKeys.length > 0 && (
            <div className="space-y-2">
              {groqKeys.map((gk) => (
                <div
                  key={gk.label}
                  className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="grid h-8 w-8 place-items-center rounded-lg bg-aqua-glow/10">
                      <Key className="h-4 w-4 text-aqua-glow" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white">{gk.label}</p>
                      <p className="text-[10px] text-white/40 font-mono">...{gk.keySuffix}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => hapusGroqKey(gk.label)}
                    disabled={deletingKey === gk.label}
                    className="flex items-center gap-1.5 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-1.5 text-xs font-bold text-red-300 hover:bg-red-500/20 transition-all disabled:opacity-50"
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

          {/* Add new key */}
          <div className="rounded-lg border border-dashed border-white/20 bg-white/[0.02] p-4 space-y-3">
            <label className="block text-xs font-bold text-white/60">
              Tambah API Key Baru
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={show['new_groq_key'] ? 'text' : 'password'}
                  value={newKeyValue}
                  onChange={(e) => setNewKeyValue(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') tambahGroqKey() }}
                  placeholder="gsk_xxxxxxxxxxxxxxxxxxxx"
                  className="w-full rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 pr-10 text-sm text-white placeholder:text-white/40 focus:border-aqua-glow/60 focus:bg-white/10 focus:outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShow((prev) => ({ ...prev, 'new_groq_key': !prev['new_groq_key'] }))}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70 transition-colors"
                >
                  {show['new_groq_key'] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <button
                onClick={tambahGroqKey}
                disabled={addingKey || !newKeyValue.trim()}
                className="flex items-center gap-1.5 rounded-lg gradient-aqua px-4 py-2.5 text-sm font-bold text-white shadow-glow hover:opacity-90 transition-opacity disabled:opacity-50 shrink-0"
              >
                {addingKey ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Tambah
              </button>
            </div>
            <p className="text-[10px] text-white/40">
              Dapatkan API Key gratis di{' '}
              <a href="https://console.groq.com/keys" target="_blank" rel="noopener noreferrer" className="text-aqua-glow hover:underline">
                console.groq.com/keys
              </a>
              {' '}— maksimal 10 key. Setiap key = ~14.400 request/hari.
            </p>
          </div>
        </div>
      </div>

      {/* ==================== AI IMAGE GENERATOR & ROUTER ==================== */}
      <div className="rounded-xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-bold text-white text-base flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-aqua-glow" />
              AI Image Generator &amp; Router
            </h2>
            <p className="text-xs text-white/50 mt-1">
              Atur router visual AI eksternal (misal: 9Router, Cloudflare AI Gateway) atau gunakan Cloudflare Workers AI langsung.
            </p>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => {
                const nextVal = values['IMAGE_ROUTER_ENABLED'] === 'true' ? 'false' : 'true'
                setValues((prev) => ({ ...prev, IMAGE_ROUTER_ENABLED: nextVal }))
              }}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                values['IMAGE_ROUTER_ENABLED'] === 'true' ? 'bg-aqua-glow' : 'bg-white/20'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-slate-900 transition-transform ${
                  values['IMAGE_ROUTER_ENABLED'] === 'true' ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
            <span className="text-xs font-semibold text-white/80">
              {values['IMAGE_ROUTER_ENABLED'] === 'true' ? (
                <span className="text-aqua-glow font-bold">Gunakan AI Image Router</span>
              ) : (
                <span className="text-white/40">Direct Cloudflare</span>
              )}
            </span>
          </div>
        </div>

        {/* Info Box */}
        <div className="rounded-lg border border-white/10 bg-white/[0.03] p-4 text-xs text-white/60 space-y-1">
          <p>
            💡 <strong className="text-white">Catatan:</strong> Pengaturan ini <span className="text-aqua-glow font-semibold">khusus untuk pembuatan gambar</span> artikel (visual). Teks artikel tetap dikelola secara terpisah oleh Groq AI (LLaMA 3.3 70B).
          </p>
          {values['IMAGE_ROUTER_ENABLED'] !== 'true' && (
            <p className="text-white/40 text-[11px] pt-1 border-t border-white/5">
              Saat router dinonaktifkan, generator memakai kredensial Cloudflare Workers AI langsung dari kartu Cloudflare di bawah.
            </p>
          )}
        </div>

        {/* Router Fields */}
        <div className="space-y-4">
          {/* Base URL */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-white/70">
                Image Router Base URL
              </label>
              {saved['IMAGE_ROUTER_URL'] && (
                <span className="flex items-center gap-1 text-xs text-aqua-glow font-bold">
                  <Check className="h-3.5 w-3.5" />
                  Tersimpan
                </span>
              )}
            </div>
            <input
              type="text"
              value={values['IMAGE_ROUTER_URL'] || ''}
              onChange={(e) => setValues((prev) => ({ ...prev, IMAGE_ROUTER_URL: e.target.value }))}
              placeholder="https://ai.aplesi.my.id/v1"
              className="w-full rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-aqua-glow/60 focus:bg-white/10 focus:outline-none transition-all"
            />
            <p className="text-xs text-white/50 mt-1.5">
              URL endpoint proxy router (misal: 9Router, Cloudflare AI Gateway, LiteLLM). Default placeholder: <code className="text-white/70">https://ai.aplesi.my.id/v1</code>
            </p>
          </div>

          {/* API Key */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-white/70">
                Image Router API Key
              </label>
              {saved['IMAGE_ROUTER_KEY'] && (
                <span className="flex items-center gap-1 text-xs text-aqua-glow font-bold">
                  <Check className="h-3.5 w-3.5" />
                  Tersimpan
                </span>
              )}
            </div>
            <div className="relative">
              <input
                type={show['IMAGE_ROUTER_KEY'] ? 'text' : 'password'}
                value={values['IMAGE_ROUTER_KEY'] || ''}
                onChange={(e) => setValues((prev) => ({ ...prev, IMAGE_ROUTER_KEY: e.target.value }))}
                placeholder="Bearer token / API Key router"
                className="w-full rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 pr-10 text-sm text-white placeholder:text-white/40 focus:border-aqua-glow/60 focus:bg-white/10 focus:outline-none transition-all"
              />
              <button
                type="button"
                onClick={() => setShow((prev) => ({ ...prev, IMAGE_ROUTER_KEY: !prev['IMAGE_ROUTER_KEY'] }))}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70 transition-colors"
              >
                {show['IMAGE_ROUTER_KEY'] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-xs text-white/50 mt-1.5">
              Token autentikasi Bearer untuk router visual. Biarkan kosong jika router lokal tanpa otorisasi.
            </p>
          </div>

          {/* Model Selection */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-white/70">
                Pilihan Model Gambar
              </label>
              {saved['IMAGE_ROUTER_MODEL'] && (
                <span className="flex items-center gap-1 text-xs text-aqua-glow font-bold">
                  <Check className="h-3.5 w-3.5" />
                  Tersimpan
                </span>
              )}
            </div>
            <div className="space-y-2">
              <select
                value={
                  isCustomModel
                    ? 'custom'
                    : (values['IMAGE_ROUTER_MODEL'] || 'ag/gemini-3.1-flash-image-16x9')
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
                className="w-full rounded-lg border border-white/15 bg-[#121824] px-4 py-2.5 text-sm text-white focus:border-aqua-glow/60 focus:outline-none transition-all"
              >
                <option value="ag/gemini-3.1-flash-image-16x9" className="bg-navy-deep text-white">
                  Google Gemini 3.1 Flash Image 16:9 (ag/gemini-3.1-flash-image-16x9) — Banner Lanskap (Rekomendasi Utama)
                </option>
                <option value="ag/gemini-3.1-flash-image" className="bg-navy-deep text-white">
                  Google Gemini 3.1 Flash Image (ag/gemini-3.1-flash-image) — Antigravity 24/7 (Kotak 1:1)
                </option>
                <option value="@cf/black-forest-labs/flux-1-schnell" className="bg-navy-deep text-white">
                  FLUX-1 Schnell (@cf/black-forest-labs/flux-1-schnell) — Fallback Cloudflare Workers AI
                </option>
                <option value="@cf/leonardoai/phoenix-1.0" className="bg-navy-deep text-white">
                  Leonardo Phoenix (@cf/leonardoai/phoenix-1.0) — Fotografi Sinematik Realistis
                </option>
                <option value="@cf/stabilityai/stable-diffusion-xl-base-1.0" className="bg-navy-deep text-white">
                  SDXL Base (@cf/stabilityai/stable-diffusion-xl-base-1.0) — Stable Diffusion XL
                </option>
                <option value="custom" className="bg-navy-deep text-white">Model Kustom Lainnya...</option>
              </select>

              {isCustomModel && (
                <input
                  type="text"
                  value={values['IMAGE_ROUTER_MODEL'] || ''}
                  onChange={(e) => setValues((prev) => ({ ...prev, IMAGE_ROUTER_MODEL: e.target.value }))}
                  placeholder="Masukkan nama model kustom (misal: lucid-origin, dall-e-3, dll)"
                  className="w-full rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-aqua-glow/60 focus:bg-white/10 focus:outline-none transition-all"
                />
              )}
            </div>
            <p className="text-xs text-white/50 mt-1.5">
              Model visual yang digunakan untuk generate gambar artikel. Default: <code className="text-white/70">ag/gemini-3.1-flash-image-16x9</code> (Google Antigravity)
            </p>
          </div>

          {/* Action & Test Area */}
          <div className="pt-2 border-t border-white/10">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={testImageGeneration}
                disabled={testingImage}
                className="flex items-center gap-2 rounded-lg border border-aqua-glow/30 bg-aqua-glow/10 px-4 py-2 text-sm font-bold text-aqua-glow hover:bg-aqua-glow/20 transition-all disabled:opacity-50"
              >
                {testingImage ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menguji Generate Gambar...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Uji Generate Gambar
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={async () => {
                  setSaving(true)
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
                    const data = await res.json()
                    if (!data.success) throw new Error(data.error)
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
                }}
                disabled={saving}
                className="flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-4 py-2 text-sm font-semibold text-white/80 hover:bg-white/10 hover:text-white transition-all disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Simpan Pengaturan Router
                  </>
                )}
              </button>

              <Link
                href="/admin/ai-accounts"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#38bdf8]/70 bg-[#0e2a47] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#163d66] transition"
              >
                <Key className="w-3.5 h-3.5 text-aqua-glow" />
                Kelola Akun Google AI (OAuth &amp; Kuota)
              </Link>

              <span className="text-[11px] text-white/40">
                Uji koneksi router/Cloudflare dan tampilkan latency serta preview gambar sampel
              </span>
            </div>

            {/* Test Result Feedback */}
            {imageTestResult && (
              <div className={`mt-4 rounded-xl border p-4 text-xs transition-all ${
                imageTestResult.success
                  ? 'border-green-400/30 bg-green-500/10 text-green-300'
                  : 'border-red-400/30 bg-red-500/10 text-red-300'
              }`}>
                <div className="flex items-start gap-3">
                  {imageTestResult.success ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-green-400 mt-0.5" />
                  ) : (
                    <XCircle className="h-5 w-5 shrink-0 text-red-400 mt-0.5" />
                  )}
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="font-semibold text-sm">
                        {imageTestResult.success ? 'Koneksi Berhasil!' : 'Koneksi Gagal'}
                      </span>
                      {imageTestResult.latencyMs !== undefined && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-mono text-white/80">
                          <Zap className="h-3 w-3 text-aqua-glow" />
                          {imageTestResult.latencyMs} ms
                        </span>
                      )}
                    </div>
                    <p className="text-xs opacity-90">{imageTestResult.message}</p>

                    {/* Image Preview Thumbnail */}
                    {imageTestResult.previewUrl && (
                      <div className="pt-2">
                        <p className="text-[10px] uppercase font-bold text-white/50 mb-1.5">Hasil Gambar Preview:</p>
                        <img
                          src={imageTestResult.previewUrl}
                          alt="Preview hasil generate"
                          className="h-36 w-36 object-cover rounded-lg border border-white/20 shadow-md"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ==================== CLOUDINARY MEDIA STORAGE ==================== */}
      <div className="rounded-xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-bold text-white text-base flex items-center gap-2">
              <ImageIcon className="h-5 w-5 text-aqua-glow" />
              Cloudinary Media Storage
            </h2>
            <p className="text-xs text-white/50 mt-1">
              Penyimpanan CDN untuk gambar artikel (upload foto manual maupun hasil generate AI) — langsung aktif secara instan tanpa rebuild.
            </p>
          </div>
          <a
            href="https://console.cloudinary.com/settings/api-keys"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-aqua-glow hover:underline shrink-0"
          >
            Buka Cloudinary Console <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Cloud Name */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-white/70">
                Cloudinary Cloud Name <span className="text-red-300 ml-1">*</span>
              </label>
              {saved['CLOUDINARY_CLOUD_NAME'] && (
                <span className="flex items-center gap-1 text-xs text-aqua-glow font-bold">
                  <Check className="h-3.5 w-3.5" /> Tersimpan
                </span>
              )}
            </div>
            <input
              type="text"
              value={values['CLOUDINARY_CLOUD_NAME'] || ''}
              onChange={(e) => setValues((prev) => ({ ...prev, CLOUDINARY_CLOUD_NAME: e.target.value }))}
              placeholder="cth: dxy123abc"
              className="w-full rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-aqua-glow/60 focus:bg-white/10 focus:outline-none transition-all"
            />
          </div>

          {/* Folder */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-white/70">
                Cloudinary Folder
              </label>
              {saved['CLOUDINARY_FOLDER'] && (
                <span className="flex items-center gap-1 text-xs text-aqua-glow font-bold">
                  <Check className="h-3.5 w-3.5" /> Tersimpan
                </span>
              )}
            </div>
            <input
              type="text"
              value={values['CLOUDINARY_FOLDER'] || ''}
              onChange={(e) => setValues((prev) => ({ ...prev, CLOUDINARY_FOLDER: e.target.value }))}
              placeholder="aplesi/artikel"
              className="w-full rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-aqua-glow/60 focus:bg-white/10 focus:outline-none transition-all"
            />
          </div>

          {/* API Key */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-white/70">
                Cloudinary API Key <span className="text-red-300 ml-1">*</span>
              </label>
              {saved['CLOUDINARY_API_KEY'] && (
                <span className="flex items-center gap-1 text-xs text-aqua-glow font-bold">
                  <Check className="h-3.5 w-3.5" /> Tersimpan
                </span>
              )}
            </div>
            <input
              type="text"
              value={values['CLOUDINARY_API_KEY'] || ''}
              onChange={(e) => setValues((prev) => ({ ...prev, CLOUDINARY_API_KEY: e.target.value }))}
              placeholder="123456789012345"
              className="w-full rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-aqua-glow/60 focus:bg-white/10 focus:outline-none transition-all"
            />
          </div>

          {/* API Secret */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-white/70">
                Cloudinary API Secret <span className="text-red-300 ml-1">*</span>
              </label>
              {saved['CLOUDINARY_API_SECRET'] && (
                <span className="flex items-center gap-1 text-xs text-aqua-glow font-bold">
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
                className="w-full rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 pr-10 text-sm text-white placeholder:text-white/40 focus:border-aqua-glow/60 focus:bg-white/10 focus:outline-none transition-all"
              />
              <button
                type="button"
                onClick={() =>
                  setShow((prev) => ({ ...prev, CLOUDINARY_API_SECRET: !prev['CLOUDINARY_API_SECRET'] }))
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70 transition-colors"
              >
                {show['CLOUDINARY_API_SECRET'] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-white/10 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={testCloudinaryConnection}
              disabled={testingCloudinary}
              className="flex items-center gap-2 rounded-lg border border-aqua-glow/30 bg-aqua-glow/10 px-4 py-2 text-sm font-bold text-aqua-glow hover:bg-aqua-glow/20 transition-all disabled:opacity-50"
            >
              {testingCloudinary ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menguji Koneksi Cloudinary...
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4" />
                  Tes Koneksi Cloudinary
                </>
              )}
            </button>

            <button
              type="button"
              onClick={simpanCloudinary}
              disabled={saving}
              className="flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-4 py-2 text-sm font-semibold text-white/80 hover:bg-white/10 hover:text-white transition-all disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Simpan Pengaturan Cloudinary
                </>
              )}
            </button>
          </div>

          {cloudinaryTestResult && (
            <div
              className={`rounded-xl border p-3.5 text-xs flex items-start gap-2.5 ${
                cloudinaryTestResult.success
                  ? 'border-green-400/30 bg-green-500/10 text-green-300'
                  : 'border-red-400/30 bg-red-500/10 text-red-300'
              }`}
            >
              {cloudinaryTestResult.success ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-green-400 mt-0.5" />
              ) : (
                <XCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
              )}
              <span>{cloudinaryTestResult.message}</span>
            </div>
          )}
        </div>
      </div>

      {/* ==================== INTEGRASI AGEN MUSE.AI (MCP & REST API) ==================== */}
      <div className="rounded-xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-bold text-white text-base flex items-center gap-2">
              <Bot className="h-5 w-5 text-aqua-glow" />
              Integrasi Agen Muse.ai (MCP &amp; REST API)
            </h2>
            <p className="text-xs text-white/50 mt-1">
              Hubungkan agen Muse.ai secara aman ke portal APLESI melalui protokol MCP Streamable HTTP, REST API v1, dan Webhook HMAC-SHA256.
            </p>
          </div>
          {values['AGENT_ALLOW_AUTO_PUBLISH'] === 'true' ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-[11px] font-bold text-amber-300 self-start sm:self-auto shrink-0">
              <AlertTriangle className="h-3.5 w-3.5" />
              Auto-Publish Aktif
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-300 self-start sm:self-auto shrink-0">
              <ShieldCheck className="h-3.5 w-3.5" />
              Draft-Only &amp; AdSense-Safe
            </span>
          )}
        </div>

        {/* Catatan Keamanan Editorial & AdSense */}
        <div className="rounded-lg border border-aqua-glow/20 bg-aqua-glow/5 p-4 text-xs text-white/75 space-y-1.5 leading-relaxed">
          <p className="font-semibold text-white">Pagar Keamanan Google AdSense &amp; Editorial:</p>
          <ul className="list-disc list-inside space-y-1 text-white/70">
            <li>
              Semua artikel dari agen <strong className="text-white">muse.ai</strong> dikunci sebagai{' '}
              <strong className="text-amber-300">Draft</strong> di <code className="bg-white/10 px-1 rounded">/admin/artikel</code>{' '}
              (tidak pernah auto-publish tanpa tinjauan editor manusia).
            </li>
            <li>
              Wajib lolos <em>quality gate</em> otomatis (<strong className="text-white">minimal 800 kata</strong> &amp; skor mutu{' '}
              <strong className="text-white">≥ 80</strong>) serta kategori valid APLESI.
            </li>
            <li>
              Gambar ilustrasi yang dihasilkan agen otomatis diunggah dan disimpan ke{' '}
              <strong className="text-white">Cloudinary</strong>.
            </li>
          </ul>
        </div>

        {/* 3 Field Kredensial & Batas Kuota */}
        <div className="space-y-4">
          {/* MUSE_AGENT_API_KEY */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-white/70">
                Muse Agent API Key <code className="lowercase font-normal text-white/40 ml-1">(MUSE_AGENT_API_KEY)</code>
              </label>
              {saved['MUSE_AGENT_API_KEY'] && (
                <span className="flex items-center gap-1 text-xs text-aqua-glow font-bold">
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
                  className="w-full rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 pr-10 font-mono text-xs text-white placeholder:text-white/35 focus:border-aqua-glow/60 focus:bg-white/10 focus:outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() =>
                    setShow((prev) => ({ ...prev, MUSE_AGENT_API_KEY: !prev['MUSE_AGENT_API_KEY'] }))
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70 transition-colors"
                  title="Tampilkan atau sembunyikan API Key"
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
                  className="inline-flex items-center gap-1.5 rounded-lg border border-aqua-glow/30 bg-aqua-glow/10 px-3.5 py-2.5 text-xs font-bold text-aqua-glow hover:bg-aqua-glow/20 transition-colors"
                >
                  <Key className="h-3.5 w-3.5" />
                  Generate Key
                </button>
                <button
                  type="button"
                  onClick={() => copyToClipboard('MUSE_AGENT_API_KEY', values['MUSE_AGENT_API_KEY'] || '')}
                  disabled={!values['MUSE_AGENT_API_KEY']}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-white/80 hover:bg-white/10 transition-colors disabled:opacity-40"
                >
                  {copiedField === 'MUSE_AGENT_API_KEY' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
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
            <p className="text-xs text-white/50 mt-1.5">
              Token Bearer scoped (read artikel/kategori, buat draft, generate gambar Cloudinary — tanpa izin publish langsung).
            </p>
          </div>

          {/* MUSE_WEBHOOK_SECRET */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-white/70">
                Muse Webhook Secret <code className="lowercase font-normal text-white/40 ml-1">(MUSE_WEBHOOK_SECRET)</code>
              </label>
              {saved['MUSE_WEBHOOK_SECRET'] && (
                <span className="flex items-center gap-1 text-xs text-aqua-glow font-bold">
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
                  className="w-full rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 pr-10 font-mono text-xs text-white placeholder:text-white/35 focus:border-aqua-glow/60 focus:bg-white/10 focus:outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() =>
                    setShow((prev) => ({ ...prev, MUSE_WEBHOOK_SECRET: !prev['MUSE_WEBHOOK_SECRET'] }))
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70 transition-colors"
                  title="Tampilkan atau sembunyikan Webhook Secret"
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
                  className="inline-flex items-center gap-1.5 rounded-lg border border-aqua-glow/30 bg-aqua-glow/10 px-3.5 py-2.5 text-xs font-bold text-aqua-glow hover:bg-aqua-glow/20 transition-colors"
                >
                  <Key className="h-3.5 w-3.5" />
                  Generate Secret
                </button>
                <button
                  type="button"
                  onClick={() => copyToClipboard('MUSE_WEBHOOK_SECRET', values['MUSE_WEBHOOK_SECRET'] || '')}
                  disabled={!values['MUSE_WEBHOOK_SECRET']}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-semibold text-white/80 hover:bg-white/10 transition-colors disabled:opacity-40"
                >
                  {copiedField === 'MUSE_WEBHOOK_SECRET' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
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
            <p className="text-xs text-white/50 mt-1.5">
              Secret untuk verifikasi tanda tangan HMAC-SHA256 &amp; proteksi replay pada endpoint webhook.
            </p>
          </div>

          {/* AGENT_DAILY_DRAFT_LIMIT */}
          <div className="max-w-xs">
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-white/70">
                Batas Draft Harian Agen
              </label>
              {saved['AGENT_DAILY_DRAFT_LIMIT'] && (
                <span className="flex items-center gap-1 text-xs text-aqua-glow font-bold">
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
              className="w-full rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-aqua-glow/60 focus:bg-white/10 focus:outline-none transition-all"
            />
            <p className="text-xs text-white/50 mt-1.5">
              Default <strong>3</strong> draft/hari demi menjaga kualitas konten &amp; keamanan Google AdSense.
            </p>
          </div>

          {/* AGENT_ALLOW_AUTO_PUBLISH Toggle Switch */}
          <div className="rounded-xl border border-white/10 bg-black/20 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-white/80">
                    Izinkan Agen Auto-Publish
                  </span>
                  <code className="text-[10px] font-mono text-white/40">(AGENT_ALLOW_AUTO_PUBLISH)</code>
                  {saved['AGENT_ALLOW_AUTO_PUBLISH'] && (
                    <span className="flex items-center gap-1 text-xs text-aqua-glow font-bold">
                      <Check className="h-3.5 w-3.5" /> Tersimpan
                    </span>
                  )}
                </div>
                <p className="text-xs text-white/55 mt-1">
                  Kontrol apakah Jon (muse.ai) hanya boleh membuat Draft (default OFF) atau diizinkan langsung menerbitkan artikel yang lolos quality gate.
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
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                    values['AGENT_ALLOW_AUTO_PUBLISH'] === 'true' ? 'bg-amber-400' : 'bg-white/20'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-slate-900 transition-transform ${
                      values['AGENT_ALLOW_AUTO_PUBLISH'] === 'true' ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
                <span className="text-xs font-bold min-w-[32px]">
                  {values['AGENT_ALLOW_AUTO_PUBLISH'] === 'true' ? (
                    <span className="text-amber-300">ON</span>
                  ) : (
                    <span className="text-emerald-300">OFF</span>
                  )}
                </span>
              </div>
            </div>

            {values['AGENT_ALLOW_AUTO_PUBLISH'] === 'true' ? (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-400/35 bg-amber-500/10 p-3 text-xs text-amber-200 leading-relaxed">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300 mt-0.5" />
                <span>
                  <strong className="text-amber-100">Auto-Publish Aktif</strong> — Jon boleh langsung menayangkan artikel yang lolos quality gate (≥ 800 kata &amp; skor ≥ 80). Disarankan nyalakan hanya setelah Google AdSense disetujui.
                </span>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-400/30 bg-emerald-500/10 p-3 text-xs text-emerald-200 leading-relaxed">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300 mt-0.5" />
                <span>
                  <strong className="text-emerald-100">Mode Draft-Only (Aman untuk Review AdSense)</strong> — semua artikel Jon masuk Draft di{' '}
                  <code className="bg-white/10 px-1 rounded">/admin/artikel</code>.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Tombol Simpan Khusus Muse.ai */}
        <div className="pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={simpanMuseAgent}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg gradient-aqua px-4 py-2 text-sm font-bold text-white shadow-glow hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Menyimpan...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Simpan Pengaturan Agen Muse.ai
              </>
            )}
          </button>
        </div>

        {/* Endpoint Siap Pakai */}
        <div className="rounded-xl border border-white/10 bg-black/20 p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-white/70">
            Endpoint Siap Pakai
          </h3>
          <div className="space-y-2.5">
            {(
              [
                {
                  id: 'ep_mcp',
                  label: 'MCP Streamable HTTP',
                  url: 'https://aplesi.my.id/api/agent/mcp',
                },
                {
                  id: 'ep_rest',
                  label: 'REST API v1',
                  url: 'https://aplesi.my.id/api/agent/v1',
                },
                {
                  id: 'ep_webhook',
                  label: 'Webhook Receiver (HMAC-SHA256)',
                  url: 'https://aplesi.my.id/api/webhooks',
                },
              ] as const
            ).map((ep) => (
              <div
                key={ep.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-white/70">{ep.label}</div>
                  <code className="text-xs font-mono text-aqua-glow break-all">{ep.url}</code>
                </div>
                <button
                  type="button"
                  onClick={() => copyToClipboard(ep.id, ep.url)}
                  className="inline-flex items-center gap-1.5 self-start sm:self-center shrink-0 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/80 hover:bg-white/10 transition-colors"
                >
                  {copiedField === ep.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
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
      </div>

      {/* ==================== OTHER SETTINGS ==================== */}
      {SETTINGS.map((grup) => {
        const Icon = grup.icon
        return (
          <div key={grup.grup} className="rounded-xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl space-y-4">
            <div>
              <h2 className="font-bold text-white text-base flex items-center gap-2">
                <Icon className="h-5 w-5 text-aqua-glow" />
                {grup.grup}
              </h2>
              {grup.deskripsi && (
                <p className="text-xs text-white/55 mt-1.5 leading-relaxed">{grup.deskripsi}</p>
              )}
            </div>
            <div className="space-y-4">
              {grup.fields.map((field) => (
                <div key={field.key}>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-white/70">
                      {field.label}
                      {field.required && <span className="text-red-300 ml-1">*</span>}
                    </label>
                    {saved[field.key] && (
                      <span className="flex items-center gap-1 text-xs text-aqua-glow font-bold">
                        <Check className="h-3.5 w-3.5" />
                        Tersimpan
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={show[field.key] ? 'text' : field.tipe}
                      value={values[field.key] || ''}
                      onChange={(e) =>
                        setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      placeholder={field.placeholder}
                      className="w-full rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 pr-10 text-sm text-white placeholder:text-white/40 focus:border-aqua-glow/60 focus:bg-white/10 focus:outline-none transition-all"
                    />
                    {field.tipe === 'password' && (
                      <button
                        type="button"
                        onClick={() =>
                          setShow((prev) => ({ ...prev, [field.key]: !prev[field.key] }))
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70 transition-colors"
                      >
                        {show[field.key] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-white/50 mt-1.5">
                    {field.keterangan}
                    {field.link && (
                      <>
                        {' — '}
                        <a
                          href={field.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-aqua-glow hover:underline inline-flex items-center gap-1"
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

      <div className="rounded-xl border border-accent/30 bg-accent/10 p-4 text-sm">
        <div className="flex items-start gap-3">
          <Lock className="h-5 w-5 text-accent shrink-0 mt-0.5" />
          <div>
            <strong className="text-white font-bold">Keamanan:</strong>{' '}
            <span className="text-white/70">
              Semua API keys disimpan di Cloudflare KV yang terenkripsi. Tidak ada key yang tersimpan di database atau file kode.
              File <code className="bg-white/10 px-1 rounded">.env.local</code> lokal hanya dipakai untuk development
              dan tidak disimpan di dalam kode sumber atau repositori.
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
