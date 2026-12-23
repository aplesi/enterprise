// app/(public)/kategori/[slug]/page.tsx

import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Home, BookOpen, Calendar, Clock, ChevronLeft, ChevronRight, Fish } from 'lucide-react'
import { getArtikelListing, countArtikelFiltered } from '@/lib/db/artikel'
import { formatTanggal } from '@/lib/utils'
import { KATEGORI_LIST, cariKategoriBySlug } from '@/config/kategori'
import { ArticleImageWithFallback } from '@/components/blog/ArticleImageWithFallback'
import { BreadcrumbJsonLd } from '@/components/seo/JsonLd'

export const revalidate = 300 // cache 5 menit
export const dynamicParams = true // Render dinamis di Cloudflare Worker; slug invalid tetap return HTTP 404 via notFound()

const PER_HALAMAN = 12

export async function generateStaticParams() {
  return KATEGORI_LIST.map((k) => ({ slug: k.slug }))
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams?: Promise<{ halaman?: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const info = cariKategoriBySlug(slug)
  if (!info) notFound()

  const sp = searchParams ? await searchParams : {}
  const parsedHalaman = parseInt(sp.halaman || '1', 10)
  const halaman = Number.isFinite(parsedHalaman) && parsedHalaman > 1 ? parsedHalaman : 1

  const canonical =
    halaman > 1
      ? `https://aplesi.my.id/kategori/${info.slug}?halaman=${halaman}`
      : `https://aplesi.my.id/kategori/${info.slug}`

  return {
    title:
      halaman > 1
        ? `${info.nama} — Artikel Budidaya Ikan (Halaman ${halaman})`
        : `${info.nama} — Artikel Budidaya Ikan`,
    description: halaman > 1 ? `${info.deskripsi} Halaman ${halaman}.` : info.deskripsi,
    alternates: { canonical },
    openGraph: {
      title: `${info.nama} | Aplesi`,
      description: info.deskripsi,
      url: canonical,
    },
  }
}

export default async function KategoriPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams?: Promise<{ halaman?: string }>
}) {
  const { slug } = await params
  const info = cariKategoriBySlug(slug)
  if (!info) notFound()

  const sp = searchParams ? await searchParams : {}
  const parsedHalaman = parseInt(sp.halaman || '1', 10)
  const halamanReq = Number.isFinite(parsedHalaman) && parsedHalaman > 0 ? parsedHalaman : 1

  const total = await countArtikelFiltered(info.nama)
  const totalHalaman = Math.max(1, Math.ceil(total / PER_HALAMAN))
  const halaman = Math.min(halamanReq, totalHalaman)

  const artikelList = await getArtikelListing({
    kategori: info.nama,
    limit: PER_HALAMAN,
    offset: (halaman - 1) * PER_HALAMAN,
  })

  const buildUrl = (page: number) =>
    page > 1 ? `/kategori/${info.slug}?halaman=${page}` : `/kategori/${info.slug}`

  const breadcrumbItems = [
    { name: 'Beranda', url: 'https://aplesi.my.id' },
    { name: 'Artikel', url: 'https://aplesi.my.id/artikel' },
    { name: info.nama, url: `https://aplesi.my.id/kategori/${info.slug}` },
  ]

  return (
    <div className="bg-background">
      <BreadcrumbJsonLd items={breadcrumbItems} />

      {/* Header Kategori */}
      <section className="relative overflow-hidden gradient-hero py-12 sm:py-16">
        <div className="pointer-events-none absolute -top-32 -left-32 h-72 w-72 rounded-full bg-accent/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -right-32 h-72 w-72 rounded-full bg-aqua-glow/15 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-sm text-white/70">
            <Link href="/" prefetch={false} className="inline-flex items-center gap-1 transition-colors hover:text-aqua-glow">
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>Beranda</span>
            </Link>
            <span aria-hidden="true">›</span>
            <Link href="/artikel" prefetch={false} className="transition-colors hover:text-aqua-glow">
              Artikel
            </Link>
            <span aria-hidden="true">›</span>
            <span className="font-medium text-aqua-glow">{info.nama}</span>
          </nav>

          <div className="max-w-3xl">
            <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-aqua-glow">
              Kategori Budidaya
            </div>
            <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-5xl">
              {info.nama}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/80 sm:text-base">
              {info.deskripsi}
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-sm font-semibold text-white">
              <BookOpen className="h-4 w-4 text-aqua-glow" aria-hidden="true" />
              <span>{total} artikel tersedia</span>
            </div>
          </div>
        </div>
      </section>

      {/* Navigasi Kategori Horizontal (Desktop & Mobile) */}
      <nav
        aria-label="Pilih kategori budidaya"
        className="border-b border-border bg-white"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ul className="pill-wrap flex gap-2 overflow-x-auto py-3.5 sm:overflow-visible">
            <li className="shrink-0">
              <Link
                href="/artikel"
                prefetch={false}
                className="inline-flex items-center rounded-full border border-border bg-white px-4 py-1.5 text-sm font-semibold text-[#1a2f4d] transition-colors hover:border-[#0e7490] hover:text-[#0e7490]"
              >
                Semua Kategori
              </Link>
            </li>
            {KATEGORI_LIST.map((kat) => {
              const aktif = kat.slug === info.slug
              return (
                <li key={kat.slug} className="shrink-0">
                  <Link
                    href={`/kategori/${kat.slug}`}
                    prefetch={false}
                    aria-current={aktif ? 'page' : undefined}
                    className={`inline-flex items-center rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                      aktif
                        ? 'bg-[#0e7490] text-white'
                        : 'border border-border bg-white text-[#1a2f4d] hover:border-[#0e7490] hover:text-[#0e7490]'
                    }`}
                  >
                    {kat.nama}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      </nav>

      {/* Grid Artikel 3 Kolom */}
      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {artikelList.length === 0 ? (
            <div className="rounded-2xl border border-border bg-secondary/40 px-6 py-20 text-center">
              <Fish className="mx-auto mb-4 h-12 w-12 text-muted-foreground/40" aria-hidden="true" />
              <h2 className="text-xl font-bold text-[#0a1628]">
                Belum ada artikel di kategori {info.nama}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Panduan baru akan segera diterbitkan. Jelajahi kategori lain atau lihat seluruh artikel yang tersedia.
              </p>
              <Link
                href="/artikel"
                prefetch={false}
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#0e7490] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#155e75]"
              >
                Lihat Semua Artikel
              </Link>
            </div>
          ) : (
            <>
              <div className="editorial-card-grid">
                {artikelList.map((artikel) => {
                  const tgl = formatTanggal(artikel.tanggal)
                  const baca = artikel.waktuBaca && artikel.waktuBaca > 0 ? artikel.waktuBaca : 5
                  return (
                    <article
                      key={artikel.slug}
                      className="editorial-card group overflow-hidden rounded-2xl border border-border bg-card transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0e7490]/40 hover:shadow-md"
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
                          kategori={info.nama}
                          variant="card"
                        />
                      </Link>

                      <div className="flex flex-col px-5 pt-5 pb-4">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-accent">
                            {info.nama}
                          </span>
                          <span className="flex shrink-0 items-center gap-1 text-muted-foreground">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            {baca} mnt
                          </span>
                        </div>

                        <h2 className="mt-2 line-clamp-2 text-[17px] font-bold leading-snug text-[#0a1628] transition-colors group-hover:text-accent">
                          <Link
                            href={`/artikel/${artikel.slug}`}
                            prefetch={false}
                            className="hover:underline"
                          >
                            {artikel.judul}
                          </Link>
                        </h2>

                        {artikel.ringkasan && (
                          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                            {artikel.ringkasan}
                          </p>
                        )}
                      </div>

                      <footer className="flex items-center justify-between border-t border-border/60 px-5 py-3.5 text-xs">
                        <span className="flex items-center gap-1.5 text-muted-foreground">
                          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                          {tgl || 'Terbaru'}
                        </span>
                        <Link
                          href={`/artikel/${artikel.slug}`}
                          prefetch={false}
                          className="font-semibold text-accent hover:underline"
                        >
                          Baca<span className="sr-only"> {artikel.judul}</span> →
                        </Link>
                      </footer>
                    </article>
                  )
                })}
              </div>

              {/* Pagination */}
              {totalHalaman > 1 && (
                <nav
                  aria-label="Navigasi halaman kategori"
                  className="mt-12 flex flex-wrap items-center justify-center gap-2"
                >
                  {halaman > 1 && (
                    <Link
                      href={buildUrl(halaman - 1)}
                      prefetch={false}
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-white px-4 py-2 text-sm font-semibold text-[#1a2f4d] transition-colors hover:border-[#0e7490] hover:text-[#0e7490]"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      Sebelumnya
                    </Link>
                  )}

                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(totalHalaman, 5) }, (_, i) => {
                      let p: number
                      if (totalHalaman <= 5) {
                        p = i + 1
                      } else if (halaman <= 3) {
                        p = i + 1
                      } else if (halaman >= totalHalaman - 2) {
                        p = totalHalaman - 4 + i
                      } else {
                        p = halaman - 2 + i
                      }
                      const aktif = p === halaman
                      return (
                        <Link
                          key={p}
                          href={buildUrl(p)}
                          prefetch={false}
                          aria-current={aktif ? 'page' : undefined}
                          className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold transition-colors ${
                            aktif
                              ? 'bg-[#0e7490] text-white'
                              : 'border border-border bg-white text-[#1a2f4d] hover:border-[#0e7490] hover:text-[#0e7490]'
                          }`}
                        >
                          {p}
                        </Link>
                      )
                    })}
                  </div>

                  {halaman < totalHalaman && (
                    <Link
                      href={buildUrl(halaman + 1)}
                      prefetch={false}
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-white px-4 py-2 text-sm font-semibold text-[#1a2f4d] transition-colors hover:border-[#0e7490] hover:text-[#0e7490]"
                    >
                      Berikutnya
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  )}
                </nav>
              )}

              <p className="mt-4 text-center text-xs text-muted-foreground">
                Menampilkan {(halaman - 1) * PER_HALAMAN + 1}–{Math.min(halaman * PER_HALAMAN, total)} dari {total} artikel
              </p>
            </>
          )}
        </div>
      </section>
    </div>
  )
}
