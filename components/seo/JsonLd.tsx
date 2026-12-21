// components/seo/JsonLd.tsx
// Komponen Schema Markup untuk SEO & AI Recommendation

import { safeJsonLdStringify } from '@/lib/utils'

interface BreadcrumbItem {
  name: string
  url: string
}

interface FaqItem {
  pertanyaan: string
  jawaban: string
}

interface HowToStepItem {
  nama: string
  teks: string
}

// BreadcrumbList Schema — bantu AI & Google pahami struktur halaman
export function BreadcrumbJsonLd({ items }: { items: BreadcrumbItem[] }) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(schema) }}
    />
  )
}

// FAQPage Schema — SANGAT penting untuk Google AI Overview & Perplexity
export function FaqJsonLd({ items }: { items: FaqItem[] }) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((faq) => ({
      '@type': 'Question',
      name: faq.pertanyaan,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.jawaban,
      },
    })),
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(schema) }}
    />
  )
}

// HowTo Schema — penting untuk artikel panduan langkah-demi-langkah,
// membantu Google & AI menampilkan step-by-step langsung di hasil pencarian
export function HowToJsonLd({
  nama,
  deskripsi,
  steps,
  gambar,
}: {
  nama: string
  deskripsi: string
  steps: HowToStepItem[]
  gambar?: string
}) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: nama,
    description: deskripsi,
    ...(gambar ? { image: gambar } : {}),
    step: steps.map((s) => ({
      '@type': 'HowToStep',
      name: s.nama,
      text: s.teks,
    })),
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(schema) }}
    />
  )
}

// Organization Schema — taruh di layout root untuk brand authority
export function OrganizationJsonLd() {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Aplesi',
    url: 'https://aplesi.my.id',
    logo: 'https://aplesi.my.id/images/logo.png',
    description: 'Portal budidaya ikan terlengkap di Indonesia',
    sameAs: [
      'https://www.facebook.com/aplesi',
      'https://www.instagram.com/aplesi',
      'https://www.youtube.com/@aplesi',
    ],
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      availableLanguage: 'Indonesian',
    },
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(schema) }}
    />
  )
}

// WebSite Schema dengan SearchAction — agar Google tampilkan sitelinks searchbox
export function WebsiteJsonLd() {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Aplesi',
    url: 'https://aplesi.my.id',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: 'https://aplesi.my.id/cari?q={search_term_string}',
      },
      'query-input': 'required name=search_term_string',
    },
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(schema) }}
    />
  )
}

// CollectionPage + ItemList Schema — untuk halaman index/agregator (mis. /news)
// yang me-link ke sumber EKSTERNAL. Sengaja TIDAK ditandai sebagai NewsArticle/
// Article milik Aplesi -- item-itemnya jujur ditandai sebagai link keluar ke
// url aslinya masing-masing, supaya schema-nya akurat dan tidak menyesatkan
// Google/AI soal siapa penulis asli kontennya.
interface ItemListEntry {
  nama: string
  url: string
}

export function ItemListJsonLd({
  namaHalaman,
  deskripsi,
  urlHalaman,
  items,
}: {
  namaHalaman: string
  deskripsi: string
  urlHalaman: string
  items: ItemListEntry[]
}) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: namaHalaman,
    description: deskripsi,
    url: urlHalaman,
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: items.map((item, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: item.nama,
        url: item.url,
      })),
    },
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(schema) }}
    />
  )
}
