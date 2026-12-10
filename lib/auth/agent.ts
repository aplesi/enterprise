// lib/auth/agent.ts
// Autentikasi, otorisasi scope, verifikasi HMAC webhook, rate limiting KV,
// dan header CORS/anti-indexing untuk integrasi agen Muse.ai (Cloudflare Worker compatible).

import { kvGet, kvSet } from '@/lib/cloudflare/kv'
import type { AgentAuthContext, AgentScope } from '@/types'

// Daftar scope resmi yang diizinkan untuk agen eksternal.
// Sengaja TIDAK menyertakan 'articles:publish' demi keamanan Google AdSense (draft-only).
export const ALLOWED_AGENT_SCOPES: readonly AgentScope[] = [
  'articles:read',
  'categories:read',
  'articles:draft',
  'images:generate',
] as const

export const ALLOWED_AGENT_ORIGINS: readonly string[] = [
  'https://muse.ai',
  'https://platform.muse.ai',
  'https://agent.meta.ai',
] as const

export const WEBHOOK_REPLAY_WINDOW_SECONDS = 300

export type AgentRateLimitBucket = 'read' | 'write' | 'media'

const RATE_LIMIT_CONFIG: Record<AgentRateLimitBucket, { limit: number; windowSeconds: number }> = {
  read: { limit: 60, windowSeconds: 60 },
  write: { limit: 20, windowSeconds: 3600 },
  media: { limit: 30, windowSeconds: 3600 },
}

export interface AgentConfig {
  apiKey: string
  apiKeySource: 'kv' | 'env' | 'none'
  webhookSecret: string
  dailyDraftLimit: number
  allowAutoPublish: boolean
  allowedScopes: AgentScope[]
}

export type AgentAuthResult =
  | { ok: true; context: AgentAuthContext }
  | { ok: false; status: 401 | 403 | 503; error: string }

export type WebhookVerifyResult =
  | { ok: true; timestamp: number }
  | { ok: false; status: 401 | 503; error: string }

