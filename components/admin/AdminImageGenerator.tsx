'use client'

import { useState } from 'react'
import { Sparkles, Loader2, Image as ImageIcon, X, AlertCircle } from 'lucide-react'

interface AdminImageGeneratorProps {
  slug: string
  onSuccess?: () => void
}

export function AdminImageGenerator({ slug, onSuccess }: AdminImageGeneratorProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [prompt, setPrompt] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleGenerate = async () => {
    if (!prompt.trim()) return
    setLoading(true)
    setError('')

    try {
      const res = await fetch(`/api/admin/artikel/${slug}/image`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      })

      if (!res.ok) {
        const text = await res.text()
        let parsedError = text
        try {
          const json = JSON.parse(text) as { error?: string }
          if (json.error) {
            parsedError = json.error
          }
        } catch {
          // Gunakan raw text apabila respons server bukan JSON
        }
        throw new Error(parsedError || `Gagal membuat ulang gambar (HTTP ${res.status})`)
      }

      const data = (await res.json()) as {
        success?: boolean
        data?: { gambarUrl?: string }
        error?: string
      }
      if (data.success && data.data?.gambarUrl) {
        setIsOpen(false)
        setPrompt('')
        if (onSuccess) onSuccess()
      } else {
        throw new Error(data.error || 'Gagal mengubah gambar')
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="flex-shrink-0 rounded-lg border border-transparent p-1.5 text-[var(--admin-text-muted)] hover:border-[var(--admin-border)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-accent-text)] transition-colors"
        title="Generate Ulang Gambar (AI)"
      >
        <Sparkles className="h-4 w-4" />
      </button>

      {/* Modal Dialog */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="admin-card w-full max-w-lg shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--admin-border)] flex items-center justify-between gap-3">
              <h3 className="font-semibold text-[var(--admin-text)] flex items-center gap-2 text-base">
                <ImageIcon className="w-4 h-4 text-[var(--admin-accent-text)]" />
                <span>Generate Ulang Gambar</span>
              </h3>
              <button
                type="button"
                onClick={() => !loading && setIsOpen(false)}
                className="rounded-lg p-1 text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-text)] transition-colors"
                disabled={loading}
                aria-label="Tutup dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--admin-text-secondary)] mb-1.5">
                  Prompt Gambar (Bahasa Inggris disarankan)
                </label>
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g. close-up photograph of a farmer feeding tilapia in a round tarpaulin biofloc pond, golden morning light..."
                  className="admin-input w-full text-sm resize-y min-h-[110px]"
                  disabled={loading}
                />
              </div>

              {error && (
                <div className="flex items-start gap-2 p-3 rounded-lg border border-[var(--admin-danger)] bg-[var(--admin-danger-soft)] text-[var(--admin-danger)] text-xs font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-[var(--admin-surface-muted)] border-t border-[var(--admin-border)] flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                disabled={loading}
                className="admin-btn-secondary text-xs px-4 py-2"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleGenerate()}
                disabled={loading || !prompt.trim()}
                className="admin-btn-primary text-xs px-4 py-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Generate Gambar</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
