// lib/storage/cloudinary.ts
// Utilitas upload & verifikasi Cloudinary berbasis pure Fetch API + Web Crypto SHA-1.
// 100% kompatibel dengan Cloudflare Workers & Node.js (0 library tambahan).

import { kvGet } from '@/lib/cloudflare/kv'

const DEFAULT_CLOUDINARY_FOLDER = 'aplesi/artikel'
const REQUEST_TIMEOUT_MS = 30000

export interface CloudinaryConfig {
  cloudName: string
  apiKey: string
  apiSecret: string
  folder: string
}

export interface CloudinaryUploadOptions {
  folder?: string
  publicId?: string
  slug?: string
  mimeType?: string
}

export interface CloudinaryUploadResult {
  url: string
  secureUrl: string
  publicId: string
  width?: number
  height?: number
  format?: string
  bytes?: number
}

export interface CloudinaryTestResult {
  success: boolean
  message: string
  cloudName?: string
}

function sanitizeSegment(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9/_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-/]+|[-/]+$/g, '')
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64')
  }
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...chunk)
  }
  return btoa(binary)
}

function encodeBasicAuth(apiKey: string, apiSecret: string): string {
  const raw = `${apiKey}:${apiSecret}`
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(raw, 'utf8').toString('base64')
  }
  return btoa(raw)
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timeoutId)
  }
}

/**
 * Membaca konfigurasi Cloudinary secara dinamis dari Cloudflare KV
 * dengan fallback ke environment variables.
 */
export async function getCloudinaryConfig(): Promise<CloudinaryConfig> {
  const envCloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim()
  const envApiKey = (process.env.CLOUDINARY_API_KEY || '').trim()
  const envApiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim()
  const envFolder = (process.env.CLOUDINARY_FOLDER || DEFAULT_CLOUDINARY_FOLDER).trim()

  try {
    const [kvCloudName, kvApiKey, kvApiSecret, kvFolder] = await Promise.all([
      kvGet('settings:CLOUDINARY_CLOUD_NAME'),
      kvGet('settings:CLOUDINARY_API_KEY'),
      kvGet('settings:CLOUDINARY_API_SECRET'),
      kvGet('settings:CLOUDINARY_FOLDER'),
    ])

    return {
      cloudName: (kvCloudName || envCloudName).trim(),
      apiKey: (kvApiKey || envApiKey).trim(),
      apiSecret: (kvApiSecret || envApiSecret).trim(),
      folder: (kvFolder || envFolder || DEFAULT_CLOUDINARY_FOLDER).trim(),
    }
  } catch {
    return {
      cloudName: envCloudName,
      apiKey: envApiKey,
      apiSecret: envApiSecret,
      folder: envFolder || DEFAULT_CLOUDINARY_FOLDER,
    }
  }
}

export function isCloudinaryConfigured(config: CloudinaryConfig): boolean {
  return Boolean(config.cloudName && config.apiKey && config.apiSecret)
}

/**
 * Membuat signature SHA-1 resmi Cloudinary untuk signed upload API.
 * Parameter diurutkan alfabetis (kecuali file, cloud_name, resource_type, api_key, signature),
 * digabung `key=value&...` lalu ditambah `apiSecret`, kemudian di-hash SHA-1 hex.
 */
export async function buildCloudinarySignature(
  params: Record<string, string | number | undefined>,
  apiSecret: string
): Promise<string> {
  const excluded = new Set(['file', 'cloud_name', 'resource_type', 'api_key', 'signature'])

  const sortedPairs = Object.entries(params)
    .filter(([key, val]) => !excluded.has(key) && val !== undefined && String(val).trim() !== '')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, val]) => `${key}=${String(val).trim()}`)

  const payload = `${sortedPairs.join('&')}${apiSecret}`
  const encoded = new TextEncoder().encode(payload)
  const hashBuffer = await crypto.subtle.digest('SHA-1', encoded)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
}

export const DEFAULT_CLOUDINARY_MAX_WIDTH = 1200

/**
 * Menyisipkan transformasi `f_auto,q_auto,w_1200,c_limit` setelah `/image/upload/` pada URL Cloudinary
 * agar format (AVIF/WebP), kualitas, dan lebar maksimal (1200px untuk Google Discover + LCP) otomatis dioptimasi CDN.
 */
export function toOptimizedCloudinaryUrl(
  secureUrl: string,
  maxWidth: number = DEFAULT_CLOUDINARY_MAX_WIDTH
): string {
  if (!secureUrl) return ''
  const marker = '/image/upload/'
  const idx = secureUrl.indexOf(marker)
  if (idx === -1) return secureUrl

  const prefix = secureUrl.slice(0, idx + marker.length)
  const afterMarker = secureUrl.slice(idx + marker.length)
  const segments = afterMarker.split('/')
  const firstSegment = segments[0] || ''
  const safeWidth =
    Number.isFinite(maxWidth) && maxWidth > 0 ? Math.round(maxWidth) : DEFAULT_CLOUDINARY_MAX_WIDTH
  const targetTransform = `f_auto,q_auto,w_${safeWidth},c_limit`

  if (
    (firstSegment.includes('f_auto') || firstSegment.includes('q_auto')) &&
    /(^|,)w_\d+/.test(firstSegment)
  ) {
    return secureUrl
  }

  if (firstSegment === 'f_auto,q_auto' || firstSegment === 'q_auto,f_auto') {
    return `${prefix}${targetTransform}/${segments.slice(1).join('/')}`
  }

  return `${prefix}${targetTransform}/${afterMarker}`
}

