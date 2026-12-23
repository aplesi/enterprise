// app/(public)/artikel/[slug]/page.tsx

import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import { getArtikelBySlug, getAllSlugs, getArtikelTerkait } from '@/lib/db/artikel'
import { generateMetaArtikel, generateJsonLd } from '@/lib/seo'
import { formatTanggal, stripBodyH1 } from '@/lib/utils'
import { BreadcrumbJsonLd, FaqJsonLd, HowToJsonLd } from '@/components/seo/JsonLd'
import { extractFaq } from '@/lib/seo/faq'
import { extractHowToSteps } from '@/lib/seo/howto'
import { ArticleImageWithFallback } from '@/components/blog/ArticleImageWithFallback'
import { cariKategoriByNama } from '@/config/kategori'
import { getPenulisProfileByNama } from '@/config/penulis'

export const revalidate = 300 // cache 5 menit
export const dynamicParams = true // Mengizinkan artikel D1 baru langsung dirender tanpa menunggu rebuild statis

// Generate static params untuk semua artikel
export async function generateStaticParams() {
  const slugs = await getAllSlugs()
  return slugs.map((slug) => ({ slug }))
}

// Generate metadata per artikel (SEO otomatis)
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const artikel = await getArtikelBySlug(slug)
  if (!artikel) notFound()
  return generateMetaArtikel(artikel)
}

