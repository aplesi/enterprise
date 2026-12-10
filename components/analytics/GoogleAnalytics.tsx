'use client'

// components/analytics/GoogleAnalytics.tsx
// Loader Google Analytics 4 (gtag.js) khusus halaman publik (mengecualikan /admin dan /api).

import Script from 'next/script'
import { usePathname } from 'next/navigation'

export function GoogleAnalytics({ measurementId }: { measurementId: string }) {
  const pathname = usePathname()

  if (!measurementId || pathname.startsWith('/admin') || pathname.startsWith('/api')) {
    return null
  }

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`}
        strategy="afterInteractive"
      />
      <Script id="aplesi-ga4-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${measurementId.replace(/[^A-Za-z0-9_-]/g, '')}');
        `}
      </Script>
    </>
  )
}
