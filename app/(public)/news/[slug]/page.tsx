// app/(public)/news/[slug]/page.tsx
// Seluruh halaman detail berita scrape dikarantina permanen ke /artikel
// (tanpa slot AdSense) untuk kepatuhan kebijakan konten orisinal Google AdSense.

import type { Metadata } from 'next'
import { permanentRedirect } from 'next/navigation'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  await params
  permanentRedirect('/artikel')
}

export default function NewsDetailPage(): never {
  permanentRedirect('/artikel')
}
