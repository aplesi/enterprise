// lib/google/auth.ts
// Autentikasi Google API murni berbasis Web Crypto API (RS256 JWT Service Account)
// dan OAuth2 Refresh Token untuk Google Ads — 100% kompatibel Cloudflare Workers (0 library tambahan).

import { kvGet, kvSet } from '@/lib/cloudflare/kv'
import type { GoogleSeoConfig } from '@/types'

const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token'
const TOKEN_CACHE_TTL_SEC = 3000 // 50 menit (Google access token berlaku 60 menit)
const REQUEST_TIMEOUT_MS = 15000

export class GoogleSeoError extends Error {
  readonly status: number
  readonly details?: Record<string, unknown>

  constructor(message: string, status = 500, details?: Record<string, unknown>) {
    super(message)
    this.name = 'GoogleSeoError'
    this.status = status
    this.details = details
  }
}

export async function getGoogleSeoConfig(
  overrides?: Partial<GoogleSeoConfig>
): Promise<GoogleSeoConfig> {
  let kvValues: Array<string | null> = Array(13).fill(null)

  try {
    kvValues = await Promise.all([
      kvGet('settings:GOOGLE_SERVICE_ACCOUNT_EMAIL'),
      kvGet('settings:GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY'),
      kvGet('settings:GSC_SITE_URL'),
      kvGet('settings:GA4_PROPERTY_ID'),
      kvGet('settings:GOOGLE_ADS_DEVELOPER_TOKEN'),
      kvGet('settings:GOOGLE_ADS_CUSTOMER_ID'),
      kvGet('settings:GOOGLE_ADS_LOGIN_CUSTOMER_ID'),
      kvGet('settings:GOOGLE_ADS_CLIENT_ID'),
      kvGet('settings:GOOGLE_ADS_CLIENT_SECRET'),
      kvGet('settings:GOOGLE_ADS_REFRESH_TOKEN'),
      kvGet('settings:GOOGLE_SEO_OAUTH_CLIENT_ID'),
      kvGet('settings:GOOGLE_SEO_OAUTH_CLIENT_SECRET'),
      kvGet('settings:GOOGLE_SEO_OAUTH_REFRESH_TOKEN'),
    ])
  } catch {
    // Fallback ke process.env bila KV tidak tersedia
  }

  const pick = (overrideVal: string | undefined, kvVal: string | null, envKey: string, fallback = ''): string => {
    if (overrideVal !== undefined && overrideVal.trim() !== '') return overrideVal.trim()
    if (kvVal && kvVal.trim() !== '') return kvVal.trim()
    const envVal = process.env[envKey]
    if (envVal && envVal.trim() !== '') return envVal.trim()
    return fallback
  }

  const rawPrivateKey = pick(
    overrides?.serviceAccountPrivateKey,
    kvValues[1],
    'GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY'
  )

  const oauthClientId = pick(overrides?.oauthClientId, kvValues[10], 'GOOGLE_SEO_OAUTH_CLIENT_ID')
  const oauthClientSecret = pick(
    overrides?.oauthClientSecret,
    kvValues[11],
    'GOOGLE_SEO_OAUTH_CLIENT_SECRET'
  )

  return {
    oauthClientId,
    oauthClientSecret,
    oauthRefreshToken: pick(
      overrides?.oauthRefreshToken,
      kvValues[12],
      'GOOGLE_SEO_OAUTH_REFRESH_TOKEN'
    ),
    serviceAccountEmail: pick(
      overrides?.serviceAccountEmail,
      kvValues[0],
      'GOOGLE_SERVICE_ACCOUNT_EMAIL'
    ),
    serviceAccountPrivateKey: rawPrivateKey.replace(/\\n/g, '\n'),
    gscSiteUrl: pick(overrides?.gscSiteUrl, kvValues[2], 'GSC_SITE_URL', 'sc-domain:aplesi.my.id'),
    ga4PropertyId: pick(overrides?.ga4PropertyId, kvValues[3], 'GA4_PROPERTY_ID').replace(/^properties\//i, ''),
    googleAdsDeveloperToken: pick(
      overrides?.googleAdsDeveloperToken,
      kvValues[4],
      'GOOGLE_ADS_DEVELOPER_TOKEN'
    ),
    googleAdsCustomerId: pick(
      overrides?.googleAdsCustomerId,
      kvValues[5],
      'GOOGLE_ADS_CUSTOMER_ID'
    ).replace(/-/g, ''),
    googleAdsLoginCustomerId: pick(
      overrides?.googleAdsLoginCustomerId,
      kvValues[6],
      'GOOGLE_ADS_LOGIN_CUSTOMER_ID'
    ).replace(/-/g, ''),
    googleAdsClientId:
      pick(overrides?.googleAdsClientId, kvValues[7], 'GOOGLE_ADS_CLIENT_ID') || oauthClientId,
    googleAdsClientSecret:
      pick(overrides?.googleAdsClientSecret, kvValues[8], 'GOOGLE_ADS_CLIENT_SECRET') ||
      oauthClientSecret,
    googleAdsRefreshToken: pick(
      overrides?.googleAdsRefreshToken,
      kvValues[9],
      'GOOGLE_ADS_REFRESH_TOKEN'
    ),
  }
}

export function isGoogleSeoOAuthConfigured(config: GoogleSeoConfig): boolean {
  return Boolean(config.oauthClientId && config.oauthClientSecret && config.oauthRefreshToken)
}

export function isServiceAccountConfigured(config: GoogleSeoConfig): boolean {
  return Boolean(config.serviceAccountEmail && config.serviceAccountPrivateKey)
}

export function isGoogleSeoAuthConfigured(config: GoogleSeoConfig): boolean {
  return isGoogleSeoOAuthConfigured(config) || isServiceAccountConfigured(config)
}

export function isGoogleAdsConfigured(config: GoogleSeoConfig): boolean {
  // Sejak Google men-sunset developer token pada Sep 2026, autentikasi memakai OAuth 2.0 + Cloud Project Access Level.
  // Developer token bersifat opsional (backward compatibility).
  return Boolean(
    config.googleAdsCustomerId &&
      config.googleAdsClientId &&
      config.googleAdsClientSecret &&
      config.googleAdsRefreshToken
  )
}

function base64UrlEncode(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input
  let base64: string
  if (typeof Buffer !== 'undefined') {
    base64 = Buffer.from(bytes).toString('base64')
  } else {
    let binary = ''
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i])
    }
    base64 = btoa(binary)
  }
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function pemToPkcs8Bytes(pem: string): ArrayBuffer {
  const cleaned = pem
    .replace(/-----BEGIN [A-Z ]+-----/g, '')
    .replace(/-----END [A-Z ]+-----/g, '')
    .replace(/\s+/g, '')
  if (!cleaned) {
    throw new GoogleSeoError('Format Private Key Service Account Google tidak valid.', 400)
  }
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(cleaned, 'base64')
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
  }
  const binary = atob(cleaned)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes.buffer
}

