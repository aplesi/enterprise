'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { marked } from 'marked'
import {
  ArrowLeft,
  Save,
  Send,
  Loader2,
  FileText,
  Eye,
  Code,
  Tag,
  User,
  Globe,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Edit2,
} from 'lucide-react'
import { KATEGORI_LIST } from '@/config/kategori'
import { PENULIS_LIST } from '@/config/penulis'
import { slugify } from '@/lib/utils'
import { CloudinaryImageUploader } from '@/components/admin/CloudinaryImageUploader'

interface CreateArticleResponse {
  success: boolean
  data?: {
    slug: string
    status: 'draft' | 'published'
  }
  message?: string
  error?: string
}

function getCharColor(length: number, max: number): string {
  if (length === 0) return 'text-[var(--admin-text-muted)]'
  if (length > max) return 'text-[var(--admin-danger)] font-semibold'
  if (length > max * 0.9) return 'text-[var(--admin-warning-text)] font-semibold'
  return 'text-[var(--admin-accent-text)]'
}

export default function TulisArtikelBaruPage() {
  const [judul, setJudul] = useState('')
  const [slug, setSlug] = useState('')
  const [slugEditedManually, setSlugEditedManually] = useState(false)
  const [kategori, setKategori] = useState(KATEGORI_LIST[0]?.nama || 'Pembenihan')
  const [penulis, setPenulis] = useState(PENULIS_LIST[0]?.nama || 'Andi')
  const [status, setStatus] = useState<'draft' | 'published'>('draft')
  const [ringkasan, setRingkasan] = useState('')
  const [tagsInput, setTagsInput] = useState('')
  const [seoTitle, setSeoTitle] = useState('')
  const [seoDesc, setSeoDesc] = useState('')
  const [gambar, setGambar] = useState('')
  const [konten, setKonten] = useState('')
  const [editorMode, setEditorMode] = useState<'write' | 'preview'>('write')

  const [saving, setSaving] = useState(false)
  const [savingTarget, setSavingTarget] = useState<'draft' | 'published' | null>(null)
  const [error, setError] = useState('')
  const [savedResult, setSavedResult] = useState<{ slug: string; status: 'draft' | 'published'; message: string } | null>(null)

  const previewHtml = useMemo(() => {
    if (!konten.trim()) return ''
    return marked.parse(konten) as string
  }, [konten])

  const wordCount = useMemo(() => {
    if (!konten.trim()) return 0
    return konten.trim().split(/\s+/).filter(Boolean).length
  }, [konten])

  const parsedTags = useMemo(
    () => tagsInput.split(',').map((t) => t.trim()).filter(Boolean),
    [tagsInput]
  )

  function handleJudulChange(nextJudul: string) {
    setJudul(nextJudul)
    if (!slugEditedManually) {
      setSlug(slugify(nextJudul))
    }
    setSavedResult(null)
  }

  function handleSlugChange(nextSlug: string) {
    setSlugEditedManually(true)
    setSlug(slugify(nextSlug))
    setSavedResult(null)
  }

  async function handleSave(targetStatus: 'draft' | 'published') {
    setError('')
    setSavedResult(null)

    if (!judul.trim()) {
      setError('Judul artikel wajib diisi.')
      return
    }
    if (!konten.trim()) {
      setError('Konten artikel wajib diisi.')
      return
    }

    setSaving(true)
    setSavingTarget(targetStatus)
    setStatus(targetStatus)

    try {
      const payload = {
        judul: judul.trim(),
        slug: slug.trim() || undefined,
        ringkasan: ringkasan.trim(),
        konten: konten.trim(),
        kategori,
        tags: parsedTags,
        penulis,
        gambar: gambar.trim() || '/images/og-default.png',
        seoTitle: seoTitle.trim() || judul.trim().slice(0, 60),
        seoDesc: seoDesc.trim() || ringkasan.trim().slice(0, 160),
        status: targetStatus,
      }

      const res = await fetch('/api/admin/artikel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = (await res.json()) as CreateArticleResponse
      if (!res.ok || !data.success || !data.data) {
        throw new Error(data.error || 'Gagal menyimpan artikel ke database.')
      }

      setSlug(data.data.slug)
      setSlugEditedManually(true)
      setSavedResult({
        slug: data.data.slug,
        status: data.data.status,
        message:
          data.message ||
          (data.data.status === 'published'
            ? 'Artikel berhasil dipublikasikan langsung ke Cloudflare D1!'
            : 'Draft artikel berhasil disimpan ke Cloudflare D1.'),
      })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan artikel.')
    } finally {
      setSaving(false)
      setSavingTarget(null)
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/artikel"
            className="admin-btn-secondary p-2"
            title="Kembali ke daftar artikel"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-[var(--admin-text)] flex items-center gap-2">
              <FileText className="w-5 h-5 text-[var(--admin-accent-text)]" />
              Tulis Artikel Manual
            </h1>
            <p className="text-xs text-[var(--admin-text-secondary)] mt-0.5">
              Simpan langsung ke Cloudflare D1 + media Cloudinary (langsung aktif tanpa rebuild)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleSave('draft')}
            disabled={saving}
            className="admin-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-sm disabled:opacity-50"
          >
            {saving && savingTarget === 'draft' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Simpan Draft
          </button>
          <button
            type="button"
            onClick={() => handleSave('published')}
            disabled={saving}
            className="admin-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm disabled:opacity-50"
          >
            {saving && savingTarget === 'published' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            Publish Sekarang
          </button>
        </div>
      </div>

      {/* Feedback Error */}
      {error && (
        <div className="p-4 rounded-xl border border-[var(--admin-danger)] bg-[var(--admin-danger-soft)] text-[var(--admin-danger)] flex items-start gap-3 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Feedback Sukses */}
      {savedResult && (
        <div className="p-4 rounded-xl border border-[var(--admin-accent)] bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">{savedResult.message}</p>
              <p className="text-xs opacity-80 mt-0.5 font-mono">/artikel/{savedResult.slug}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href={`/admin/artikel/${savedResult.slug}`}
              className="admin-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
            >
              <Edit2 className="w-3.5 h-3.5" />
              Edit Artikel
            </Link>
            {savedResult.status === 'published' && (
              <Link
                href={`/artikel/${savedResult.slug}`}
                target="_blank"
                className="admin-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Lihat Artikel Live
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Main 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Kolom Kiri (Editor Utama) */}
        <div className="lg:col-span-2 space-y-5">
          <div className="admin-card p-5 space-y-4">
            <div>
              <label className="block text-sm font-semibold text-[var(--admin-text)] mb-1.5">
                Judul Artikel <span className="text-[var(--admin-danger)]">*</span>
              </label>
              <input
                type="text"
                value={judul}
                onChange={(e) => handleJudulChange(e.target.value)}
                placeholder="Contoh: Panduan Lengkap Persiapan Air Kolam Bioflok Ikan Nila"
                className="admin-input w-full text-base font-medium"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[var(--admin-text-secondary)] flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-[var(--admin-accent-text)]" />
                  Slug URL
                </label>
                <span className="text-xs text-[var(--admin-text-muted)] font-mono">
                  /artikel/{slug || 'slug-otomatis'}
                </span>
              </div>
              <input
                type="text"
                value={slug}
                onChange={(e) => handleSlugChange(e.target.value)}
                placeholder="otomatis-dari-judul"
                className="admin-input w-full text-sm font-mono"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-sm font-semibold text-[var(--admin-text)]">Ringkasan (Excerpt)</label>
                <span className={`text-xs ${getCharColor(ringkasan.length, 160)}`}>
                  {ringkasan.length}/160 karakter
                </span>
              </div>
              <textarea
                value={ringkasan}
                onChange={(e) => setRingkasan(e.target.value)}
                rows={3}
                placeholder="Ringkasan singkat isi artikel (disarankan maksimal 160 karakter)..."
                className="admin-input w-full text-sm resize-y"
              />
            </div>
          </div>

          {/* Editor Markdown + Preview */}
          <div className="admin-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--admin-border)] pb-3">
              <div className="flex items-center gap-2.5">
                <label className="text-sm font-semibold text-[var(--admin-text)]">
                  Konten (Markdown) <span className="text-[var(--admin-danger)]">*</span>
                </label>
                <span className="text-xs font-mono rounded-md bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)] px-2 py-0.5 font-medium">
                  {wordCount} kata
                </span>
              </div>
              <div className="inline-flex rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-muted)] p-0.5">
                <button
                  type="button"
                  onClick={() => setEditorMode('write')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                    editorMode === 'write'
                      ? 'bg-[var(--admin-surface)] text-[var(--admin-text)] shadow-sm'
                      : 'text-[var(--admin-text-secondary)] hover:text-[var(--admin-text)]'
                  }`}
                >
                  <Code className="w-3.5 h-3.5" />
                  Tulis
                </button>
                <button
                  type="button"
                  onClick={() => setEditorMode('preview')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                    editorMode === 'preview'
                      ? 'bg-[var(--admin-surface)] text-[var(--admin-text)] shadow-sm'
                      : 'text-[var(--admin-text-secondary)] hover:text-[var(--admin-text)]'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Preview
                </button>
              </div>
            </div>

            {editorMode === 'write' ? (
              <textarea
                value={konten}
                onChange={(e) => setKonten(e.target.value)}
                rows={20}
                placeholder={'## Pendahuluan\nTulis panduan teknis budidaya di sini...\n\n## Langkah-Langkah\n### 1. Persiapan Kolam\n...'}
                className="admin-input w-full min-h-[460px] font-mono text-sm resize-y leading-relaxed"
              />
            ) : previewHtml ? (
              <div
                className="prose prose-sm max-w-none min-h-[460px] max-h-[640px] overflow-y-auto rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-muted)] p-5"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            ) : (
              <div className="min-h-[460px] rounded-lg border border-dashed border-[var(--admin-border-strong)] bg-[var(--admin-surface-muted)] flex items-center justify-center text-[var(--admin-text-muted)] text-sm">
                Belum ada konten untuk dipratinjau.
              </div>
            )}
          </div>
        </div>

        {/* Kolom Kanan (Sidebar Metadata & Cloudinary) */}
        <div className="space-y-5">
          <div className="admin-card p-5">
            <CloudinaryImageUploader
              value={gambar}
              onChange={setGambar}
              slug={slug}
              label="Gambar Utama"
              disabled={saving}
            />
          </div>

          <div className="admin-card p-5 space-y-4">
            <div>
              <label className="text-sm font-semibold text-[var(--admin-text)] mb-1.5 flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-[var(--admin-accent-text)]" />
                Kategori
              </label>
              <select
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
                className="admin-input w-full text-sm"
              >
                {KATEGORI_LIST.map((kat) => (
                  <option key={kat.slug} value={kat.nama}>
                    {kat.nama}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm font-semibold text-[var(--admin-text)] mb-1.5 flex items-center gap-1.5">
                <User className="w-4 h-4 text-[var(--admin-accent-text)]" />
                Penulis / Editor
              </label>
              <select
                value={penulis}
                onChange={(e) => setPenulis(e.target.value)}
                className="admin-input w-full text-sm"
              >
                {PENULIS_LIST.map((p) => (
                  <option key={p.slug} value={p.nama}>
                    {p.nama} — {p.spesialisasi}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[var(--admin-text)] mb-1.5">Status Default</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'draft' | 'published')}
                className="admin-input w-full text-sm"
              >
                <option value="draft">Draft (Konsep — Direkomendasikan)</option>
                <option value="published">Published (Terbit Langsung)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[var(--admin-text)] mb-1.5">
                Tags <span className="text-[var(--admin-text-muted)] font-normal text-xs">(pisahkan koma)</span>
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="budidaya nila, bioflok, kolam terpal"
                className="admin-input w-full text-sm"
              />
              {parsedTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {parsedTags.map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)] px-2.5 py-0.5 text-xs font-medium"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="admin-card p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[var(--admin-text)] border-b border-[var(--admin-border)] pb-2">
              Optimasi SEO
            </h3>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[var(--admin-text-secondary)]">SEO Title</label>
                <span className={`text-xs ${getCharColor(seoTitle.length, 60)}`}>{seoTitle.length}/60</span>
              </div>
              <input
                type="text"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder="Kosongkan untuk pakai judul utama"
                className="admin-input w-full text-sm"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[var(--admin-text-secondary)]">SEO Description</label>
                <span className={`text-xs ${getCharColor(seoDesc.length, 160)}`}>{seoDesc.length}/160</span>
              </div>
              <textarea
                value={seoDesc}
                onChange={(e) => setSeoDesc(e.target.value)}
                rows={3}
                placeholder="Kosongkan untuk pakai ringkasan artikel"
                className="admin-input w-full text-sm resize-none"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
