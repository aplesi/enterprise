'use client'

import { useRef, useState } from 'react'
import { Upload, Loader2, Trash2, CheckCircle2, AlertCircle, Image as ImageIcon, Link2 } from 'lucide-react'

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
])

export interface CloudinaryImageUploaderProps {
  value: string
  previewUrl?: string
  onChange: (url: string) => void
  slug?: string
  folder?: string
  label?: string
  helperText?: string
  disabled?: boolean
}

interface UploadApiResponse {
  success: boolean
  data?: {
    url: string
    publicId: string
  }
  error?: string
}

export function CloudinaryImageUploader({
  value,
  previewUrl,
  onChange,
  slug,
  folder,
  label = 'Gambar Utama',
  helperText = 'Format JPG, PNG, WebP, atau GIF (maks. 5 MB). Gambar disimpan otomatis di Cloudinary.',
  disabled = false,
}: CloudinaryImageUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')
  const [imgBroken, setImgBroken] = useState(false)

  const displaySrc = (previewUrl && previewUrl.trim()) || (value && value.trim()) || ''
  const isCloudinary = displaySrc.includes('res.cloudinary.com')

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    // Reset input supaya file yang sama bisa dipilih ulang bila perlu
    e.target.value = ''

    setError('')
    setStatusMessage('')

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      setError('Format file tidak didukung. Gunakan gambar JPG, PNG, WebP, atau GIF.')
      return
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(2)
      setError(`Ukuran file terlalu besar (${sizeMb} MB). Maksimal ukuran gambar adalah 5 MB.`)
      return
    }

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      if (slug && slug.trim()) formData.append('slug', slug.trim())
      if (folder && folder.trim()) formData.append('folder', folder.trim())

      const res = await fetch('/api/admin/media/upload', {
        method: 'POST',
        body: formData,
      })

      const data = (await res.json()) as UploadApiResponse
      if (!res.ok || !data.success || !data.data?.url) {
        throw new Error(data.error || 'Gagal mengunggah gambar ke Cloudinary.')
      }

      setImgBroken(false)
      onChange(data.data.url)
      setStatusMessage('Foto berhasil diunggah ke Cloudinary.')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat mengunggah foto.')
    } finally {
      setUploading(false)
    }
  }

  function handleUrlChange(nextUrl: string) {
    setError('')
    setStatusMessage('')
    setImgBroken(false)
    onChange(nextUrl)
  }

  function handleClear() {
    setError('')
    setStatusMessage('')
    setImgBroken(false)
    onChange('')
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] flex items-center gap-1.5">
          <ImageIcon className="h-3.5 w-3.5 text-[var(--admin-accent-text)]" />
          {label}
        </label>
        {isCloudinary && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--admin-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--admin-accent-text)]">
            Cloudinary CDN
          </span>
        )}
      </div>

      {/* Preview Box */}
      {displaySrc && !imgBroken ? (
        <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-[var(--admin-surface-muted)] border border-[var(--admin-border)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={displaySrc}
            alt="Preview gambar artikel"
            onError={() => setImgBroken(true)}
            className="w-full h-full object-cover"
          />
          {displaySrc.startsWith('data:') && (
            <span className="absolute top-2.5 right-2.5 rounded-md bg-[var(--admin-accent)] px-2 py-0.5 text-[10px] font-semibold text-white">
              Preview Instan
            </span>
          )}
        </div>
      ) : (
        <div className="w-full aspect-video rounded-lg bg-[var(--admin-surface-muted)] border border-dashed border-[var(--admin-border-strong)] flex flex-col items-center justify-center text-[var(--admin-text-muted)] text-xs gap-2 p-4 text-center">
          <ImageIcon className="h-8 w-8 text-[var(--admin-text-muted)]" />
          <span>
            {imgBroken
              ? 'Gambar tidak dapat dimuat — coba unggah ulang atau periksa URL.'
              : 'Belum ada gambar utama'}
          </span>
        </div>
      )}

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileSelect}
        disabled={disabled || uploading}
        className="hidden"
      />

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled || uploading}
          className="admin-btn-primary text-xs px-3.5 py-2"
        >
          {uploading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Mengunggah ke Cloudinary...</span>
            </>
          ) : (
            <>
              <Upload className="h-3.5 w-3.5" />
              <span>Upload Foto ke Cloudinary</span>
            </>
          )}
        </button>

        {displaySrc && (
          <button
            type="button"
            onClick={handleClear}
            disabled={disabled || uploading}
            className="admin-btn-danger text-xs px-3 py-2"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Hapus Gambar</span>
          </button>
        )}
      </div>

      {/* URL Input Opsional */}
      <div className="space-y-1.5">
        <div className="relative">
          <Link2 className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--admin-text-muted)]" />
          <input
            type="url"
            value={value}
            onChange={(e) => handleUrlChange(e.target.value)}
            disabled={disabled || uploading}
            placeholder="Atau tempel URL Cloudinary (https://res.cloudinary.com/...)"
            className="admin-input w-full pl-9 text-xs"
          />
        </div>
        <p className="text-[11px] text-[var(--admin-text-muted)] leading-relaxed">{helperText}</p>
      </div>

      {/* Feedback */}
      {statusMessage && (
        <div className="flex items-center gap-2 rounded-lg border border-[var(--admin-accent)] bg-[var(--admin-accent-soft)] px-3 py-2 text-xs font-medium text-[var(--admin-accent-text)]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}
      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-[var(--admin-danger)] bg-[var(--admin-danger-soft)] px-3 py-2 text-xs font-medium text-[var(--admin-danger)]">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  )
}