export async function signServiceAccountJwt(
  email: string,
  privateKeyPem: string,
  scopes: string[]
): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000)
  const header = { alg: 'RS256', typ: 'JWT' }
  const claimSet = {
    iss: email,
    scope: scopes.join(' '),
    aud: GOOGLE_TOKEN_ENDPOINT,
    iat: nowSec,
    exp: nowSec + 3600,
  }

  const encodedHeader = base64UrlEncode(JSON.stringify(header))
  const encodedClaims = base64UrlEncode(JSON.stringify(claimSet))
  const signingInput = `${encodedHeader}.${encodedClaims}`

  let cryptoKey: CryptoKey
  try {
    cryptoKey = await crypto.subtle.importKey(
      'pkcs8',
      pemToPkcs8Bytes(privateKeyPem),
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['sign']
    )
  } catch {
    throw new GoogleSeoError(
      'Gagal membaca Private Key Service Account Google (pastikan format PEM PKCS#8 utuh dari JSON Key Google Cloud).',
      400
    )
  }

  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    new TextEncoder().encode(signingInput)
  )

  return `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`
}

async function fetchJsonWithTimeout<T>(url: string, init: RequestInit): Promise<{ ok: boolean; status: number; data: T; rawText: string }> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const res = await fetch(url, { ...init, signal: controller.signal })
    const rawText = await res.text()
    let data = {} as T
    try {
      data = JSON.parse(rawText) as T
    } catch {
      // Biarkan rawText dipakai untuk pesan error
    }
    return { ok: res.ok, status: res.status, data, rawText }
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new GoogleSeoError('Koneksi ke Google API timeout (15 detik).', 504)
    }
    throw new GoogleSeoError(
      `Gagal terhubung ke Google API: ${err instanceof Error ? err.message : String(err)}`,
      502
    )
  } finally {
    clearTimeout(timer)
  }
}

