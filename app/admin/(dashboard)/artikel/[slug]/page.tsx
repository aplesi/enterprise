'use client'

import { useState, useEffect, use } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  Save,
  Loader2,
  FileText,
  Tag,
  User,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react'
import { KATEGORI_LIST } from '@/config/kategori'
import { PENULIS_LIST } from '@/config/penulis'
import { CloudinaryImageUploader } from '@/components/admin/CloudinaryImageUploader'

interface ArticleForm {
  judul: string
  ringkasan: string
  kategori: string
  penulis: string
  tags: string
  status: 'draft' | 'published'
  seoTitle: string
  seoDesc: string
  konten: string
}

interface ArticleDetailApiResponse {
  success: boolean
  data?: {
    judul?: string
    ringkasan?: string
    kategori?: string
    penulis?: string
    tags?: string[] | string
    status?: 'draft' | 'published'
    seoTitle?: string
    seoDesc?: string
    konten?: string
    gambar?: string
  }
  error?: string
}

interface ImageRegenerateResponse {
  success: boolean
  data?: {
    gambarUrl?: string
  }
  error?: string
}

export default function EditArtikelPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = use(params)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [generatingAiImage, setGeneratingAiImage] = useState(false)
  const [aiPrompt, setAiPrompt] = useState('')
  const [aiImageMsg, setAiImageMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [gambarUtama, setGambarUtama] = useState('')

  const [formData, setFormData] = useState<ArticleForm>({
    judul: '',
    ringkasan: '',
    kategori: KATEGORI_LIST[0]?.nama || 'Pembenihan',
    penulis: PENULIS_LIST[0]?.nama || 'Andi',
    tags: '',
    status: 'draft',
    seoTitle: '',
    seoDesc: '',
    konten: '',
  })

  useEffect(() => {
    async function fetchArticle() {
      try {
        const res = await fetch(`/api/admin/artikel/${slug}`)
        const data = (await res.json()) as ArticleDetailApiResponse

        if (data.success && data.data) {
          const art = data.data
          setFormData({
            judul: art.judul || '',
            ringkasan: art.ringkasan || '',
            kategori: art.kategori || KATEGORI_LIST[0]?.nama || 'Pembenihan',
            penulis: art.penulis || 'Andi',
            tags: Array.isArray(art.tags) ? art.tags.join(', ') : (art.tags || ''),
            status: art.status === 'published' ? 'published' : 'draft',
            seoTitle: art.seoTitle || '',
            seoDesc: art.seoDesc || '',
            konten: art.konten || '',
          })
          setGambarUtama(art.gambar || '')
        } else {
          setError(data.error || 'Artikel tidak ditemukan')
        }
      } catch (err: unknown) {
        setError('Gagal memuat artikel: ' + (err instanceof Error ? err.message : String(err)))
      } finally {
        setLoading(false)
      }
    }
    fetchArticle()
  }, [slug])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    setSuccess(false)
  }

  async function handleSave() {
    if (!formData.judul.trim()) {
      setError('Judul artikel tidak boleh kosong.')
      return
    }
    if (!formData.konten.trim()) {
      setError('Konten artikel tidak boleh kosong.')
      return
    }

    setSaving(true)
    setError('')
    setSuccess(false)

    try {
      const tagsArray = formData.tags.split(',').map((t) => t.trim()).filter(Boolean)

      const payload = {
        ...formData,
        gambar: gambarUtama.trim() || '/images/og-default.png',
        tags: tagsArray,
      }

      const res = await fetch(`/api/admin/artikel/${slug}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = (await res.json()) as { success?: boolean; error?: string }
      if (data.success) {
        setSuccess(true)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else {
        throw new Error(data.error || 'Gagal menyimpan artikel')
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan artikel')
    } finally {
      setSaving(false)
    }
  }

  async function handleRegenerateAiImage() {
    const promptToUse = aiPrompt.trim() || formData.judul.trim()
    if (!promptToUse) {
      setAiImageMsg({ type: 'error', text: 'Isi prompt gambar atau judul artikel terlebih dahulu.' })
      return
    }

    setGeneratingAiImage(true)
    setAiImageMsg(null)
    try {
      const res = await fetch(`/api/admin/artikel/${slug}/image`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: promptToUse }),
      })

      const data = (await res.json()) as ImageRegenerateResponse
      if (!res.ok || !data.success || !data.data?.gambarUrl) {
        throw new Error(data.error || 'Gagal generate ulang gambar AI')
      }

      setGambarUtama(data.data.gambarUrl)
      setAiPrompt('')
      setAiImageMsg({ type: 'success', text: 'Gambar AI baru berhasil dibuat dan disimpan ke Cloudinary & D1.' })
    } catch (err: unknown) {
      setAiImageMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Terjadi kesalahan saat generate gambar AI',
      })
    } finally {
      setGeneratingAiImage(false)
    }
  }

  const kategoriOptions = KATEGORI_LIST.some((k) => k.nama === formData.kategori)
    ? KATEGORI_LIST.map((k) => k.nama)
    : [formData.kategori, ...KATEGORI_LIST.map((k) => k.nama)].filter(Boolean)

  const penulisOptions = PENULIS_LIST.some((p) => p.nama === formData.penulis)
    ? PENULIS_LIST.map((p) => p.nama)
    : [formData.penulis, ...PENULIS_LIST.map((p) => p.nama)].filter(Boolean)

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32 space-y-4">
        <Loader2 className="w-10 h-10 animate-spin text-aqua-glow" />
        <p className="text-white/60">Memuat data artikel...</p>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/artikel"
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-lg font-bold text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-aqua-glow" />
              Edit Artikel
            </h1>
            <p className="text-xs text-white/50 mt-1 font-mono">{slug}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {formData.status === 'published' && (
            <Link
              href={`/artikel/${slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-white/80 hover:bg-white/10 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              Lihat Live
            </Link>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 gradient-aqua text-white px-5 py-2.5 rounded-lg font-bold shadow-glow hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-300 rounded-xl flex items-center gap-3 text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 rounded-xl flex items-center gap-3 text-sm">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          <span>Perubahan berhasil disimpan langsung ke Cloudflare D1 dan langsung aktif tanpa rebuild.</span>
        </div>
      )}

      {/* Grid Editor (tanpa tag <form> sesuai AGENTS.md) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Kolom Kiri (Utama) */}
        <div className="lg:col-span-2 space-y-5">
          <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-4">
            <div>
              <label className="block text-sm font-semibold text-white/80 mb-1.5">Judul Artikel</label>
              <input
                type="text"
                name="judul"
                value={formData.judul}
                onChange={handleChange}
                className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-aqua-glow/50"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-white/80 mb-1.5">Ringkasan</label>
              <textarea
                name="ringkasan"
                value={formData.ringkasan}
                onChange={handleChange}
                rows={3}
                className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-aqua-glow/50 resize-y"
              />
            </div>
          </div>

          <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-4 flex flex-col h-[600px]">
            <div className="flex items-center justify-between">
              <label className="block text-sm font-semibold text-white/80">Konten (Markdown)</label>
              <a
                href="https://www.markdownguide.org/cheat-sheet/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-aqua-glow hover:underline"
              >
                Panduan Markdown
              </a>
            </div>
            <textarea
              name="konten"
              value={formData.konten}
              onChange={handleChange}
              className="w-full flex-1 bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white font-mono text-sm focus:outline-none focus:border-aqua-glow/50 resize-none"
            />
          </div>
        </div>

        {/* Kolom Kanan (Sidebar Edit) */}
        <div className="space-y-5">
          {/* Upload Foto Cloudinary + Generate Ulang AI */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-4">
            <CloudinaryImageUploader
              value={gambarUtama}
              onChange={(url) => {
                setGambarUtama(url)
                setSuccess(false)
              }}
              slug={slug}
              label="Gambar Utama"
              disabled={saving || generatingAiImage}
            />

            <div className="pt-4 border-t border-white/10 space-y-2.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-white/60">
                Atau Generate Ulang dengan AI
              </label>
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                disabled={generatingAiImage}
                placeholder="Prompt opsional (kosong = pakai judul artikel)"
                className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-aqua-glow/50"
              />
              <button
                type="button"
                onClick={handleRegenerateAiImage}
                disabled={generatingAiImage || saving}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-aqua-glow/30 bg-aqua-glow/10 px-3.5 py-2 text-xs font-bold text-aqua-glow hover:bg-aqua-glow/20 transition-colors disabled:opacity-50"
              >
                {generatingAiImage ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Membuat Gambar AI...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    Generate Ulang AI
                  </>
                )}
              </button>

              {aiImageMsg && (
                <div
                  className={`rounded-lg px-3 py-2 text-xs border ${
                    aiImageMsg.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-300'
                      : 'bg-red-500/10 border-red-400/30 text-red-300'
                  }`}
                >
                  {aiImageMsg.text}
                </div>
              )}
            </div>
          </div>

          {/* Meta Info */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-4">
            <div>
              <label className="text-sm font-semibold text-white/80 mb-1.5 flex items-center gap-2">
                <Tag className="w-4 h-4 text-aqua-glow" /> Kategori
              </label>
              <select
                name="kategori"
                value={formData.kategori}
                onChange={handleChange}
                className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-aqua-glow/50"
              >
                {kategoriOptions.map((kat) => (
                  <option key={kat} value={kat} className="bg-navy-deep text-white">
                    {kat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm font-semibold text-white/80 mb-1.5 flex items-center gap-2">
                <User className="w-4 h-4 text-aqua-glow" /> Penulis / Editor
              </label>
              <select
                name="penulis"
                value={formData.penulis}
                onChange={handleChange}
                className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-aqua-glow/50"
              >
                {penulisOptions.map((nama) => (
                  <option key={nama} value={nama} className="bg-navy-deep text-white">
                    {nama}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-white/80 mb-1.5">
                Tags <span className="text-white/40 font-normal">(pisahkan dgn koma)</span>
              </label>
              <input
                type="text"
                name="tags"
                value={formData.tags}
                onChange={handleChange}
                className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-aqua-glow/50"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-white/80 mb-1.5">Status Publish</label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-aqua-glow/50"
              >
                <option value="published" className="bg-navy-deep text-white">Published (Terbit)</option>
                <option value="draft" className="bg-navy-deep text-white">Draft (Konsep)</option>
              </select>
            </div>
          </div>

          {/* SEO Info */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-white/80 border-b border-white/10 pb-2">
              Optimasi SEO
            </h3>

            <div>
              <label className="block text-xs font-semibold text-white/60 mb-1.5">SEO Title (Maks. 60 karakter)</label>
              <input
                type="text"
                name="seoTitle"
                value={formData.seoTitle}
                onChange={handleChange}
                className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-aqua-glow/50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-white/60 mb-1.5">SEO Description (Maks. 160 karakter)</label>
              <textarea
                name="seoDesc"
                value={formData.seoDesc}
                onChange={handleChange}
                rows={4}
                className="w-full bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-aqua-glow/50 resize-none"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
