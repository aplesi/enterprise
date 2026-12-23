// app/(public)/penulis/[nama]/page.tsx
// Halaman profil penulis & tim redaksi — penguatan E-E-A-T (Experience, Expertise,
// Authoritativeness, Trustworthiness) untuk Asosiasi Pembudidaya Ikan Seluruh Indonesia (APLESI).

import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import { getArtikelByPenulis } from '@/lib/db/artikel'
import { formatTanggal, safeJsonLdStringify } from '@/lib/utils'
import { siteConfig } from '@/config/site'
import { PENULIS_BY_SLUG, PENULIS_LIST } from '@/config/penulis'
import { ArticleImageWithFallback } from '@/components/blog/ArticleImageWithFallback'

export const revalidate = 300 // cache 5 menit
export const dynamicParams = false // Pastikan slug penulis tak dikenal langsung HTTP 404 (anti Soft-404)

const PER_HALAMAN = 12

export async function generateStaticParams() {
  return PENULIS_LIST.map((p) => ({ nama: p.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ nama: string }>
}): Promise<Metadata> {
  const { nama } = await params
  const info = PENULIS_BY_SLUG[nama]
  if (!info) notFound()
  return {
    title: `${info.nama} — Profil Penulis | ${siteConfig.name}`,
    description: info.bio,
    alternates: { canonical: `${siteConfig.url}/penulis/${nama}` },
  }
}

export default async function PenulisPage({
  params,
  searchParams,
}: {
  params: Promise<{ nama: string }>
  searchParams: Promise<{ halaman?: string }>
}) {
  const { nama } = await params
  const sp = await searchParams
  const info = PENULIS_BY_SLUG[nama]
  if (!info) notFound()

  const semuaArtikel = await getArtikelByPenulis(info.nama)
  const totalArtikel = semuaArtikel.length
  const totalHalaman = Math.max(1, Math.ceil(totalArtikel / PER_HALAMAN))
  const halaman = Math.min(totalHalaman, Math.max(1, parseInt(sp.halaman || '1', 10) || 1))
  const artikelTampil = semuaArtikel.slice((halaman - 1) * PER_HALAMAN, halaman * PER_HALAMAN)

  const editorLain = PENULIS_LIST.filter((p) => p.tipe === 'Person' && p.slug !== info.slug)

  const schemaJsonLd =
    info.tipe === 'Person'
      ? safeJsonLdStringify({
          '@context': 'https://schema.org',
          '@type': 'Person',
          name: info.nama,
          jobTitle: info.peran,
          url: `${siteConfig.url}/penulis/${nama}`,
          description: info.bio,
          knowsAbout: info.spesialisasi,
          memberOf: {
            '@type': 'Organization',
            name: siteConfig.fullName,
            url: siteConfig.url,
          },
          worksFor: {
            '@type': 'Organization',
            name: siteConfig.fullName,
            url: siteConfig.url,
          },
        })
      : safeJsonLdStringify({
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: info.nama,
          url: `${siteConfig.url}/penulis/${nama}`,
          description: info.bio,
          parentOrganization: {
            '@type': 'Organization',
            name: siteConfig.fullName,
            url: siteConfig.url,
          },
        })

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: schemaJsonLd }} />

      <div className="max-w-4xl mx-auto px-4 py-10">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-gray-500 mb-6">
          <Link href="/" prefetch={false} className="hover:text-accent transition-colors">Beranda</Link>
          <span aria-hidden="true">›</span>
          <Link href="/tentang-kami" prefetch={false} className="hover:text-accent transition-colors">Tim Redaksi</Link>
          <span aria-hidden="true">›</span>
          <span className="text-[#0a1628] font-medium">{info.nama}</span>
        </nav>

        <header className="mb-8 pb-8 border-b border-border">
          <div className="flex items-start gap-4 mb-4">
            <div className="w-14 h-14 shrink-0 rounded-full bg-sky-100 text-[#0e7490] font-black text-2xl flex items-center justify-center">
              {info.nama.charAt(0)}
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tight text-[#0a1628]">{info.nama}</h1>
              <p className="text-accent font-semibold mt-0.5">{info.peran}</p>
              <p className="text-xs text-muted-foreground mt-1">Spesialisasi: {info.spesialisasi}</p>
            </div>
          </div>

          <p className="text-gray-600 leading-relaxed max-w-2xl">{info.bio}</p>

          <ul className="mt-5 space-y-2">
            {info.kredensial.map((k, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-gray-600">
                <span className="text-accent mt-0.5" aria-hidden="true">✓</span>
                <span>{k}</span>
              </li>
            ))}
          </ul>
        </header>

        <section>
          <h2 className="text-xl font-bold text-[#0a1628] mb-5">
            Panduan oleh {info.nama} ({totalArtikel})
          </h2>

          {artikelTampil.length === 0 ? (
            <div className="rounded-xl border border-border bg-secondary/40 p-6 text-sm text-gray-600">
              <p className="mb-3">
                Artikel terbaru APLESI kini ditulis dan ditinjau langsung oleh editor teknis kami secara individual untuk menjaga transparansi E-E-A-T:
              </p>
              <div className="flex flex-wrap gap-2">
                {editorLain.map((e) => (
                  <Link
                    key={e.slug}
                    href={`/penulis/${e.slug}`}
                    prefetch={false}
                    className="inline-flex items-center rounded-lg bg-white border border-border px-3 py-1.5 font-semibold text-accent hover:border-[#0e7490]/50 transition-colors"
                  >
                    {e.nama} — {e.spesialisasi}
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {artikelTampil.map((artikel) => (
                  <article
                    key={artikel.slug}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0e7490]/40 hover:shadow-md"
                  >
                    <Link
                      href={`/artikel/${artikel.slug}`}
                      prefetch={false}
                      aria-label={artikel.judul}
                      className="block overflow-hidden bg-secondary"
                    >
                      <ArticleImageWithFallback
                        src={artikel.gambar}
                        alt={artikel.judul}
                        judul={artikel.judul}
                        kategori={artikel.kategori}
                        variant="card"
                      />
                    </Link>
                    <div className="flex flex-1 flex-col p-5">
                      <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-accent mb-1.5">
                        {artikel.kategori}
                      </span>
                      <h3 className="text-[17px] font-bold leading-snug text-[#0a1628] mb-2 line-clamp-2 group-hover:text-accent transition-colors">
                        <Link href={`/artikel/${artikel.slug}`} prefetch={false} className="hover:underline">
                          {artikel.judul}
                        </Link>
                      </h3>
                      <div className="mt-auto pt-3 flex items-center justify-between border-t border-border/60 text-xs text-muted-foreground">
                        <span>{formatTanggal(artikel.tanggal)}</span>
                        <span>{artikel.waktuBaca && artikel.waktuBaca > 0 ? artikel.waktuBaca : 5} mnt baca</span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              {totalHalaman > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  {halaman > 1 && (
                    <Link
                      href={`/penulis/${info.slug}${halaman - 1 > 1 ? `?halaman=${halaman - 1}` : ''}`}
                      className="rounded-lg border border-gray-200 px-3.5 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                      ← Sebelumnya
                    </Link>
                  )}
                  <span className="text-xs text-gray-500 px-2">
                    Halaman {halaman} dari {totalHalaman}
                  </span>
                  {halaman < totalHalaman && (
                    <Link
                      href={`/penulis/${info.slug}?halaman=${halaman + 1}`}
                      className="rounded-lg border border-gray-200 px-3.5 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                      Berikutnya →
                    </Link>
                  )}
                </div>
              )}
            </>
          )}
        </section>

        {editorLain.length > 0 && (
          <section className="mt-12 pt-8 border-t border-gray-200">
            <h2 className="text-base font-bold text-gray-900 mb-4">Tim Editor Teknis APLESI Lainnya</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {editorLain.map((e) => (
                <Link
                  key={e.slug}
                  href={`/penulis/${e.slug}`}
                  className="flex items-center gap-3 rounded-xl border border-border bg-white p-4 hover:border-[#0e7490]/50 transition-colors"
                >
                  <div className="w-10 h-10 shrink-0 rounded-full bg-sky-100 text-[#0e7490] font-bold flex items-center justify-center">
                    {e.nama.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-gray-900">{e.nama}</div>
                    <div className="text-xs text-gray-500 truncate">{e.spesialisasi}</div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  )
}
