// app/layout.tsx
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { AdsenseAutoAds } from '@/components/ads/AdsenseAutoAds'
import { GoogleAnalytics } from '@/components/analytics/GoogleAnalytics'

const inter = Inter({ subsets: ['latin'] })

const ADSENSE_PUBLISHER_ID =
  process.env.NEXT_PUBLIC_ADSENSE_ID || 'ca-pub-6392184859535334'
const GA_MEASUREMENT_ID =
  process.env.NEXT_PUBLIC_GA_ID || 'G-3E3QQ9NZER'

export const metadata: Metadata = {
  title: {
    default: 'Aplesi - Portal Budidaya Ikan Terlengkap',
    template: '%s | Aplesi',
  },
  description: 'Portal budidaya ikan terlengkap di Indonesia. Tips, tutorial, dan panduan lengkap untuk peternak ikan pemula hingga profesional.',
  keywords: ['budidaya ikan', 'ternak ikan', 'ikan air tawar', 'ikan konsumsi', 'kolam ikan', 'pakan ikan'],
  metadataBase: new URL('https://aplesi.my.id'),
  alternates: {
    canonical: './',
  },
  openGraph: {
    siteName: 'Aplesi',
    type: 'website',
    locale: 'id_ID',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || process.env.GOOGLE_SITE_VERIFICATION,
    yandex: process.env.YANDEX_VERIFICATION,
    other: {
      ...(process.env.BING_SITE_VERIFICATION ? { 'msvalidate.01': process.env.BING_SITE_VERIFICATION } : {}),
    },
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="id">
      <head>
        <meta name="google-adsense-account" content={ADSENSE_PUBLISHER_ID} />
      </head>
      <body className={inter.className}>
        <GoogleAnalytics measurementId={GA_MEASUREMENT_ID} />
        <AdsenseAutoAds publisherId={ADSENSE_PUBLISHER_ID} />
        {children}
      </body>
    </html>
  )
}
