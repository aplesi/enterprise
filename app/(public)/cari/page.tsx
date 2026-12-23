// app/(blog)/cari/page.tsx

import type { Metadata } from 'next'
import Link from 'next/link'
import { Search } from 'lucide-react'
import { searchArtikel } from '@/lib/db/artikel'
import { formatTanggal } from '@/lib/utils'
import { CariSearchBar } from '@/components/blog/CariSearchBar'
import { ArticleImageWithFallback } from '@/components/blog/ArticleImageWithFallback'


export const metadata: Metadata = {
  title: 'Cari Artikel',
  description: 'Cari artikel budidaya ikan di Aplesi',
  robots: { index: false }, // jangan index halaman hasil pencarian
}

export default async function CariPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  const { q } = await searchParams
  const query = q?.toLowerCase().trim() || ''

  const hasil = query ? await searchArtikel(query) : []

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Search bar */}
      <div className="mb-8">
        <h1 className="text-xl font-semibold text-gray-900 mb-4">
          {query ? `Hasil pencarian: "${query}"` : 'Cari Artikel'}
        </h1>
        <CariSearchBar initialQuery={query} />
      </div>

      {/* Hasil */}
      {query && (
        <div>
          <p className="text-xs text-gray-500 mb-5">
            Ditemukan <strong>{hasil.length}</strong> artikel untuk "{query}"
          </p>

          {hasil.length === 0 ? (
            <div className="text-center py-16">
              <Search className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-[#0a1628] mb-2">
                Artikel tidak ditemukan
              </h2>
              <p className="text-sm text-gray-500 mb-5">
                Coba gunakan kata kunci yang berbeda
              </p>
              <div className="flex flex-wrap gap-2 justify-center">
                {['ikan nila', 'pakan', 'penyakit', 'kolam terpal', 'panen'].map((saran) => (
                  <Link
                    key={saran}
                    href={`/cari?q=${encodeURIComponent(saran)}`}
                    prefetch={false}
                    className="rounded-full border border-border bg-white px-3.5 py-1.5 text-xs font-medium text-[#1a2f4d] hover:border-[#0e7490] hover:text-[#0e7490] transition-colors"
                  >
                    {saran}
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {hasil.map((artikel) => (
                <Link
                  key={artikel.slug}
                  href={`/artikel/${artikel.slug}`}
                  prefetch={false}
                  className="flex gap-4 p-4 bg-white border border-border rounded-xl hover:shadow-md hover:border-[#0e7490]/40 transition-all group"
                >
                  {artikel.gambar && (
                    <ArticleImageWithFallback
                      src={artikel.gambar}
                      alt={artikel.judul}
                      judul={artikel.judul}
                      kategori={artikel.kategori}
                      variant="sidebar"
                      className="w-20 h-20"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="inline-flex items-center rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-[11px] font-semibold text-[#0e7490]">
                        {artikel.kategori}
                      </span>
                    </div>
                    <h2 className="text-sm font-semibold text-[#0a1628] group-hover:text-accent transition-colors mb-1 line-clamp-1">
                      {highlight(artikel.judul, query)}
                    </h2>
                    <p className="text-xs text-gray-500 line-clamp-2">
                      {artikel.ringkasan}
                    </p>
                    <div className="flex items-center gap-2 mt-1.5 text-xs text-gray-400">
                      <span>{formatTanggal(artikel.tanggal)}</span>
                      <span>·</span>
                      <span>{artikel.waktuBaca && artikel.waktuBaca > 0 ? artikel.waktuBaca : 5} mnt baca</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Pencarian populer (jika belum ada query) */}
      {!query && (
        <div>
          <h2 className="text-sm font-semibold text-gray-800 mb-3">Pencarian Populer</h2>
          <div className="flex flex-wrap gap-2">
            {[
              'budidaya ikan nila', 'pakan ikan alami', 'kolam terpal',
              'penyakit white spot', 'cara panen ikan', 'bioflok',
              'nila merah', 'probiotik ikan', 'analisa usaha ikan',
            ].map((topik) => (
              <Link
                key={topik}
                href={`/cari?q=${encodeURIComponent(topik)}`}
                prefetch={false}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white border border-border hover:border-[#0e7490] hover:text-[#0e7490] text-[#1a2f4d] rounded-full text-xs font-medium transition-colors"
              >
                <Search className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                {topik}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// Highlight kata yang dicari dalam teks
function highlight(text: string, query: string): React.ReactNode {
  if (!query) return text
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'))
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="bg-yellow-100 text-yellow-800 rounded px-0.5">
            {part}
          </mark>
        ) : (
          part
        )
      )}
    </>
  )
}
