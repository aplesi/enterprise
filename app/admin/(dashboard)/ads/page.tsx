'use client'

// app/admin/(dashboard)/ads/page.tsx
// Halaman khusus pengaturan Google AdSense — fokus & mudah diakses terpisah dari Pengaturan umum.

import { useState, useEffect } from 'react'
import { Megaphone, Loader2, Save, Check, XCircle, ExternalLink, Sparkles } from 'lucide-react'

export default function AdsPage() {
  const [scriptRaw, setScriptRaw] = useState('')
  const [publisherId, setPublisherId] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => r.json())
      .then(
        (data: {
          success?: boolean
          data?: { ADSENSE_SCRIPT_RAW?: string; NEXT_PUBLIC_ADSENSE_ID?: string }
        }) => {
          if (data.success) {
            setScriptRaw(data.data?.ADSENSE_SCRIPT_RAW || '')
            setPublisherId(data.data?.NEXT_PUBLIC_ADSENSE_ID || '')
          }
        }
      )
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  function handleUbahScript(raw: string) {
    setScriptRaw(raw)
    const cocok = raw.match(/ca-pub-\d{10,}/)
    setPublisherId(cocok ? cocok[0] : '')
  }

  async function simpan() {
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ADSENSE_SCRIPT_RAW: scriptRaw,
          NEXT_PUBLIC_ADSENSE_ID: publisherId,
        }),
      })
      const data = (await res.json()) as { success?: boolean; error?: string }
      if (!data.success) throw new Error(data.error || 'Gagal menyimpan pengaturan AdSense')
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--admin-text)] flex items-center gap-2.5">
            <Megaphone className="h-6 w-6 text-[var(--admin-accent)]" />
            Iklan — Google AdSense
          </h1>
          <p className="text-sm text-[var(--admin-text-secondary)] mt-1">
            Pasang sekali, Google otomatis menentukan posisi iklan paling potensial di seluruh situs (Auto Ads)
          </p>
        </div>
        <button
          type="button"
          onClick={() => void simpan()}
          disabled={saving || loading}
          className="admin-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm disabled:opacity-50"
        >
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Menyimpan...
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              Simpan
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-[var(--admin-danger)]/30 bg-[var(--admin-danger-soft)] p-4 text-sm text-[var(--admin-danger)]">
          <XCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Panduan singkat */}
      <div className="rounded-xl border border-[var(--admin-accent)]/25 bg-[var(--admin-accent-soft)] p-5 space-y-2">
        <h2 className="font-semibold text-[var(--admin-text)] text-sm flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--admin-accent-text)]" />
          Langkah setup (sekali saja)
        </h2>
        <ol className="text-sm text-[var(--admin-text-secondary)] space-y-1.5 list-decimal list-inside">
          <li>
            Pastikan situs sudah di-approve Google AdSense (kalau belum, daftar dulu di{' '}
            <a
              href="https://www.google.com/adsense"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--admin-accent-text)] font-medium hover:underline inline-flex items-center gap-1"
            >
              google.com/adsense <ExternalLink className="h-3 w-3" />
            </a>
            )
          </li>
          <li>
            Login ke dashboard AdSense →{' '}
            <strong className="text-[var(--admin-text)]">Ads → By site</strong> → pilih{' '}
            <code className="text-xs rounded border border-[var(--admin-border)] bg-[var(--admin-surface)] px-1.5 py-0.5 font-mono text-[var(--admin-text)]">
              aplesi.my.id
            </code>{' '}
            → nyalakan toggle <strong className="text-[var(--admin-text)]">Auto ads</strong>
          </li>
          <li>
            Di halaman yang sama, klik{' '}
            <strong className="text-[var(--admin-text)]">Get code</strong> lalu copy semua kodenya
          </li>
          <li>
            Tempel di kotak bawah ini, lalu klik{' '}
            <strong className="text-[var(--admin-text)]">Simpan</strong>
          </li>
        </ol>
      </div>

      <div className="admin-card p-6 space-y-4">
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)]">
              Kode Script Google AdSense
            </label>
            {saved && (
              <span className="inline-flex items-center gap-1 text-xs text-[var(--admin-accent-text)] font-semibold">
                <Check className="h-3.5 w-3.5" />
                Tersimpan
              </span>
            )}
          </div>
          <textarea
            value={scriptRaw}
            onChange={(e) => handleUbahScript(e.target.value)}
            placeholder='<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-xxxxxxxxxxxxxxxx" crossorigin="anonymous"></script>'
            rows={4}
            disabled={loading}
            className="admin-input w-full text-xs font-mono resize-y disabled:opacity-50"
          />
          <p className="text-xs mt-1.5">
            {publisherId ? (
              <span className="text-[var(--admin-accent-text)] font-medium">
                ✓ Publisher ID terdeteksi: {publisherId}
              </span>
            ) : scriptRaw ? (
              <span className="text-[var(--admin-danger)] font-medium">
                ⚠ Publisher ID (ca-pub-...) tidak ditemukan di kode yang ditempel — cek lagi kodenya
              </span>
            ) : (
              <span className="text-[var(--admin-text-muted)]">
                Tempel PERSIS kode yang diberikan Google, jangan diedit manual
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="admin-card p-5 text-sm text-[var(--admin-text-secondary)] space-y-1">
        <p>
          <strong className="text-[var(--admin-text)]">Status saat ini:</strong>{' '}
          {publisherId ? (
            <span className="text-[var(--admin-accent-text)] font-medium">
              Aktif — script akan otomatis dimuat di halaman konten publik
            </span>
          ) : (
            <span className="text-[var(--admin-text-muted)]">
              Belum aktif — belum ada Publisher ID tersimpan
            </span>
          )}
        </p>
        <p className="text-xs text-[var(--admin-text-muted)]">
          Perubahan di sini langsung berlaku di frontend tanpa perlu deploy ulang — cukup refresh halaman situs.
        </p>
      </div>
    </div>
  )
}
