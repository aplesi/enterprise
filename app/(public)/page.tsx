import Link from 'next/link'
import Image from 'next/image'
import {
  ArrowRight,
  Calendar,
  Clock,
  Sparkles,
  GraduationCap,
  Sprout,
  ShoppingBag,
  ShieldCheck,
  BookOpen,
  Fish,
} from 'lucide-react'
import { getArtikelTerbaru } from '@/lib/db/artikel'
import { formatTanggal } from '@/lib/utils'
import { ArticleSearch } from '@/components/blog/ArticleSearch'
import { cariKategoriByNama, KATEGORI_LIST } from '@/config/kategori'
import type { Artikel } from '@/types'

export const revalidate = 300 // cache 5 menit


function Hero() {
  return (
    <section className="relative flex items-center justify-center overflow-hidden gradient-hero py-16 sm:py-20 lg:py-24">
      <div className="pointer-events-none absolute -top-40 -left-40 h-[24rem] w-[24rem] rounded-full bg-accent/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-[24rem] w-[24rem] rounded-full bg-aqua-glow/15 blur-3xl" />

      <div className="relative mx-auto flex w-full max-w-4xl flex-col items-center px-4 text-center sm:px-6 lg:px-8">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full glass-dark px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-aqua-glow">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Portal Edukasi Budidaya Ikan
        </div>
        <h1 className="text-4xl font-black leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
          Cari Apa Saja Tentang{' '}
          <span className="text-gradient-aqua">Budidaya Ikan</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">
          Panduan teknis, riset kolam, dan praktik terbaik budidaya ikan air tawar — semua dalam satu pencarian.
        </p>

        <div className="mt-8 flex w-full justify-center">
          <ArticleSearch />
        </div>

        {/* Highlights */}
        <div className="mt-10 grid grid-cols-3 gap-6 sm:gap-10">
          {[
            { icon: BookOpen, num: '100+', label: 'Panduan Teknis' },
            { icon: ShieldCheck, num: 'CBIB', label: 'Standar Budidaya' },
            { icon: Sprout, num: 'Gratis', label: 'Akses Edukasi' },
          ].map((stat) => (
            <div key={stat.label} className="flex flex-col items-center gap-1">
              <div className="mb-1 grid h-10 w-10 place-items-center rounded-xl border border-white/15 bg-white/10">
                <stat.icon className="h-5 w-5 text-aqua-glow" aria-hidden="true" />
              </div>
              <div className="text-xl font-black text-white sm:text-2xl">{stat.num}</div>
              <div className="text-xs text-white/70">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function ArticlesSection({ articles }: { articles: Artikel[] }) {
  return (
    <section className="relative py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-accent">Artikel</div>
            <h2 className="text-3xl font-black tracking-tight text-[#0a1628] sm:text-4xl">Kabar &amp; Panduan Budidaya</h2>
          </div>
          <Link
            href="/artikel"
            prefetch={false}
            className="group inline-flex items-center gap-1 text-sm font-semibold text-accent transition-colors hover:text-[#0a1628]"
          >
            Lihat Semua <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </Link>
        </div>

        {/* Navigasi Hub Kategori (Crawlable Internal Links) */}
        <ul className="mt-7 flex flex-wrap gap-2">
          {KATEGORI_LIST.map((kat) => (
            <li key={kat.slug}>
              <Link
                href={`/kategori/${kat.slug}`}
                prefetch={false}
                className="inline-flex items-center rounded-full border border-border bg-white px-4 py-1.5 text-xs font-semibold text-[#1a2f4d] transition-colors hover:border-[#0e7490] hover:text-[#0e7490]"
              >
                {kat.nama}
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {articles.slice(0, 9).map((artikel) => {
            const katInfo = cariKategoriByNama(artikel.kategori)
            const kategoriSlug = katInfo?.slug
            const kategoriHref = kategoriSlug ? `/kategori/${kategoriSlug}` : '/artikel'

            return (
              <article
                key={artikel.slug}
                className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0e7490]/40 hover:shadow-md"
              >
                <Link
                  href={`/artikel/${artikel.slug}`}
                  prefetch={false}
                  aria-label={artikel.judul}
                  className="relative block aspect-[16/10] overflow-hidden bg-secondary"
                >
                  {artikel.gambar ? (
                    <Image
                      src={artikel.gambar}
                      alt={artikel.judul}
                      fill
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <Fish className="h-10 w-10 text-muted-foreground/40" aria-hidden="true" />
                    </div>
                  )}
                </Link>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <Link
                      href={kategoriHref}
                      prefetch={false}
                      className="text-[11px] font-bold uppercase tracking-wider text-accent hover:underline"
                    >
                      {artikel.kategori}
                    </Link>
                    <span className="flex shrink-0 items-center gap-1 text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {artikel.waktuBaca && artikel.waktuBaca > 0 ? artikel.waktuBaca : 5} mnt
                    </span>
                  </div>
                  <h3 className="mt-2 line-clamp-2 text-[17px] font-bold leading-snug text-[#0a1628] transition-colors group-hover:text-accent">
                    <Link href={`/artikel/${artikel.slug}`} prefetch={false} className="hover:underline">
                      {artikel.judul}
                    </Link>
                  </h3>
                  {artikel.ringkasan && (
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                      {artikel.ringkasan}
                    </p>
                  )}
                  <div className="mt-auto pt-4 flex items-center justify-between border-t border-border/60 text-xs">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatTanggal(artikel.tanggal)}
                    </span>
                    <Link
                      href={`/artikel/${artikel.slug}`}
                      prefetch={false}
                      className="font-semibold text-accent hover:underline"
                    >
                      Baca<span className="sr-only"> {artikel.judul}</span> →
                    </Link>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function Programs() {
  const items = [
    {
      icon: GraduationCap,
      title: 'Pemula hingga Pro',
      desc: 'Materi budidaya modern yang terstruktur dari persiapan kolam hingga panen.',
    },
    {
      icon: Sprout,
      title: 'Manajemen Kualitas Air',
      desc: 'Teknik sistem bioflok, pengendalian pH, amonia, dan pencegahan penyakit ikan.',
    },
    {
      icon: ShoppingBag,
      title: 'Efisiensi Pakan & FCR',
      desc: 'Strategi pemberian pakan terukur dan formulasi pakan alternatif untuk menekan biaya.',
    },
    {
      icon: ShieldCheck,
      title: 'Standar Mutu CBIB',
      desc: 'Rujukan praktik Cara Budidaya Ikan yang Baik untuk hasil panen sehat dan berkualitas.',
    },
  ]

  return (
    <section id="program" className="relative bg-secondary/50 py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-accent">Fokus Edukasi</div>
          <h2 className="text-3xl font-black tracking-tight text-[#0a1628] sm:text-4xl">
            Materi Lengkap untuk Pembudidaya
          </h2>
          <p className="mt-3 text-muted-foreground">
            Empat pilar edukasi APLESI yang membantu pembudidaya ikan air tawar dari hulu ke hilir.
          </p>
        </div>
        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => (
            <div
              key={item.title}
              className="group rounded-2xl border border-border bg-card p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0e7490]/40 hover:shadow-md"
            >
              <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-[#0e7490] transition-colors group-hover:bg-[#155e75]">
                <item.icon className="h-5 w-5 text-white" aria-hidden="true" />
              </div>
              <h3 className="text-base font-bold text-[#0a1628]">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function CtaBand() {
  return (
    <section className="py-12 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-border bg-secondary/70 px-6 py-10 sm:px-10 sm:py-12 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <h2 className="text-2xl font-black tracking-tight text-[#0a1628] sm:text-3xl">
              Jelajahi Panduan Budidaya Lengkap
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Akses ratusan artikel teknis mulai dari persiapan kolam, manajemen pakan, sistem bioflok, hingga penanganan penyakit ikan.
            </p>
          </div>
          <Link
            href="/artikel"
            prefetch={false}
            className="shrink-0 inline-flex items-center gap-2 rounded-full bg-[#0a1628] px-7 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1a2f4d]"
          >
            Semua Panduan <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  )
}

export default async function HomePage() {
  const artikelTerbaru = await getArtikelTerbaru(9)

  return (
    <div className="bg-background">
      <Hero />
      <ArticlesSection articles={artikelTerbaru} />
      <Programs />
      <CtaBand />
    </div>
  )
}