async function shortHash(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
  return Array.from(new Uint8Array(digest))
    .slice(0, 8)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * Menukar JWT Service Account menjadi Google OAuth2 Access Token (dengan cache KV 50 menit).
 */
export async function getGoogleServiceAccountAccessToken(
  scopes: string[],
  config: GoogleSeoConfig,
  bypassCache = false
): Promise<string> {
  if (!isServiceAccountConfigured(config)) {
    throw new GoogleSeoError(
      'Google Service Account belum dikonfigurasi. Isi GOOGLE_SERVICE_ACCOUNT_EMAIL dan GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY di /admin/settings.',
      503
    )
  }

  const cacheKey = `google:sa_token:${await shortHash(`${config.serviceAccountEmail}|${scopes.join(',')}`)}`
  if (!bypassCache) {
    try {
      const cached = await kvGet(cacheKey)
      if (cached && cached.trim()) return cached.trim()
    } catch {
      // Abaikan error cache KV
    }
  }

  const assertion = await signServiceAccountJwt(
    config.serviceAccountEmail,
    config.serviceAccountPrivateKey,
    scopes
  )

  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion,
  })

  const res = await fetchJsonWithTimeout<{ access_token?: string; error_description?: string; error?: string }>(
    GOOGLE_TOKEN_ENDPOINT,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    }
  )

  if (!res.ok || !res.data.access_token) {
    const errDetail = res.data.error_description || res.data.error || res.rawText.slice(0, 200)
    throw new GoogleSeoError(
      `Autentikasi Google Service Account gagal (HTTP ${res.status}): ${errDetail}`,
      res.status >= 400 && res.status < 500 ? 401 : 502
    )
  }

  try {
    await kvSet(cacheKey, res.data.access_token, TOKEN_CACHE_TTL_SEC)
  } catch {
    // Abaikan kegagalan simpan cache
  }

  return res.data.access_token
}

/**
 * Menukar OAuth2 Refresh Token akun pemilik (aplesi.co@gmail.com) menjadi Access Token
 * untuk GSC & GA4 (cache KV 50 menit).
 */
