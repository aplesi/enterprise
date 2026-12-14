'use client'

import React, { useState, useEffect } from 'react'
import { getFallbackVisual } from '@/lib/image/fallback-visual'

interface ArticleImageWithFallbackProps {
  src?: string | null
  alt: string
  judul: string
  kategori?: string
  variant?: 'card' | 'detail' | 'sidebar' | 'thumbnail'
  className?: string
  priority?: boolean
}

function normalizeImageUrl(url?: string | null): string | null {
  if (!url) return null
  const trimmed = url.trim()
  if (!trimmed) return null
  return trimmed
}

function buildCloudinaryResponsiveAttrs(
  url: string | null,
  variant: 'card' | 'detail' | 'sidebar' | 'thumbnail'
): { srcSet?: string; sizes?: string } {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) {
    return {}
  }

  const marker = '/image/upload/'
  const idx = url.indexOf(marker)
  if (idx === -1) return {}

  const prefix = url.slice(0, idx + marker.length)
  const afterMarker = url.slice(idx + marker.length)
  const segments = afterMarker.split('/')
  const firstSegment = segments[0] || ''
  const hasTransform =
    firstSegment.includes('f_auto') ||
    firstSegment.includes('q_auto') ||
    /(^|,)w_\d+/.test(firstSegment)
  const restPath = hasTransform ? segments.slice(1).join('/') : afterMarker

  if (!restPath) return {}

  if (variant === 'sidebar' || variant === 'thumbnail') {
    return {
      srcSet: `${prefix}f_auto,q_auto,w_160,c_limit/${restPath} 160w, ${prefix}f_auto,q_auto,w_320,c_limit/${restPath} 320w`,
      sizes: '64px',
    }
  }

  const srcSet = [480, 800, 1200]
    .map((w) => `${prefix}f_auto,q_auto,w_${w},c_limit/${restPath} ${w}w`)
    .join(', ')

  const sizes =
    variant === 'detail'
      ? '(max-width: 768px) 100vw, (max-width: 1200px) 75vw, 800px'
      : '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px'

  return { srcSet, sizes }
}

export function ArticleImageWithFallback({
  src,
  alt,
  judul,
  kategori = 'Budidaya',
  variant = 'card',
  className = '',
  priority = false,
}: ArticleImageWithFallbackProps) {
  const [currentSrc, setCurrentSrc] = useState<string | null>(() => normalizeImageUrl(src))
  const [hasError, setHasError] = useState(false)

  useEffect(() => {
    setCurrentSrc(normalizeImageUrl(src))
    setHasError(false)
  }, [src])

  const handleError = () => {
    // Langsung tampilkan fallback visual bersih bila gambar gagal dimuat
    setHasError(true)
  }

  const visual = getFallbackVisual(judul)
  const isImageValid = Boolean(currentSrc && currentSrc.trim() !== '' && !currentSrc.startsWith('fallback:') && !hasError)
  const responsiveAttrs = isImageValid ? buildCloudinaryResponsiveAttrs(currentSrc, variant) : {}

  // 1. DETAIL HERO IMAGE
  if (variant === 'detail') {
    return (
      <div className={`relative w-full h-64 md:h-[420px] rounded-2xl overflow-hidden mb-8 bg-gray-900 border border-border shadow-md ${className}`}>
        {isImageValid ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={currentSrc!}
            srcSet={responsiveAttrs.srcSet}
            sizes={responsiveAttrs.sizes}
            alt={alt}
            className="absolute inset-0 w-full h-full object-cover"
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={priority ? 'high' : 'auto'}
            referrerPolicy="no-referrer"
            onError={handleError}
          />
        ) : (
          <div className={`absolute inset-0 bg-gradient-to-br ${visual.bg} flex flex-col justify-between p-8 md:p-12 relative overflow-hidden`}>
            <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:20px_20px]" />
            <div className="relative z-10 flex items-center justify-between w-full">
              <span className="px-4 py-2 bg-white/95 backdrop-blur-sm text-midnight rounded-full text-xs md:text-sm font-bold shadow-md flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                {kategori}
              </span>
              <span className="text-5xl md:text-6xl drop-shadow">{visual.icon}</span>
            </div>
            <div className="relative z-10">
              <span className="inline-block px-4 py-1.5 bg-black/40 backdrop-blur-sm text-white/95 text-sm md:text-base font-semibold rounded-lg shadow-sm">
                {visual.badge}
              </span>
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          </div>
        )}
      </div>
    )
  }

  // 2. SIDEBAR THUMBNAIL (Small rectangular)
  if (variant === 'sidebar' || variant === 'thumbnail') {
    return (
      <div className={`relative w-16 h-16 flex-shrink-0 bg-secondary rounded-xl overflow-hidden border border-border/50 ${className}`}>
        {isImageValid ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={currentSrc!}
            srcSet={responsiveAttrs.srcSet}
            sizes={responsiveAttrs.sizes}
            alt={alt}
            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            referrerPolicy="no-referrer"
            onError={handleError}
          />
        ) : (
          <div className={`absolute inset-0 bg-gradient-to-br ${visual.bg} flex items-center justify-center p-2 relative overflow-hidden`}>
            <span className="text-2xl drop-shadow">{visual.icon}</span>
          </div>
        )}
      </div>
    )
  }

  // 3. CARD THUMBNAIL (Standard 16:10 aspect ratio)
  return (
    <div className={`relative aspect-[16/10] overflow-hidden bg-secondary ${className}`}>
      {isImageValid ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={currentSrc!}
          srcSet={responsiveAttrs.srcSet}
          sizes={responsiveAttrs.sizes}
          alt={alt}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          referrerPolicy="no-referrer"
          onError={handleError}
        />
      ) : (
        <div className={`absolute inset-0 bg-gradient-to-br ${visual.bg} flex flex-col justify-between p-4 relative overflow-hidden`}>
          <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:12px_12px]" />
          <div className="relative z-10 flex items-center justify-between w-full">
            <span className="text-2xl drop-shadow">{visual.icon}</span>
          </div>
          <div className="relative z-10">
            <span className="inline-block px-2.5 py-1 bg-black/30 backdrop-blur-sm text-white/90 text-xs font-semibold rounded">
              {visual.badge}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
