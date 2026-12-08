// app/admin/(dashboard)/generate/page.tsx
'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import {
  Loader2,
  Sparkles,
  XCircle,
  CheckCircle2,
  Send,
  Save,
  Lightbulb,
  Eye,
  Code,
  X,
  Plus,
  Globe,
  FileEdit,
  Hash,
  User,
  ExternalLink,
} from 'lucide-react'
import { KATEGORI_LIST as KATEGORI_TAKSONOMI } from '@/config/kategori'
import { PENULIS_LIST } from '@/config/penulis'
import { marked } from 'marked'
import { slugify } from '@/lib/utils'
import { CloudinaryImageUploader } from '@/components/admin/CloudinaryImageUploader'

const KATEGORI_LIST = KATEGORI_TAKSONOMI.map((k) => k.nama)

const TOPIK_SARAN = [
  'Cara budidaya ikan nila untuk pemula',
  'Pakan alternatif hemat untuk ikan',
  'Mengatasi penyakit white spot pada ikan',
  'Kolam terpal vs kolam tanah perbandingan',
  'Sistem bioflok untuk budidaya ikan intensif',
  'Cara panen ikan yang benar dan menguntungkan',
]

interface HasilGenerate {
  judul: string
  ringkasan: string
  konten: string
  tags: string[]
  seoTitle: string
  seoDesc: string
  slug: string
  gambarUrl?: string
  previewUrl?: string
  imagePrompt?: string
}

interface PublishApiResponse {
  success?: boolean
  url?: string
  status?: 'draft' | 'published'
  message?: string
  error?: string
}

function getCharCountColor(length: number, max: number): string {
  if (length === 0) return 'text-[var(--admin-text-muted)]'
  if (length > max) return 'text-[var(--admin-danger)] font-semibold'
  if (length > max * 0.9) return 'text-[var(--admin-warning-text)] font-semibold'
  return 'text-[var(--admin-accent-text)]'
}