export default async function ArtikelDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const artikel = await getArtikelBySlug(slug)
  if (!artikel) notFound()

  // Ambil artikel terkait (kategori sama, bukan artikel ini)
  const artikelTerkait = await getArtikelTerkait(artikel.kategori, artikel.slug, 3)

  // Extract FAQ dari konten artikel (untuk JSON-LD FAQPage schema)
  const faqItems = extractFaq(artikel.konten)

  // Deteksi apakah konten HTML sudah memuat section FAQ agar tidak terduplikasi dua kali
  // Sekaligus bersihkan duplikasi <h1> dari body HTML agar tiap halaman hanya memiliki 1 <h1>
  const renderedHtml = stripBodyH1(artikel.kontenHtml || artikel.konten)
  const htmlSudahMemuatFaq =
    /(<section[^>]+id="[^"]*(faq|pertanyaan)[^"]*"|<h[23][^>]*>[^<]*(pertanyaan yang sering diajukan|pertanyaan kunci|\bfaq\b)[^<]*<\/h[23]>)/i.test(
      renderedHtml
    )

  // Extract langkah-langkah HowTo dari konten artikel (heading bernomor)
  const howToSteps = extractHowToSteps(artikel.konten)

  const kategoriInfo = cariKategoriByNama(artikel.kategori)
  const kategoriHref = kategoriInfo ? `/kategori/${kategoriInfo.slug}` : '/artikel'
  const kategoriUrl = kategoriInfo ? `https://aplesi.my.id/kategori/${kategoriInfo.slug}` : 'https://aplesi.my.id/artikel'

  const penulisProfile = getPenulisProfileByNama(artikel.penulis)

  const breadcrumbs = [
    { name: 'Beranda', url: 'https://aplesi.my.id' },
    { name: artikel.kategori, url: kategoriUrl },
    { name: artikel.judul, url: `https://aplesi.my.id/artikel/${artikel.slug}` },
  ]

  return (
    <>
      {/* === JSON-LD Schema === */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: generateJsonLd(artikel) }}
      />
      <BreadcrumbJsonLd items={breadcrumbs} />
      {faqItems.length > 0 && <FaqJsonLd items={faqItems} />}
      {howToSteps.length >= 2 && (
        <HowToJsonLd
          nama={artikel.judul}
          deskripsi={artikel.ringkasan}
          steps={howToSteps}
          gambar={artikel.gambar || undefined}
        />
      )}

      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex gap-8">

          {/* === KONTEN UTAMA === */}
          <main className="flex-1 min-w-0">

            {/* Breadcrumb */}
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-gray-500 mb-6">
              <Link href="/" prefetch={false} className="hover:text-accent transition-colors">Beranda</Link>
              <span aria-hidden="true">›</span>
              <Link href={kategoriHref} prefetch={false} className="hover:text-accent transition-colors">
                {artikel.kategori}
              </Link>
              <span aria-hidden="true">›</span>
              <span className="text-[#0a1628] line-clamp-1">{artikel.judul}</span>
            </nav>

            {/* Header Artikel */}
            <header className="mb-8">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <Link
                  href={kategoriHref}
                  prefetch={false}
                  className="inline-flex items-center rounded-full bg-sky-50 border border-sky-200 px-3 py-1 text-xs font-semibold text-[#0e7490] hover:bg-sky-100 transition-colors"
                >
                  {artikel.kategori}
                </Link>
                <time itemProp="dateModified" dateTime={artikel.diperbarui || artikel.tanggal} className="px-3 py-1 bg-slate-50 text-slate-700 font-medium rounded-full text-xs flex items-center gap-1 border border-slate-200">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                  Data diperbarui: {formatTanggal(artikel.diperbarui || artikel.tanggal)}
                </time>
                <span className="text-gray-300 ml-1">·</span>
                <span className="text-sm text-gray-500">{(artikel.waktuBaca ?? 0) > 0 ? artikel.waktuBaca : 1} menit baca</span>
              </div>

              <h1 className="text-3xl md:text-4xl font-bold text-[#0a1628] leading-tight mb-4">
                {artikel.judul}
              </h1>

              <p className="text-lg text-gray-600 leading-relaxed mb-5">
                {artikel.ringkasan}
              </p>

              {/* Meta Info & Tautan Penulis */}
              <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500 pb-5 border-b border-border">
                <Link
                  href={`/penulis/${penulisProfile.slug}`}
                  prefetch={false}
                  className="flex items-center gap-2 group"
                >
                  <div className="w-8 h-8 bg-sky-100 rounded-full flex items-center justify-center text-[#0e7490] font-bold text-sm">
                    {penulisProfile.nama.charAt(0)}
                  </div>
                  <span className="font-medium text-gray-800 group-hover:text-accent group-hover:underline">
                    {penulisProfile.nama}
                  </span>
                </Link>
                <span>·</span>
                <time dateTime={artikel.tanggal}>
                  {formatTanggal(artikel.tanggal)}
                </time>
              </div>
            </header>

            {/* Gambar Utama */}
            <ArticleImageWithFallback
              src={artikel.gambar}
              alt={artikel.judul}
              judul={artikel.judul}
              kategori={artikel.kategori}
              variant="detail"
              priority
            />

            {/* Konten Artikel -- pre-rendered HTML dari D1 database */}
            <article
              className="prose max-w-none"
              dangerouslySetInnerHTML={{ __html: renderedHtml }}
            />

            {/* Tags — badge non-link agar tidak menghasilkan broken link /tag/* 404 */}
            {artikel.tags.length > 0 && (
              <div className="mt-8 pt-6 border-t border-gray-200">
                <span className="text-sm font-medium text-gray-600 mr-3">Topik Terkait:</span>
                <div className="inline-flex flex-wrap gap-2">
                  {artikel.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-sm bg-gray-100 text-gray-700 px-3 py-1 rounded-full"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* FAQ Section — hanya dirender bila konten HTML belum memuat bagian FAQ (anti duplikasi) */}
            {faqItems.length > 0 && !htmlSudahMemuatFaq && (
              <section className="mt-10" aria-label="Pertanyaan yang Sering Diajukan">
                <h2 className="text-xl font-bold text-gray-900 mb-5">
                  Pertanyaan yang Sering Diajukan
                </h2>
                <div className="space-y-4">
                  {faqItems.map((faq, i) => (
                    <details key={i} className="group border border-gray-200 rounded-xl overflow-hidden">
                      <summary className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-gray-50 font-medium text-gray-800">
                        {faq.pertanyaan}
                        <span className="text-gray-400 group-open:rotate-180 transition-transform">▼</span>
                      </summary>
                      <div className="px-5 pb-4 text-gray-600 text-sm leading-relaxed border-t border-gray-100">
                        {faq.jawaban}
                      </div>
                    </details>
                  ))}
                </div>
              </section>
            )}

            {/* Profil Penulis & Peninjau Teknis (E-E-A-T) */}
            <section
              aria-label="Profil Penulis dan Peninjau Teknis"
              className="mt-10 rounded-xl border border-gray-200 bg-gray-50 p-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                <div className="w-12 h-12 shrink-0 rounded-full bg-sky-100 text-[#0e7490] font-black text-lg flex items-center justify-center">
                  {penulisProfile.nama.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold uppercase tracking-wider text-accent mb-0.5">
                    Profil Penulis &amp; Peninjau Teknis
                  </div>
                  <h2 className="text-base font-bold text-[#0a1628]">
                    <Link href={`/penulis/${penulisProfile.slug}`} prefetch={false} className="hover:text-accent hover:underline">
                      {penulisProfile.nama}
                    </Link>
                  </h2>
                  <p className="text-xs text-gray-500 mb-2">{penulisProfile.peran}</p>
                  <p className="text-sm text-gray-600 leading-relaxed">{penulisProfile.bio}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                    <Link
                      href={`/penulis/${penulisProfile.slug}`}
                      prefetch={false}
                      className="font-semibold text-accent hover:underline"
                    >
                      Lihat semua panduan {penulisProfile.nama} →
                    </Link>
                    <Link
                      href="/tentang-kami"
                      className="text-gray-500 hover:text-gray-700 hover:underline"
                    >
                      Pedoman Editorial APLESI
                    </Link>
                  </div>
                </div>
              </div>
            </section>

            {/* Share */}
            <div className="mt-8 p-5 bg-secondary/60 rounded-xl border border-border">
              <p className="text-sm font-medium text-gray-700 mb-3">
                Bagikan panduan ini:
              </p>
              <div className="flex gap-2 flex-wrap">
                {[
                  { label: 'WhatsApp', url: `https://wa.me/?text=${encodeURIComponent(artikel.judul + ' - https://aplesi.my.id/artikel/' + artikel.slug)}`, warna: 'bg-green-500 hover:bg-green-600' },
                  { label: 'Facebook', url: `https://facebook.com/sharer/sharer.php?u=https://aplesi.my.id/artikel/${artikel.slug}`, warna: 'bg-blue-600 hover:bg-blue-700' },
                  { label: 'Twitter/X', url: `https://twitter.com/intent/tweet?text=${encodeURIComponent(artikel.judul)}&url=https://aplesi.my.id/artikel/${artikel.slug}`, warna: 'bg-gray-800 hover:bg-gray-900' },
                ].map((s) => (
                  <a key={s.label} href={s.url} target="_blank" rel="noopener noreferrer"
                    className={`text-sm text-white px-4 py-2 rounded-lg font-medium transition-colors ${s.warna}`}>
                    {s.label}
                  </a>
                ))}
              </div>
            </div>
          </main>

          {/* === SIDEBAR === */}
          <aside className="hidden lg:block w-72 flex-shrink-0">
            <div className="sticky top-24 space-y-6">

              {/* Artikel Terkait */}
              {artikelTerkait.length > 0 && (
                <div className="bg-white border border-gray-200 rounded-xl p-5">
                  <h3 className="font-bold text-gray-900 mb-4 text-sm uppercase tracking-wider">Artikel Terkait</h3>
                  <div className="space-y-4">
                    {artikelTerkait.map((a) => (
                      <Link key={a.slug} href={`/artikel/${a.slug}`} prefetch={false}
                        className="flex gap-3 group items-center">
                        <ArticleImageWithFallback
                          src={a.gambar}
                          alt={a.judul}
                          judul={a.judul}
                          kategori={a.kategori}
                          variant="sidebar"
                        />
                        <div>
                          <p className="text-sm text-gray-800 group-hover:text-accent transition-colors line-clamp-2 font-medium leading-tight">
                            {a.judul}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Ringkasan Redaksi */}
              <div className="bg-white border border-gray-200 rounded-xl p-5 text-xs text-gray-600 space-y-2">
                <h3 className="font-bold text-gray-900 text-xs uppercase tracking-wider">Standar Editorial</h3>
                <p className="leading-relaxed">
                  Disusun dan ditinjau oleh tim editor <strong>Asosiasi Pembudidaya Ikan Seluruh Indonesia (APLESI)</strong> mengacu pada prinsip CBIB.
                </p>
                <Link href="/kontak" prefetch={false} className="inline-block font-semibold text-accent hover:underline">
                  Ajukan koreksi teknis →
                </Link>
              </div>
            </div>
          </aside>
        </div>

        {/* Artikel Terkait (mobile) */}
        {artikelTerkait.length > 0 && (
          <section className="mt-12 pt-8 border-t border-gray-200 lg:hidden">
            <h2 className="text-xl font-bold text-gray-900 mb-5">Artikel Terkait</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {artikelTerkait.map((a) => (
                <article
                  key={a.slug}
                  className="group overflow-hidden rounded-2xl border border-border bg-card transition-all duration-200 hover:border-[#0e7490]/40 hover:shadow-md"
                >
                  <Link href={`/artikel/${a.slug}`} prefetch={false} className="block">
                    <ArticleImageWithFallback
                      src={a.gambar}
                      alt={a.judul}
                      judul={a.judul}
                      kategori={a.kategori}
                      variant="card"
                    />
                    <div className="p-3.5">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-accent mb-1">
                        {a.kategori}
                      </span>
                      <p className="text-sm font-semibold text-[#0a1628] group-hover:text-accent transition-colors line-clamp-2">
                        {a.judul}
                      </p>
                    </div>
                  </Link>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  )
}