export interface AgentRateLimitResult {
  allowed: boolean
  limit: number
  remaining: number
  resetSeconds: number
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

async function sha256Bytes(text: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(text)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return new Uint8Array(digest)
}

/**
 * Perbandingan string constant-time menggunakan Web Crypto SHA-256 + XOR
 * agar aman dari timing attack di Edge Runtime / Cloudflare Workers.
 */
export async function constantTimeEqual(a: string, b: string): Promise<boolean> {
  if (!a || !b) return false
  const [hashA, hashB] = await Promise.all([sha256Bytes(a), sha256Bytes(b)])
  let diff = a.length ^ b.length
  for (let i = 0; i < hashA.length; i += 1) {
    diff |= hashA[i] ^ hashB[i]
  }
  return diff === 0
}

function parseAllowedScopes(rawScopes: string | null | undefined): AgentScope[] {
  if (!rawScopes || !rawScopes.trim()) {
    return [...ALLOWED_AGENT_SCOPES]
  }
  const allowedSet = new Set<string>(ALLOWED_AGENT_SCOPES)
  const parsed = rawScopes
    .split(',')
    .map((s) => s.trim())
    .filter((s): s is AgentScope => allowedSet.has(s))

  return parsed.length > 0 ? Array.from(new Set(parsed)) : []
}

function parseDailyDraftLimit(raw: string | null | undefined): number {
  const parsed = Number.parseInt((raw || '').trim(), 10)
  if (!Number.isFinite(parsed) || parsed < 1) {
    return 3
  }
  return Math.min(parsed, 20)
}

/**
 * Membaca konfigurasi integrasi agen Muse.ai dari Cloudflare KV (`settings:*`)
 * dengan fallback ke environment variables (`process.env`).
 */
export async function getAgentConfig(): Promise<AgentConfig> {
  const [kvApiKey, kvWebhookSecret, kvDraftLimit, kvScopes, kvAutoPublish] = await Promise.all([
    kvGet('settings:MUSE_AGENT_API_KEY'),
    kvGet('settings:MUSE_WEBHOOK_SECRET'),
    kvGet('settings:AGENT_DAILY_DRAFT_LIMIT'),
    kvGet('settings:MUSE_AGENT_SCOPES'),
    kvGet('settings:AGENT_ALLOW_AUTO_PUBLISH'),
  ])

  const trimmedKvKey = (kvApiKey || '').trim()
  const trimmedEnvKey = (process.env.MUSE_AGENT_API_KEY || '').trim()

  const apiKey = trimmedKvKey || trimmedEnvKey
  const apiKeySource: AgentConfig['apiKeySource'] = trimmedKvKey
    ? 'kv'
    : trimmedEnvKey
      ? 'env'
      : 'none'

  const webhookSecret =
    (kvWebhookSecret || '').trim() || (process.env.MUSE_WEBHOOK_SECRET || '').trim()

  const dailyDraftLimit = parseDailyDraftLimit(
    kvDraftLimit || process.env.AGENT_DAILY_DRAFT_LIMIT
  )

  const rawAutoPublish =
    kvAutoPublish !== null && kvAutoPublish.trim() !== ''
      ? kvAutoPublish.trim()
      : (process.env.AGENT_ALLOW_AUTO_PUBLISH || '').trim()
  const allowAutoPublish = rawAutoPublish === 'true'

  const allowedScopes = parseAllowedScopes(kvScopes || process.env.MUSE_AGENT_SCOPES)

  return {
    apiKey,
    apiKeySource,
    webhookSecret,
    dailyDraftLimit,
    allowAutoPublish,
    allowedScopes,
  }
}

/**
 * Memverifikasi header `Authorization: Bearer <token>` serta otorisasi scope agen.
 * Tidak pernah mengizinkan `articles:publish` maupun memakai cookie sesi admin.
 */
export async function verifyAgentBearer(
  req: Request,
  requiredScope: AgentScope
): Promise<AgentAuthResult> {
  if (!ALLOWED_AGENT_SCOPES.includes(requiredScope)) {
    return {
      ok: false,
      status: 403,
      error: 'Scope yang diminta tidak diizinkan untuk agen eksternal.',
    }
  }

  const config = await getAgentConfig()
  if (!config.apiKey || config.apiKeySource === 'none') {
    return {
      ok: false,
      status: 503,
      error: 'Kunci API agen Muse.ai belum dikonfigurasi di server.',
    }
  }

  const authHeader = req.headers.get('authorization') || ''
  const match = authHeader.match(/^Bearer\s+(.+)$/i)
  const token = match?.[1]?.trim() || ''

  if (!token) {
    return {
      ok: false,
      status: 401,
      error: 'Header Authorization Bearer wajib disertakan.',
    }
  }

  const isMatch = await constantTimeEqual(token, config.apiKey)
  if (!isMatch) {
    return {
      ok: false,
      status: 401,
      error: 'Kunci API agen tidak valid.',
    }
  }

  if (!config.allowedScopes.includes(requiredScope)) {
    return {
      ok: false,
      status: 403,
      error: `Kunci API agen tidak memiliki izin scope "${requiredScope}".`,
    }
  }

  const keyHash = bytesToHex(await sha256Bytes(token))
  const keyId = `key_${keyHash.slice(0, 12)}`

  return {
    ok: true,
    context: {
      keyId,
      scopes: config.allowedScopes,
      source: config.apiKeySource,
    },
  }
}

/**
 * Menghitung HMAC-SHA256 hex digest untuk payload webhook (`${timestamp}.${rawBody}`).
 */
export async function computeMuseWebhookSignature(
  rawBody: string,
  timestampSec: number,
  secret: string
): Promise<string> {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const signedPayload = `${timestampSec}.${rawBody}`
  const signatureBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(signedPayload))
  return bytesToHex(new Uint8Array(signatureBuffer))
}

/**
 * Memverifikasi signature HMAC-SHA256 webhook Muse.ai + jendela anti-replay ±300 detik.
 */