export default function GeneratePage() {
  const [topik, setTopik] = useState('')
  const [kategori, setKategori] = useState(KATEGORI_LIST[0] || 'Pembenihan')
  const [penulis, setPenulis] = useState(PENULIS_LIST[0]?.nama || 'Andi')
  const [statusSimpan, setStatusSimpan] = useState<'draft' | 'published'>('draft')
  const [keywords, setKeywords] = useState('')
  const [panjang, setPanjang] = useState<'pendek' | 'sedang' | 'panjang'>('sedang')
  const [tone, setTone] = useState<'informatif' | 'tutorial' | 'berita'>('informatif')
  const [generateGambar, setGenerateGambar] = useState(true)
  const [loading, setLoading] = useState(false)
  const [loadingStep, setLoadingStep] = useState('')
  const [hasil, setHasil] = useState<HasilGenerate | null>(null)
  const [newTagInput, setNewTagInput] = useState('')
  const [error, setError] = useState('')
  const [savedInfo, setSavedInfo] = useState<{ status: 'draft' | 'published'; url?: string; message: string } | null>(null)
  const [previewMode, setPreviewMode] = useState<'preview' | 'raw'>('preview')

  const previewHtml = useMemo(() => {
    if (!hasil?.konten) return ''
    return marked.parse(hasil.konten) as string
  }, [hasil?.konten])

  const wordCount = useMemo(() => {
    if (!hasil?.konten) return 0
    return hasil.konten.trim().split(/\s+/).filter(Boolean).length
  }, [hasil?.konten])

  async function handleGenerate() {
    if (!topik.trim()) return
    setLoading(true)
    setError('')
    setHasil(null)
    setSavedInfo(null)

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 120_000)

    try {
      setLoadingStep('Menghubungi Groq AI...')
      const res = await fetch('/api/generate/artikel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topik,
          kategori,
          keywords: keywords.split(',').map((k) => k.trim()).filter(Boolean),
          panjang,
          tone,
          generateGambar,
        }),
        signal: controller.signal,
      })

      clearTimeout(timeout)

      if (!res.ok) {
        const text = await res.text()
        let errorMsg = text
        try {
          const json = JSON.parse(text) as { error?: string }
          if (json.error) errorMsg = json.error
        } catch {
          // text bukan JSON, pakai apa adanya
        }
        throw new Error(errorMsg)
      }

      setLoadingStep('Memproses hasil...')
      const data = (await res.json()) as { success?: boolean; data?: HasilGenerate; error?: string }

      if (!data.success || !data.data) {
        throw new Error(data.error || 'Generate gagal, respons tidak valid')
      }

      setHasil(data.data)
    } catch (err: unknown) {
      clearTimeout(timeout)
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('Request timeout — koneksi ke AI terlalu lama (>120 detik). Coba lagi atau pilih panjang artikel yang lebih pendek.')
      } else if (err instanceof TypeError && err.message === 'Failed to fetch') {
        setError('Gagal terhubung ke server. Pastikan koneksi internet stabil dan server berjalan.')
      } else {
        setError(err instanceof Error ? err.message : 'Terjadi kesalahan tidak diketahui')
      }
    } finally {
      setLoading(false)
      setLoadingStep('')
    }
  }

  function handleAddTag() {
    if (!newTagInput.trim() || !hasil) return
    const splitTags = newTagInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
    const currentTags = hasil.tags || []
    const updated = Array.from(new Set([...currentTags, ...splitTags]))
    setHasil({ ...hasil, tags: updated })
    setNewTagInput('')
  }

  function handleRemoveTag(tagToRemove: string) {
    if (!hasil) return
    setHasil({ ...hasil, tags: (hasil.tags || []).filter((t) => t !== tagToRemove) })
  }

  async function handlePublish() {
    if (!hasil) return
    setError('')

    if (!hasil.judul.trim()) {
      setError('Judul artikel tidak boleh kosong.')
      return
    }
    if (!hasil.slug.trim()) {
      setError('Slug URL artikel tidak boleh kosong.')
      return
    }
    if (!hasil.konten.trim()) {
      setError('Konten artikel tidak boleh kosong.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/generate/artikel/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          artikel: hasil,
          kategori,
          penulis,
          status: statusSimpan,
        }),
      })
      const text = await res.text()
      let data: PublishApiResponse = {}
      try {
        data = JSON.parse(text) as PublishApiResponse
      } catch {
        // non-JSON
      }
      if (!res.ok || data.success === false) {
        throw new Error(data.error || text || 'Gagal menyimpan artikel')
      }

      const finalStatus = data.status || statusSimpan
      setSavedInfo({
        status: finalStatus,
        url: data.url,
        message:
          data.message ||
          (finalStatus === 'published'
            ? 'Artikel berhasil dipublikasikan ke Cloudflare D1!'
            : 'Artikel berhasil disimpan sebagai Draft di Cloudflare D1!'),
      })
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan artikel')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-16">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--admin-text)] flex items-center gap-2.5">
          <Sparkles className="h-6 w-6 text-[var(--admin-accent-text)]" />
          Generate Artikel dengan AI
        </h1>
        <p className="text-sm text-[var(--admin-text-secondary)] mt-1">
          Ditenagai Groq AI (LLaMA 3.3 70B) + AI Image &amp; Cloudinary Storage — tersimpan langsung ke Cloudflare D1.
        </p>
      </div>

      {/* Konfigurasi Generator */}
      <div className="admin-card p-6 space-y-5">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-2">
            Topik Artikel <span className="text-[var(--admin-danger)]">*</span>
          </label>
          <input
            type="text"
            value={topik}
            onChange={(e) => setTopik(e.target.value)}
            placeholder="cth: cara budidaya ikan nila untuk pemula"
            className="admin-input w-full text-sm"
          />
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <div className="flex items-center gap-1.5 text-xs text-[var(--admin-text-muted)]">
              <Lightbulb className="h-3.5 w-3.5" />
              <span>Saran:</span>
            </div>
            {TOPIK_SARAN.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setTopik(s)}
                className="text-xs rounded-full border border-[var(--admin-border)] bg-[var(--admin-surface-muted)] px-2.5 py-1 text-[var(--admin-text-secondary)] hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent-text)] transition-colors"
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-2">
              Kategori
            </label>
            <select
              value={kategori}
              onChange={(e) => setKategori(e.target.value)}
              className="admin-input w-full text-sm"
            >
              {KATEGORI_LIST.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-2">
              Panjang Artikel
            </label>
            <select
              value={panjang}
              onChange={(e) => setPanjang(e.target.value as typeof panjang)}
              className="admin-input w-full text-sm"
            >
              <option value="pendek">Pendek (500–700 kata)</option>
              <option value="sedang">Sedang (1000–1500 kata)</option>
              <option value="panjang">Panjang (2000–2500 kata)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-2">
              Gaya Penulisan
            </label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value as typeof tone)}
              className="admin-input w-full text-sm"
            >
              <option value="informatif">Informatif</option>
              <option value="tutorial">Tutorial Step-by-Step</option>
              <option value="berita">Berita / Analisis</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-2">
            Keywords (pisah dengan koma)
          </label>
          <input
            type="text"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder="cth: ikan nila, budidaya ikan, kolam terpal"
            className="admin-input w-full text-sm"
          />
        </div>

        <label className="flex items-center gap-2.5 text-sm text-[var(--admin-text-secondary)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={generateGambar}
            onChange={(e) => setGenerateGambar(e.target.checked)}
            className="h-4 w-4 rounded accent-[var(--admin-accent)]"
          />
          <span>Generate gambar otomatis (disimpan ke Cloudinary — bisa diganti foto sendiri setelah generate)</span>
        </label>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading || !topik.trim()}
          className="admin-btn-primary w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {loadingStep || 'Generating...'}
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Generate Artikel Sekarang
            </>
          )}
        </button>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-[var(--admin-danger)] bg-[var(--admin-danger-soft)] p-4 text-sm text-[var(--admin-danger)]">
          <XCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Hasil & Review */}
      {hasil && (
        <div className="admin-card p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--admin-border)]">
            <div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-[var(--admin-accent-text)]" />
                <h2 className="text-lg font-bold text-[var(--admin-text)]">Review &amp; Edit Artikel Sebelum Simpan</h2>
              </div>
              <p className="text-xs text-[var(--admin-text-secondary)] mt-1">
                Periksa judul, gambar Cloudinary, penulis, status (disarankan Draft untuk review editorial), dan konten sebelum disimpan ke Cloudflare D1.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {savedInfo ? (
                <>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--admin-accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--admin-accent-text)]">
                    <CheckCircle2 className="h-4 w-4" />
                    {savedInfo.status === 'published' ? 'Telah Dipublikasikan' : 'Tersimpan sebagai Draft'}
                  </span>
                  <Link
                    href={`/admin/artikel/${hasil.slug}`}
                    className="admin-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold"
                  >
                    Buka Editor
                  </Link>
                  {savedInfo.status === 'published' && (
                    <Link
                      href={`/artikel/${hasil.slug}`}
                      target="_blank"
                      className="admin-btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Lihat Live
                    </Link>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={handlePublish}
                  disabled={loading}
                  className="admin-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Menyimpan...
                    </>
                  ) : statusSimpan === 'published' ? (
                    <>
                      <Send className="h-4 w-4" />
                      Publish Artikel Sekarang
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      Simpan sebagai Draft
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Gambar Utama Cloudinary */}
          <div className="admin-card-muted p-4">
            <CloudinaryImageUploader
              value={hasil.gambarUrl || ''}
              previewUrl={hasil.previewUrl}
              slug={hasil.slug}
              label="Gambar Utama (AI / Upload Foto Sendiri ke Cloudinary)"
              helperText="Anda bisa mempertahankan gambar hasil AI atau menggantinya dengan foto milik sendiri via Cloudinary (maks. 5 MB)."
              disabled={loading}
              onChange={(url) =>
                setHasil((prev) =>
                  prev
                    ? {
                        ...prev,
                        gambarUrl: url,
                        previewUrl: undefined,
                      }
                    : prev
                )
              }
            />
          </div>

          {/* Judul & Slug */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] flex items-center gap-1.5">
                  <FileEdit className="h-3.5 w-3.5 text-[var(--admin-accent-text)]" />
                  Judul Artikel *
                </label>
                <span className="text-xs text-[var(--admin-text-muted)]">{hasil.judul.length} karakter</span>
              </div>
              <input
                type="text"
                value={hasil.judul}
                onChange={(e) => setHasil({ ...hasil, judul: e.target.value })}
                placeholder="Judul artikel utama..."
                className="admin-input w-full text-base font-medium"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-[var(--admin-accent-text)]" />
                  Slug URL (Permalink) *
                </label>
                <span className="text-xs text-[var(--admin-text-muted)] font-mono">/artikel/{hasil.slug}</span>
              </div>
              <input
                type="text"
                value={hasil.slug}
                onChange={(e) => setHasil({ ...hasil, slug: slugify(e.target.value) })}
                placeholder="slug-url-artikel"
                className="admin-input w-full text-sm font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)]">
                  Ringkasan (Excerpt) *
                </label>
                <span className={`text-xs ${getCharCountColor(hasil.ringkasan.length, 160)}`}>
                  {hasil.ringkasan.length}/160 karakter
                </span>
              </div>
              <textarea
                rows={3}
                value={hasil.ringkasan}
                onChange={(e) => setHasil({ ...hasil, ringkasan: e.target.value })}
                placeholder="Ringkasan singkat artikel max 160 karakter..."
                className="admin-input w-full text-sm resize-y"
              />
            </div>
          </div>

          {/* SEO Metadata */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)]">
                  SEO Title
                </label>
                <span className={`text-xs ${getCharCountColor(hasil.seoTitle.length, 60)}`}>
                  {hasil.seoTitle.length}/60 karakter
                </span>
              </div>
              <input
                type="text"
                value={hasil.seoTitle}
                onChange={(e) => setHasil({ ...hasil, seoTitle: e.target.value })}
                placeholder="Judul SEO untuk Google Search..."
                className="admin-input w-full text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)]">
                  SEO Description
                </label>
                <span className={`text-xs ${getCharCountColor(hasil.seoDesc.length, 160)}`}>
                  {hasil.seoDesc.length}/160 karakter
                </span>
              </div>
              <textarea
                rows={2}
                value={hasil.seoDesc}
                onChange={(e) => setHasil({ ...hasil, seoDesc: e.target.value })}
                placeholder="Meta description untuk Google Search..."
                className="admin-input w-full text-sm resize-y"
              />
            </div>
          </div>

          {/* Kategori, Penulis & Status */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-2">
                Kategori
              </label>
              <select
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
                className="admin-input w-full text-sm"
              >
                {KATEGORI_LIST.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-2 flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-[var(--admin-accent-text)]" />
                Penulis / Editor
              </label>
              <select
                value={penulis}
                onChange={(e) => setPenulis(e.target.value)}
                className="admin-input w-full text-sm"
              >
                {PENULIS_LIST.map((p) => (
                  <option key={p.slug} value={p.nama}>
                    {p.nama}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-2">
                Status Simpan
              </label>
              <select
                value={statusSimpan}
                onChange={(e) => setStatusSimpan(e.target.value as 'draft' | 'published')}
                className="admin-input w-full text-sm"
              >
                <option value="draft">Draft (Review Dulu — Direkomendasikan)</option>
                <option value="published">Published (Terbit Langsung)</option>
              </select>
            </div>
          </div>

          {/* Tags Editor */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)]">
              Tags Artikel (Tekan Enter atau tanda koma)
            </label>
            <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] min-h-[44px]">
              {(hasil.tags || []).map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--admin-accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--admin-accent-text)]"
                >
                  <Hash className="h-3 w-3" />
                  {tag}
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    className="hover:opacity-75 transition-opacity"
                    title={`Hapus tag ${tag}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              <div className="flex items-center gap-1 flex-1 min-w-[150px]">
                <input
                  type="text"
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault()
                      handleAddTag()
                    }
                  }}
                  placeholder="Tambah tag baru..."
                  className="w-full bg-transparent text-xs text-[var(--admin-text)] placeholder:text-[var(--admin-text-muted)] focus:outline-none px-1"
                />
                {newTagInput.trim() && (
                  <button
                    type="button"
                    onClick={handleAddTag}
                    className="admin-btn-secondary p-1"
                    title="Tambahkan tag"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Markdown Content Preview & Raw Editor */}
          <div className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--admin-border)] pb-3">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)]">
                  Konten Artikel
                </span>
                <span className="text-xs font-mono rounded-md bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)] px-2 py-0.5 font-medium">
                  {wordCount} kata
                </span>
              </div>
              <div className="inline-flex rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-muted)] p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewMode('preview')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                    previewMode === 'preview'
                      ? 'bg-[var(--admin-surface)] text-[var(--admin-text)] shadow-sm'
                      : 'text-[var(--admin-text-secondary)] hover:text-[var(--admin-text)]'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  Preview Render
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('raw')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                    previewMode === 'raw'
                      ? 'bg-[var(--admin-surface)] text-[var(--admin-text)] shadow-sm'
                      : 'text-[var(--admin-text-secondary)] hover:text-[var(--admin-text)]'
                  }`}
                >
                  <Code className="h-3.5 w-3.5" />
                  Edit Markdown
                </button>
              </div>
            </div>

            {previewMode === 'preview' ? (
              <div
                className="prose prose-sm max-w-none rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-muted)] p-6 overflow-y-auto max-h-[550px]"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            ) : (
              <div className="space-y-2">
                <textarea
                  value={hasil.konten}
                  onChange={(e) => setHasil({ ...hasil, konten: e.target.value })}
                  rows={18}
                  placeholder="Ketik atau edit konten markdown artikel di sini..."
                  className="admin-input w-full font-mono text-xs resize-y leading-relaxed"
                />
                <p className="text-xs text-[var(--admin-text-muted)]">
                  Tip: Edit teks, heading, atau tabel di atas lalu beralih ke &quot;Preview Render&quot; untuk memeriksa tampilan sebelum disimpan.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
