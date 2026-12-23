// lib/utils.ts

import { clsx, type ClassValue } from 'clsx'

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs)
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .trim()
}

export function formatTanggal(date: string, locale = 'id-ID'): string {
  if (!date || typeof date !== 'string') return ''
  const parsed = new Date(date)
  if (Number.isNaN(parsed.getTime())) return ''
  return parsed.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

export function waktuRelatif(date: string): string {
  const detik = Math.floor((Date.now() - new Date(date).getTime()) / 1000)
  if (detik < 60) return 'baru saja'
  const menit = Math.floor(detik / 60)
  if (menit < 60) return `${menit} menit lalu`
  const jam = Math.floor(menit / 60)
  if (jam < 24) return `${jam} jam lalu`
  const hari = Math.floor(jam / 24)
  if (hari < 7) return `${hari} hari lalu`
  return formatTanggal(date)
}

export function formatHarga(angka: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(angka)
}

export function estimasiWacaBaca(konten: string): number {
  const kataPerMenit = 200
  const jumlahKata = konten.split(/\s+/).length
  return Math.ceil(jumlahKata / kataPerMenit)
}

export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  return text.slice(0, maxLength).trim() + '...'
}

export function bersihkanRingkasan(ringkasan: string, sumber?: string): string {
  if (!ringkasan) return ''
  let teks = ringkasan.trim()
  if (sumber) {
    const escaped = sumber.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    teks = teks.replace(new RegExp(`\\s*[-–—|•]?\\s*${escaped}\\s*(\\.*)?$`, 'i'), '')
  }
  teks = teks
    .replace(/\s*[-–—|•]?\s*[A-Za-z0-9-]+\.(com|co\.id|id|org|net|gov|go\.id|info|biz|tv|me|xyz)(\s*\.{1,3})?$/i, '')
    .replace(/\s*[-–—|•]\s*[^-–—|•]+(\.{1,3})?$/, '')
    .trim()
  return teks
}

export function generateFrontmatter(data: Record<string, unknown>): string {
  const lines = ['---']
  for (const [key, value] of Object.entries(data)) {
    if (Array.isArray(value)) {
      lines.push(`${key}:`)
      value.forEach((v) => lines.push(`  - ${v}`))
    } else if (value !== undefined && value !== null) {
      lines.push(`${key}: "${String(value).replace(/"/g, '\\"')}"`)
    }
  }
  lines.push('---')
  return lines.join('\n')
}

/**
 * Menghapus duplikasi <h1> dari body HTML artikel (karena template detail artikel
 * sudah merender <h1>{artikel.judul}</h1> di <header>).
 * - Jika elemen pertama body adalah <h1>, tag tersebut dihapus agar judul tidak tampil ganda.
 * - Jika ada <h1> lain di tengah konten, diturunkan menjadi <h2> demi hierarki heading yang valid.
 */
export function stripBodyH1(html: string): string {
  if (!html) return ''
  let cleaned = html.replace(/^\s*<h1\b[^>]*>[\s\S]*?<\/h1>\s*/i, '')
  cleaned = cleaned
    .replace(/<h1(\b[^>]*)>/gi, '<h2$1>')
    .replace(/<\/h1>/gi, '</h2>')
  return cleaned
}

/**
 * Menjalankan task async dengan batas konkurensi maksimal (default 5)
 * agar tidak menabrak batas 6 koneksi keluar simultan Cloudflare Workers.
 */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return []
  const limit = Math.max(1, Math.min(Math.floor(concurrency), items.length))
  const results = new Array<R>(items.length)
  let nextIndex = 0

  async function runWorker(): Promise<void> {
    while (nextIndex < items.length) {
      const current = nextIndex
      nextIndex += 1
      results[current] = await worker(items[current], current)
    }
  }

  await Promise.all(Array.from({ length: limit }, () => runWorker()))
  return results
}

/**
 * Versi Promise.allSettled dengan batas konkurensi maksimal (default 5).
 */
export async function mapSettledWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<PromiseSettledResult<R>[]> {
  return mapWithConcurrency(items, concurrency, async (item, index) => {
    try {
      const value = await worker(item, index)
      return { status: 'fulfilled' as const, value }
    } catch (reason: unknown) {
      return { status: 'rejected' as const, reason }
    }
  })
}

/**
 * Memotong teks secara deterministik pada batas kata terdekat tanpa memotong kata di tengah,
 * sekaligus membersihkan tanda baca menggantung seperti `,`, `:`, `-`, `;` di akhir potongan.
 */
