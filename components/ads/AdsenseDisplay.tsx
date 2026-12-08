'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'

interface WindowWithAdsense extends Window {
  adsbygoogle?: Array<Record<string, unknown>>
}

function isContainerVisible(el: HTMLElement | null): boolean {
  if (!el) return false
  if (el.offsetWidth <= 0 || el.offsetParent === null) return false
  const style = window.getComputedStyle(el)
  return style.display !== 'none' && style.visibility !== 'hidden'
}

export function AdsenseDisplay({
  client = 'ca-pub-6392184859535334',
  slot = '4847648907',
}: {
  client?: string
  slot?: string
}) {
  const pathname = usePathname()
  const insRef = useRef<HTMLModElement>(null)
  const pushedRef = useRef(false)

  useEffect(() => {
    const el = insRef.current
    if (!el || pushedRef.current) return

    // Jangan pernah memanggil adsbygoogle.push({}) pada container tersembunyi (display: none / availableWidth=0)
    if (!isContainerVisible(el)) return

    const pushAd = () => {
      if (pushedRef.current || !isContainerVisible(insRef.current)) return
      try {
        const win = window as WindowWithAdsense
        ;(win.adsbygoogle = win.adsbygoogle || []).push({})
        pushedRef.current = true
      } catch (err: unknown) {
        console.error('AdSense display error:', err)
      }
    }

    const win = window as WindowWithAdsense
    if (win.adsbygoogle && Array.isArray(win.adsbygoogle)) {
      pushAd()
      return
    }

    // Tunggu script adsbygoogle.js siap (maksimal 5 detik)
    const interval = setInterval(() => {
      const currentWin = window as WindowWithAdsense
      if (currentWin.adsbygoogle) {
        clearInterval(interval)
        pushAd()
      }
    }, 200)

    const timeout = setTimeout(() => clearInterval(interval), 5000)

    return () => {
      clearInterval(interval)
      clearTimeout(timeout)
    }
  }, [pathname])

  return (
    <ins
      ref={insRef}
      className="adsbygoogle"
      style={{ display: 'block' }}
      data-ad-client={client}
      data-ad-slot={slot}
      data-ad-format="auto"
      data-full-width-responsive="true"
    />
  )
}
