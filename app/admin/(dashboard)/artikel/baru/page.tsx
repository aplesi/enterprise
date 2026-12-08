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
  if (length === 0) return 'text-white/40'
  if (length > max) return 'text-red-400 font-semibold'
  if (length > max * 0.9) return 'text-amber-400 font-semibold'
  return 'text-aqua-glow'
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
    <div className="max-w-5xl mx-auto space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/artikel"
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-colors"
            title="Kembali ke daftar artikel"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-lg font-bold text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-aqua-glow" />
              Tulis Artikel Manual
            </h1>
            <p className="text-xs text-white/50 mt-0.5">
              Simpan langsung ke Cloudflare D1 + gambar Cloudinary tanpa perlu deploy ulang GitHub
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleSave('draft')}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-bold text-white/90 hover:bg-white/10 transition-colors disabled:opacity-50"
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
            className="inline-flex items-center gap-2 rounded-lg gradient-aqua px-5 py-2.5 text-sm font-bold text-white shadow-glow hover:opacity-90 transition-opacity disabled:opacity-50"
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
        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-300 rounded-xl flex items-start gap-3 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Feedback Sukses */}
      {savedResult && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">{savedResult.message}</p>
              <p className="text-xs text-emerald-200/80 mt-0.5 font-mono">/artikel/{savedResult.slug}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href={`/admin/artikel/${savedResult.slug}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-bold text-white transition-colors"
            >
              <Edit2 className="w-3.5 h-3.5" />
              Edit Artikel
            </Link>
            {savedResult.status === 'published' && (
              <Link
                href={`/artikel/${savedResult.slug}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 px-3 py-1.5 text-xs font-bold text-emerald-200 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Lihat Artikel Live
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Main Grid (tanpa tag <form> sesuai AGENTS.md) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Kolom Kiri (Utama) */}
        <div className="lg:col-span-2 space-y-5">
          <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-4">
            {/* Judul */}
            <div>
              <label className="block text-sm font-semibold text-white/80 mb-1.5">
                Judul Artikel <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={judul}
                onChange={(e) => handleJudulChange(e.target.value)}
                placeholder="Contoh: Panduan Lengkap Persiapan Air Kolam Bioflok Ikan Nila"
                className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder:text-white/35 focus:outline-none focus:border-aqua-glow/50"
              />
            </div>

            {/* Slug */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-aqua-glow" />
                  Slug URL
                </label>
                <span className="text-xs text-white/40 font-mono">/artikel/{slug || 'slug-otomatis'}</span>
              </div>
              <input
                type="text"
                value={slug}
                onChange={(e) => handleSlugChange(e.target.value)}
                placeholder="otomatis-dari-judul"
                className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2 text-sm text-white font-mono placeholder:text-white/35 focus:outline-none focus:border-aqua-glow/50"
              />
            </div>

            {/* Ringkasan */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-sm font-semibold text-white/80">Ringkasan (Excerpt)</label>
                <span className={`text-xs ${getCharColor(ringkasan.length, 160)}`}>
                  {ringkasan.length}/160 karakter
                </span>
              </div>
              <textarea
                value={ringkasan}
                onChange={(e) => setRingkasan(e.target.value)}
                rows={3}
                placeholder="Ringkasan singkat isi artikel (disarankan maksimal 160 karakter)..."
                className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-aqua-glow/50 resize-y"
              />
            </div>
          </div>

          {/* Markdown Editor + Preview */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <label className="text-sm font-semibold text-white/80">
                  Konten (Markdown) <span className="text-red-400">*</span>
                </label>
                <span className="text-xs text-aqua-glow font-mono bg-aqua-glow/10 px-2 py-0.5 rounded">
                  {wordCount} kata
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setEditorMode('write')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold transition-colors ${
                    editorMode === 'write'
                      ? 'bg-aqua-glow/20 text-aqua-glow'
                      : 'bg-white/5 text-white/50 hover:text-white'
                  }`}
                >
                  <Code className="w-3.5 h-3.5" />
                  Tulis
                </button>
                <button
                  type="button"
                  onClick={() => setEditorMode('preview')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold transition-colors ${
                    editorMode === 'preview'
                      ? 'bg-aqua-glow/20 text-aqua-glow'
                      : 'bg-white/5 text-white/50 hover:text-white'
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
                className="w-full min-h-[460px] bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white font-mono text-sm placeholder:text-white/30 focus:outline-none focus:border-aqua-glow/50 resize-y leading-relaxed"
              />
            ) : previewHtml ? (
              <div
                className="prose prose-invert prose-sm max-w-none min-h-[460px] max-h-[640px] overflow-y-auto rounded-xl border border-white/10 bg-black/20 p-5 text-white [&_h1]:text-white [&_h2]:text-white [&_h3]:text-white [&_p]:text-white/90 [&_li]:text-white/90 [&_strong]:text-white"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            ) : (
              <div className="min-h-[460px] rounded-xl border border-dashed border-white/15 bg-black/10 flex items-center justify-center text-white/40 text-sm">
                Belum ada konten untuk dipratinjau.
              </div>
            )}
          </div>
        </div>

        {/* Kolom Kanan (Sidebar) */}
        <div className="space-y-5">
          {/* Gambar Utama Cloudinary */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-5">
            <CloudinaryImageUploader
              value={gambar}
              onChange={setGambar}
              slug={slug}
              label="Gambar Utama"
              disabled={saving}
            />
          </div>

          {/* Meta & Publikasi */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-4">
            <div>
              <label className="text-sm font-semibold text-white/80 mb-1.5 flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-aqua-glow" />
                Kategori
              </label>
              <select
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
                className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-aqua-glow/50"
              >
                {KATEGORI_LIST.map((kat) => (
                  <option key={kat.slug} value={kat.nama} className="bg-navy-deep text-white">
                    {kat.nama}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm font-semibold text-white/80 mb-1.5 flex items-center gap-1.5">
                <User className="w-4 h-4 text-aqua-glow" />
                Penulis / Editor
              </label>
              <select
                value={penulis}
                onChange={(e) => setPenulis(e.target.value)}
                className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-aqua-glow/50"
              >
                {PENULIS_LIST.map((p) => (
                  <option key={p.slug} value={p.nama} className="bg-navy-deep text-white">
                    {p.nama} — {p.spesialisasi}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-white/80 mb-1.5">Status Default</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'draft' | 'published')}
                className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-aqua-glow/50"
              >
                <option value="draft" className="bg-navy-deep text-white">Draft (Konsep — Direkomendasikan)</option>
                <option value="published" className="bg-navy-deep text-white">Published (Terbit Langsung)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-white/80 mb-1.5">
                Tags <span className="text-white/40 font-normal">(pisahkan koma)</span>
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="budidaya nila, bioflok, kolam terpal"
                className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white text-sm placeholder:text-white/35 focus:outline-none focus:border-aqua-glow/50"
              />
              {parsedTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {parsedTags.map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-aqua-glow/15 border border-aqua-glow/25 px-2.5 py-0.5 text-[11px] font-semibold text-aqua-glow"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* SEO Optimization */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-white/80 border-b border-white/10 pb-2">
              Optimasi SEO
            </h3>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-white/60">SEO Title</label>
                <span className={`text-[11px] ${getCharColor(seoTitle.length, 60)}`}>
                  {seoTitle.length}/60
                </span>
              </div>
              <input
                type="text"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder="Kosongkan untuk pakai judul utama"
                className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white text-sm placeholder:text-white/35 focus:outline-none focus:border-aqua-glow/50"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-white/60">SEO Description</label>
                <span className={`text-[11px] ${getCharColor(seoDesc.length, 160)}`}>
                  {seoDesc.length}/160
                </span>
              </div>
              <textarea
                value={seoDesc}
                onChange={(e) => setSeoDesc(e.target.value)}
                rows={3}
                placeholder="Kosongkan untuk pakai ringkasan artikel"
                className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white text-sm placeholder:text-white/35 focus:outline-none focus:border-aqua-glow/50 resize-none"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