export async function verifyMuseWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  timestampHeader: string | null,
  options: { nowSeconds?: number; secretOverride?: string } = {}
): Promise<WebhookVerifyResult> {
  const secret =
    options.secretOverride !== undefined
      ? options.secretOverride.trim()
      : (await getAgentConfig()).webhookSecret

  if (!secret) {
    return {
      ok: false,
      status: 503,
      error: 'Secret webhook Muse.ai belum dikonfigurasi di server.',
    }
  }

  if (!signatureHeader?.trim() || !timestampHeader?.trim()) {
    return {
      ok: false,
      status: 401,
      error: 'Header X-Muse-Signature dan X-Muse-Timestamp wajib disertakan.',
    }
  }

  if (!/^\d+$/.test(timestampHeader.trim())) {
    return {
      ok: false,
      status: 401,
      error: 'Format X-Muse-Timestamp tidak valid (gunakan Unix timestamp detik).',
    }
  }

  const timestampSec = Number.parseInt(timestampHeader.trim(), 10)
  const nowSec = options.nowSeconds ?? Math.floor(Date.now() / 1000)

  if (Math.abs(nowSec - timestampSec) > WEBHOOK_REPLAY_WINDOW_SECONDS) {
    return {
      ok: false,
      status: 401,
      error: 'Timestamp webhook kedaluwarsa atau berada di luar jendela toleransi ±300 detik.',
    }
  }

  const normalizedSig = signatureHeader.trim().replace(/^sha256=/i, '').toLowerCase()
  if (!/^[a-f0-9]{64}$/.test(normalizedSig)) {
    return {
      ok: false,
      status: 401,
      error: 'Format signature webhook tidak valid.',
    }
  }

  const expectedSig = await computeMuseWebhookSignature(rawBody, timestampSec, secret)
  const valid = await constantTimeEqual(normalizedSig, expectedSig)

  if (!valid) {
    return {
      ok: false,
      status: 401,
      error: 'Signature webhook tidak cocok.',
    }
  }

  return { ok: true, timestamp: timestampSec }
}

/**
 * Rate limiter berbasis Cloudflare KV dengan fixed-window TTL:
 * - read : maks 60 request / menit
 * - write: maks 20 request / jam
 * - media: maks 30 request / jam (unggah/generate gambar tutorial multi-gambar)
 */
export async function checkAgentRateLimit(
  keyId: string,
  bucket: AgentRateLimitBucket
): Promise<AgentRateLimitResult> {
  const cfg = RATE_LIMIT_CONFIG[bucket]
  const nowSec = Math.floor(Date.now() / 1000)
  const windowId = Math.floor(nowSec / cfg.windowSeconds)
  const resetSeconds = (windowId + 1) * cfg.windowSeconds - nowSec
  const kvKey = `rl:agent:${keyId}:${bucket}:${windowId}`

  const existingRaw = await kvGet(kvKey)
  const currentCount = existingRaw ? Number.parseInt(existingRaw, 10) || 0 : 0

  if (currentCount >= cfg.limit) {
    return {
      allowed: false,
      limit: cfg.limit,
      remaining: 0,
      resetSeconds,
    }
  }

  const nextCount = currentCount + 1
  await kvSet(kvKey, String(nextCount), Math.max(60, cfg.windowSeconds))

  return {
    allowed: true,
    limit: cfg.limit,
    remaining: Math.max(0, cfg.limit - nextCount),
    resetSeconds,
  }
}

/**
 * Membangun header respons standar untuk seluruh endpoint agen:
 * - CORS allowlist ketat hanya untuk origin resmi Muse/Meta
 * - X-Robots-Tag: noindex, nofollow (anti-polusi SEO)
 * - Cache-Control: no-store
 */
export function buildAgentResponseHeaders(origin?: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Robots-Tag': 'noindex, nofollow',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  }

  const cleanOrigin = (origin || '').trim()
  if (cleanOrigin && ALLOWED_AGENT_ORIGINS.includes(cleanOrigin)) {
    headers['Access-Control-Allow-Origin'] = cleanOrigin
    headers['Access-Control-Allow-Methods'] = 'GET, POST, PATCH, OPTIONS'
    headers['Access-Control-Allow-Headers'] =
      'Authorization, Content-Type, X-Muse-Signature, X-Muse-Timestamp, Mcp-Session-Id'
    headers['Access-Control-Max-Age'] = '86400'
  }

  return headers
}