export async function getGoogleSeoOAuthAccessToken(
  config: GoogleSeoConfig,
  bypassCache = false
): Promise<string> {
  if (!isGoogleSeoOAuthConfigured(config)) {
    throw new GoogleSeoError(
      'Google OAuth 2.0 untuk GSC/GA4 belum dikonfigurasi. Isi Client ID, Client Secret, dan klik Hubungkan Akun Google di /admin/settings.',
      503
    )
  }

  const cacheKey = `google:seo_oauth_token:${await shortHash(`${config.oauthClientId}|${config.oauthRefreshToken.slice(-12)}`)}`
  if (!bypassCache) {
    try {
      const cached = await kvGet(cacheKey)
      if (cached && cached.trim()) return cached.trim()
    } catch {
      // Abaikan error cache KV
    }
  }

  const body = new URLSearchParams({
    client_id: config.oauthClientId,
    client_secret: config.oauthClientSecret,
    refresh_token: config.oauthRefreshToken,
    grant_type: 'refresh_token',
  })

  const res = await fetchJsonWithTimeout<{ access_token?: string; error_description?: string; error?: string }>(
    GOOGLE_TOKEN_ENDPOINT,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    }
  )

  if (!res.ok || !res.data.access_token) {
    const errDetail = res.data.error_description || res.data.error || res.rawText.slice(0, 200)
    throw new GoogleSeoError(
      `Autentikasi OAuth 2.0 Google SEO gagal (HTTP ${res.status}): ${errDetail}`,
      res.status >= 400 && res.status < 500 ? 401 : 502
    )
  }

  try {
    await kvSet(cacheKey, res.data.access_token, TOKEN_CACHE_TTL_SEC)
  } catch {
    // Abaikan kegagalan simpan cache
  }

  return res.data.access_token
}

/**
 * Mengambil Access Token untuk GSC/GA4: memprioritaskan OAuth 2.0 (aplesi.co@gmail.com),
 * lalu fallback ke Service Account RS256 JWT bila tersedia.
 */
export async function getGoogleSeoAccessToken(
  scopes: string[],
  config: GoogleSeoConfig,
  bypassCache = false
): Promise<string> {
  if (isGoogleSeoOAuthConfigured(config)) {
    return getGoogleSeoOAuthAccessToken(config, bypassCache)
  }
  if (isServiceAccountConfigured(config)) {
    return getGoogleServiceAccountAccessToken(scopes, config, bypassCache)
  }
  throw new GoogleSeoError(
    'Kredensial Google SEO belum dikonfigurasi. Hubungkan akun Google via OAuth 2.0 atau isi Service Account di /admin/settings.',
    503
  )
}

/**
 * Menukar OAuth2 Refresh Token menjadi Access Token untuk Google Ads API (cache KV 50 menit).
 */
export async function getGoogleAdsAccessToken(
  config: GoogleSeoConfig,
  bypassCache = false
): Promise<string> {
  if (!isGoogleAdsConfigured(config)) {
    throw new GoogleSeoError(
      'Google Ads Keyword Planner belum dikonfigurasi. Lengkapi Developer Token, Customer ID, Client ID/Secret, dan Refresh Token di /admin/settings.',
      503
    )
  }

  const cacheKey = `google:ads_token:${await shortHash(`${config.googleAdsClientId}|${config.googleAdsCustomerId}`)}`
  if (!bypassCache) {
    try {
      const cached = await kvGet(cacheKey)
      if (cached && cached.trim()) return cached.trim()
    } catch {
      // Abaikan error cache KV
    }
  }

  const body = new URLSearchParams({
    client_id: config.googleAdsClientId,
    client_secret: config.googleAdsClientSecret,
    refresh_token: config.googleAdsRefreshToken,
    grant_type: 'refresh_token',
  })

  const res = await fetchJsonWithTimeout<{ access_token?: string; error_description?: string; error?: string }>(
    GOOGLE_TOKEN_ENDPOINT,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    }
  )

  if (!res.ok || !res.data.access_token) {
    const errDetail = res.data.error_description || res.data.error || res.rawText.slice(0, 200)
    throw new GoogleSeoError(
      `Autentikasi OAuth Google Ads gagal (HTTP ${res.status}): ${errDetail}`,
      res.status >= 400 && res.status < 500 ? 401 : 502
    )
  }

  try {
    await kvSet(cacheKey, res.data.access_token, TOKEN_CACHE_TTL_SEC)
  } catch {
    // Abaikan kegagalan simpan cache
  }

  return res.data.access_token
}
