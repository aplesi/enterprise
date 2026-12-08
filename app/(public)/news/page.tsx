// app/(public)/news/page.tsx
// Halaman agregator berita dikarantina permanen ke /artikel agar situs fokus
// pada panduan edukasi akuakultur orisinal selama dan pasca review AdSense.

import type { Metadata } from 'next'
import { permanentRedirect } from 'next/navigation'

export const metadata: Metadata = {
  title: 'Berita Perikanan Terkini',
  alternates: { canonical: 'https://aplesi.my.id/artikel' },
  robots: {
    index: false,
    follow: true,
    googleBot: {
      index: false,
      follow: true,
    },
  },
}

export default function NewsPage(): never {
  permanentRedirect('/artikel')
}