export function truncateAtWordBoundary(text: string, maxLength: number): string {
  const normalized = (text || '').replace(/\s+/g, ' ').trim()
  if (!normalized || maxLength <= 0) return ''
  if (normalized.length <= maxLength) return normalized

  const window = normalized.slice(0, maxLength + 1)
  const lastSpace = window.lastIndexOf(' ')
  const sliced = lastSpace > 0 ? window.slice(0, lastSpace) : normalized.slice(0, maxLength)

  return sliced.replace(/[\s,:;\-–—]+$/, '').trim()
}

/**
 * Membersihkan sintaks LaTeX mentah (\text, \frac, \times, \[, \], $$)
 * menjadi teks biasa yang rapi dan mudah dibaca di Markdown/HTML.
 */
export function sanitizeLatexMath(content: string): string {
  if (!content) return ''
  let s = content

  s = s.replace(/_\{([^}]+)\}/g, '_$1')
  while (/\\+text\{/i.test(s)) {
    s = s.replace(/\\+text\{([^{}]+)\}/g, '$1')
  }
  while (/\\+frac\{/i.test(s)) {
    s = s.replace(/\\+frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1 ÷ $2)')
  }
  s = s.replace(/\\+times/g, '×')
  s = s.replace(/\\+cdot/g, '·')
  s = s.replace(/\\+approx/g, '≈')

  s = s.replace(/\\+\[\s*/g, '')
  s = s.replace(/\s*\\+\]/g, '')
  s = s.replace(/\\+\(\s*/g, '')
  s = s.replace(/\s*\\+\)/g, '')
  s = s.replace(/\$\$\s*/g, '')

  s = s.replace(/\$?CaCO[_3]+\$?|\$CaCO3\$/gi, 'CaCO3')
  s = s.replace(/\$?NH[_3]+\$?|\$NH3\$/gi, 'NH3')
  s = s.replace(/\$?NO[_2]+\$?|\$NO2\$/gi, 'NO2')
  s = s.replace(/\$?H[_2]+S\$?|\$H2S\$/gi, 'H2S')
  s = s.replace(/\$?O[_2]+\$?|\$O2\$/gi, 'O2')
  s = s.replace(/\$?CO[_2]+\$?|\$CO2\$/gi, 'CO2')
  s = s.replace(/\$([^$\n]+)\$/g, '$1')
  s = s.replace(/\b(2023|2024|2025)\b/g, '2026')

  return s
}

/**
 * Menormalkan URL gambar agar tidak pernah menghasilkan double-prefix
 * seperti `https://aplesi.my.id/https://res.cloudinary.com/...` atau `/https:/...`.
 */
export function sanitizeImageUrl(
  rawUrl: string | undefined | null,
  siteUrl = 'https://aplesi.my.id',
  fallbackPath = '/images/og-default.png'
): string {
  const base = siteUrl.replace(/\/+$/, '')
  const fallback = fallbackPath.startsWith('http')
    ? fallbackPath
    : `${base}${fallbackPath.startsWith('/') ? '' : '/'}${fallbackPath}`

  if (!rawUrl || typeof rawUrl !== 'string') return fallback
  let cleaned = rawUrl.trim()
  if (!cleaned) return fallback

  // Hapus prefix domain situs yang menempel di depan URL absolut http(s)
  const doublePrefixMatch = cleaned.match(/^(?:https?:\/\/[^/]+)?\/+(https?:\/\/.+)$/i)
  if (doublePrefixMatch) {
    cleaned = doublePrefixMatch[1]
  } else {
    const collapsedSlashMatch = cleaned.match(/^(?:https?:\/\/[^/]+)?\/+(https?):\/([^/].+)$/i)
    if (collapsedSlashMatch) {
      cleaned = `${collapsedSlashMatch[1]}://${collapsedSlashMatch[2]}`
    }
  }

  if (/^https?:\/\//i.test(cleaned)) return cleaned
  return `${base}${cleaned.startsWith('/') ? '' : '/'}${cleaned}`
}

/**
 * Serialisasi JSON-LD yang aman untuk disisipkan di dalam `<script type="application/ld+json">`
 * (meng-escape karakter `<` menjadi `\u003c` agar tidak memutus tag script atau salah diparse crawler).
 */
export function safeJsonLdStringify(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}
