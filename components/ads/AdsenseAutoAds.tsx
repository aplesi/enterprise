'use client'

// components/ads/AdsenseAutoAds.tsx
//
// Satu-satunya conditional loader script Google AdSense (`adsbygoogle.js`).
// Hanya menyuntikkan script pada halaman konten publik valid (whitelist)
// dan memblokir pemuatan pada halaman 404, Soft-404, noindex, admin,
// OAuth callback, pencarian, berita scrape, produk kosong, atau kategori kosong.

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

const SCRIPT_ID = 'aplesi-adsense-autoads'
const DEFAULT_PUBLISHER_ID =
  process.env.NEXT_PUBLIC_ADSENSE_ID || 'ca-pub-6392184859535334'

const EXACT_ALLOWED_ROUTES = new Set([
  '/',
  '/artikel',
  '/tentang-kami',
  '/kontak',
  '/privacy-policy',
  '/disclaimer',
])

const PREFIX_ALLOWED_ROUTES = ['/artikel/', '/kategori/', '/penulis/']

function isAllowedAdsensePath(pathname: string): boolean {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  if (EXACT_ALLOWED_ROUTES.has(normalized)) return true
  return PREFIX_ALLOWED_ROUTES.some(
    (prefix) => normalized.startsWith(prefix) && normalized.length > prefix.length
  )
}

function isNonContentOrNoindexPage(pathname: string): boolean {
  const robotsMeta =
    document.querySelector('meta[name="robots"]')?.getAttribute('content') || ''
  if (/noindex/i.test(robotsMeta)) return true

  const googlebotMeta =
    document.querySelector('meta[name="googlebot"]')?.getAttribute('content') || ''
  if (/noindex/i.test(googlebotMeta)) return true

  if (/404|tidak ditemukan/i.test(document.title || '')) return true

  if (
    pathname.startsWith('/kategori/') &&
    document.body?.textContent?.includes('Belum ada artikel di kategori')
  ) {
    return true
  }

  return false
}

export function AdsenseAutoAds({
  publisherId = DEFAULT_PUBLISHER_ID,
}: {
  publisherId?: string
}) {
  const pathname = usePathname()

  useEffect(() => {
    if (!pathname || !isAllowedAdsensePath(pathname)) return
    if (!/^ca-pub-\d{10,}$/.test(publisherId)) return
    if (isNonContentOrNoindexPage(pathname)) return

    if (
      document.getElementById(SCRIPT_ID) ||
      document.querySelector('script[src*="pagead2.googlesyndication.com"]')
    ) {
      return
    }

    const script = document.createElement('script')
    script.id = SCRIPT_ID
    script.async = true
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${publisherId}`
    script.crossOrigin = 'anonymous'
    document.head.appendChild(script)
  }, [pathname, publisherId])

  return null
}