/**
 * Mengunggah gambar ke Cloudinary via signed Upload API.
 * Mendukung input berupa data URL (`data:image/...;base64,...`), URL remote,
 * maupun binary (`ArrayBuffer` / `Uint8Array` / `Buffer`).
 */
export async function uploadImageToCloudinary(
  input: ArrayBuffer | Uint8Array | string,
  options: CloudinaryUploadOptions = {}
): Promise<CloudinaryUploadResult> {
  const config = await getCloudinaryConfig()
  if (!isCloudinaryConfigured(config)) {
    throw new Error(
      'Kredensial Cloudinary belum lengkap. Silakan isi Cloud Name, API Key, dan API Secret di Pengaturan.'
    )
  }

  let filePayload: string
  if (typeof input === 'string') {
    filePayload = input.trim()
    if (!filePayload) {
      throw new Error('Data gambar yang dikirim tidak boleh kosong.')
    }
  } else {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
    if (bytes.byteLength === 0) {
      throw new Error('File gambar kosong (0 bytes).')
    }
    const mimeType = options.mimeType || 'image/webp'
    filePayload = `data:${mimeType};base64,${bytesToBase64(bytes)}`
  }

  const folder = sanitizeSegment(options.folder || config.folder || DEFAULT_CLOUDINARY_FOLDER)
  const timestamp = Math.floor(Date.now() / 1000)

  const rawPublicId = options.publicId
    ? sanitizeSegment(options.publicId)
    : options.slug
      ? `${sanitizeSegment(options.slug)}-${Date.now()}`
      : undefined

  const signParams: Record<string, string | number | undefined> = {
    folder,
    public_id: rawPublicId,
    timestamp,
  }

  const signature = await buildCloudinarySignature(signParams, config.apiSecret)

  const formData = new FormData()
  formData.append('file', filePayload)
  formData.append('api_key', config.apiKey)
  formData.append('timestamp', String(timestamp))
  formData.append('signature', signature)
  if (folder) formData.append('folder', folder)
  if (rawPublicId) formData.append('public_id', rawPublicId)

  const uploadEndpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/upload`
  const response = await fetchWithTimeout(uploadEndpoint, {
    method: 'POST',
    body: formData,
  })

  if (!response.ok) {
    const errText = await response.text()
    throw new Error(`Upload Cloudinary gagal (HTTP ${response.status}): ${errText.slice(0, 240)}`)
  }

  const json = (await response.json()) as {
    secure_url?: string
    url?: string
    public_id?: string
    width?: number
    height?: number
    format?: string
    bytes?: number
    error?: { message?: string }
  }

  const rawSecureUrl = json.secure_url || json.url || ''
  if (!rawSecureUrl || !json.public_id) {
    throw new Error(
      json.error?.message || 'Respons Cloudinary tidak menyertakan URL atau public_id gambar.'
    )
  }

  return {
    url: toOptimizedCloudinaryUrl(rawSecureUrl),
    secureUrl: rawSecureUrl,
    publicId: json.public_id,
    width: json.width,
    height: json.height,
    format: json.format,
    bytes: json.bytes,
  }
}

/**
 * Menguji kredensial Cloudinary menggunakan Admin API (`resources/image?max_results=1`)
 * dengan HTTP Basic Auth.
 */
export async function testCloudinaryConnection(
  override?: Partial<CloudinaryConfig>
): Promise<CloudinaryTestResult> {
  const stored = await getCloudinaryConfig()
  const cloudName = (override?.cloudName?.trim() || stored.cloudName).trim()
  const apiKey = (override?.apiKey?.trim() || stored.apiKey).trim()
  const apiSecret = (override?.apiSecret?.trim() || stored.apiSecret).trim()

  if (!cloudName || !apiKey || !apiSecret) {
    return {
      success: false,
      message: 'Cloud Name, API Key, dan API Secret Cloudinary wajib diisi.',
    }
  }

  try {
    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/resources/image?max_results=1`
    const response = await fetchWithTimeout(
      endpoint,
      {
        method: 'GET',
        headers: {
          Authorization: `Basic ${encodeBasicAuth(apiKey, apiSecret)}`,
          Accept: 'application/json',
        },
      },
      15000
    )

    if (!response.ok) {
      const errBody = await response.text()
      return {
        success: false,
        cloudName,
        message: `Autentikasi Cloudinary gagal (HTTP ${response.status}): ${errBody.slice(0, 180)}`,
      }
    }

    await response.body?.cancel()
    return {
      success: true,
      cloudName,
      message: `Koneksi Cloudinary berhasil terverifikasi (Cloud: ${cloudName}).`,
    }
  } catch (err: unknown) {
    return {
      success: false,
      cloudName,
      message: `Gagal menghubungi Cloudinary: ${err instanceof Error ? err.message : String(err)}`,
    }
  }
}
