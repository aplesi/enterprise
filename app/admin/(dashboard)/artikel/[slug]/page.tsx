'use client'

import { useState, useEffect, use, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { marked } from 'marked'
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
  Code,
  Eye,
  Trash2,
  Send,
  Archive,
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
  const router = useRouter()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [generatingAiImage, setGeneratingAiImage] = useState(false)
  const [aiPrompt, setAiPrompt] = useState('')
  const [aiImageMsg, setAiImageMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [gambarUtama, setGambarUtama] = useState('')
  const [editorMode, setEditorMode] = useState<'write' | 'preview'>('write')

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
        const res = await fetch(`/api/admin/artikel/${encodeURIComponent(slug)}`)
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

  const previewHtml = useMemo(() => {
    if (!formData.konten.trim()) return ''
    return marked.parse(formData.konten) as string
  }, [formData.konten])

  const wordCount = useMemo(() => {
    if (!formData.konten.trim()) return 0
    return formData.konten.trim().split(/\s+/).filter(Boolean).length
  }, [formData.konten])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    setSuccess(false)
  }

  async function handleSave(overrideStatus?: 'draft' | 'published') {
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

    const targetStatus = overrideStatus ?? formData.status

    try {
      const tagsArray = formData.tags.split(',').map((t) => t.trim()).filter(Boolean)

      const payload = {
        ...formData,
        status: targetStatus,
        gambar: gambarUtama.trim() || '/images/og-default.png',
        tags: tagsArray,
      }

      const res = await fetch(`/api/admin/artikel/${encodeURIComponent(slug)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = (await res.json()) as { success?: boolean; error?: string }
      if (data.success) {
        if (overrideStatus && overrideStatus !== formData.status) {
          setFormData((prev) => ({ ...prev, status: overrideStatus }))
        }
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

  async function handleDelete() {
    setDeleting(true)
    setError('')
    try {
      const res = await fetch(`/api/admin/artikel/${encodeURIComponent(slug)}`, {
        method: 'DELETE',
      })
      const data = (await res.json()) as { success?: boolean; error?: string }
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal menghapus artikel')
      }
      router.push('/admin/artikel')
      router.refresh()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat menghapus artikel')
      setConfirmDelete(false)
    } finally {
      setDeleting(false)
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
      const res = await fetch(`/api/admin/artikel/${encodeURIComponent(slug)}/image`, {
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
      <div className="flex flex-col items-center justify-center py-32 space-y-3 text-[var(--admin-text-muted)]">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--admin-accent)]" />
        <p className="text-sm">Memuat data artikel...</p>
      </div>
    )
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
              Edit Artikel
            </h1>
            <p className="text-xs text-[var(--admin-text-muted)] mt-0.5 font-mono">/artikel/{slug}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {confirmDelete ? (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[var(--admin-danger)]">Hapus permanen?</span>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="admin-btn-danger inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                {deleting ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
                className="admin-btn-secondary px-3 py-2 text-xs font-medium disabled:opacity-50"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              disabled={saving}
              className="admin-btn-danger inline-flex items-center gap-1.5 px-3.5 py-2 text-sm disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              Hapus
            </button>
          )}
          {formData.status === 'published' && (
            <Link
              href={`/artikel/${slug}`}
              target="_blank"
              className="admin-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-sm"
            >
              <ExternalLink className="w-4 h-4" />
              Lihat Live
            </Link>
          )}
          {formData.status === 'draft' ? (
            <>
              <button
                type="button"
                onClick={() => handleSave('draft')}
                disabled={saving || deleting}
                className="admin-btn-secondary inline-flex items-center gap-2 px-3.5 py-2 text-sm disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Simpan Draft
              </button>
              <button
                type="button"
                onClick={() => handleSave('published')}
                disabled={saving || deleting}
                className="admin-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {saving ? 'Mempublikasikan...' : 'Publish Artikel'}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleSave('draft')}
                disabled={saving || deleting}
                className="admin-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-sm disabled:opacity-50"
              >
                <Archive className="w-4 h-4" />
                Jadikan Draft
              </button>
              <button
                type="button"
                onClick={() => handleSave()}
                disabled={saving || deleting}
                className="admin-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-[var(--admin-danger)] bg-[var(--admin-danger-soft)] text-[var(--admin-danger)] flex items-center gap-3 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 rounded-xl border border-[var(--admin-accent)] bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)] flex items-center gap-3 text-sm">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>Perubahan berhasil disimpan langsung ke Cloudflare D1 dan langsung aktif tanpa rebuild.</span>
        </div>
      )}

      {/* 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Kolom Kiri (Utama) */}
        <div className="lg:col-span-2 space-y-5">
          <div className="admin-card p-5 space-y-4">
            <div>
              <label className="block text-sm font-semibold text-[var(--admin-text)] mb-1.5">Judul Artikel</label>
              <input
                type="text"
                name="judul"
                value={formData.judul}
                onChange={handleChange}
                className="admin-input w-full text-base font-medium"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[var(--admin-text)] mb-1.5">Ringkasan</label>
              <textarea
                name="ringkasan"
                value={formData.ringkasan}
                onChange={handleChange}
                rows={3}
                className="admin-input w-full text-sm resize-y"
              />
            </div>
          </div>

          <div className="admin-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--admin-border)] pb-3">
              <div className="flex items-center gap-2.5">
                <label className="text-sm font-semibold text-[var(--admin-text)]">Konten (Markdown)</label>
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
                name="konten"
                value={formData.konten}
                onChange={handleChange}
                rows={22}
                className="admin-input w-full min-h-[520px] font-mono text-sm resize-y leading-relaxed"
              />
            ) : (
              <div
                className="prose prose-sm max-w-none min-h-[520px] max-h-[680px] overflow-y-auto rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-muted)] p-5"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            )}
          </div>
        </div>

        {/* Kolom Kanan (Sidebar Edit) */}
        <div className="space-y-5">
          {/* Upload Foto Cloudinary + Generate Ulang AI */}
          <div className="admin-card p-5 space-y-4">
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

            <div className="pt-4 border-t border-[var(--admin-border)] space-y-2.5">
              <label className="block text-xs font-semibold text-[var(--admin-text-secondary)]">
                Atau Generate Ulang dengan AI
              </label>
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                disabled={generatingAiImage}
                placeholder="Prompt opsional (kosong = pakai judul artikel)"
                className="admin-input w-full text-xs"
              />
              <button
                type="button"
                onClick={handleRegenerateAiImage}
                disabled={generatingAiImage || saving}
                className="admin-btn-secondary w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {generatingAiImage ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Membuat Gambar AI...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-[var(--admin-accent-text)]" />
                    Generate Ulang AI
                  </>
                )}
              </button>

              {aiImageMsg && (
                <div
                  className={`rounded-lg px-3 py-2 text-xs border ${
                    aiImageMsg.type === 'success'
                      ? 'bg-[var(--admin-accent-soft)] border-[var(--admin-accent)] text-[var(--admin-accent-text)]'
                      : 'bg-[var(--admin-danger-soft)] border-[var(--admin-danger)] text-[var(--admin-danger)]'
                  }`}
                >
                  {aiImageMsg.text}
                </div>
              )}
            </div>
          </div>

          {/* Meta Info */}
          <div className="admin-card p-5 space-y-4">
            <div>
              <label className="text-sm font-semibold text-[var(--admin-text)] mb-1.5 flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-[var(--admin-accent-text)]" /> Kategori
              </label>
              <select
                name="kategori"
                value={formData.kategori}
                onChange={handleChange}
                className="admin-input w-full text-sm"
              >
                {kategoriOptions.map((kat) => (
                  <option key={kat} value={kat}>
                    {kat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm font-semibold text-[var(--admin-text)] mb-1.5 flex items-center gap-1.5">
                <User className="w-4 h-4 text-[var(--admin-accent-text)]" /> Penulis / Editor
              </label>
              <select
                name="penulis"
                value={formData.penulis}
                onChange={handleChange}
                className="admin-input w-full text-sm"
              >
                {penulisOptions.map((nama) => (
                  <option key={nama} value={nama}>
                    {nama}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[var(--admin-text)] mb-1.5">
                Tags <span className="text-[var(--admin-text-muted)] font-normal text-xs">(pisahkan koma)</span>
              </label>
              <input
                type="text"
                name="tags"
                value={formData.tags}
                onChange={handleChange}
                className="admin-input w-full text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[var(--admin-text)] mb-1.5">Status Publish</label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                className="admin-input w-full text-sm"
              >
                <option value="published">Published (Terbit)</option>
                <option value="draft">Draft (Konsep)</option>
              </select>
            </div>
          </div>

          {/* SEO Info */}
          <div className="admin-card p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[var(--admin-text)] border-b border-[var(--admin-border)] pb-2">
              Optimasi SEO
            </h3>

            <div>
              <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-1.5">
                SEO Title (Maks. 60 karakter)
              </label>
              <input
                type="text"
                name="seoTitle"
                value={formData.seoTitle}
                onChange={handleChange}
                className="admin-input w-full text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-1.5">
                SEO Description (Maks. 160 karakter)
              </label>
              <textarea
                name="seoDesc"
                value={formData.seoDesc}
                onChange={handleChange}
                rows={4}
                className="admin-input w-full text-sm resize-none"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
