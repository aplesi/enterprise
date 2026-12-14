// lib/db/d1.ts
// Helper untuk mengakses Cloudflare D1 database
//
// Dua mode akses:
// 1. Production (Cloudflare Worker): menggunakan native D1 binding (env.aplesi_db) via OpenNext — 0 HTTP subrequest
// 2. Development/Scripts/Tests (Node.js): fallback otomatis ke D1 REST API via HTTP

const D1_API_BASE = 'https://api.cloudflare.com/client/v4/accounts'

interface D1PreparedStatementLike {
  bind: (...values: (string | number | null)[]) => D1PreparedStatementLike
  all: <T = Record<string, unknown>>() => Promise<{
    results?: T[]
    success?: boolean
    meta?: D1Result<T>['meta']
  }>
}

interface D1DatabaseLike {
  prepare: (sql: string) => D1PreparedStatementLike
  batch: <T = Record<string, unknown>>(
    statements: D1PreparedStatementLike[]
  ) => Promise<Array<{ results?: T[]; success?: boolean; meta?: D1Result<T>['meta'] }>>
}

async function getNativeD1Binding(): Promise<D1DatabaseLike | null> {
  try {
    const mod = await import('@opennextjs/cloudflare')
    if (typeof mod.getCloudflareContext !== 'function') return null
    const ctx = await mod.getCloudflareContext({ async: true })
    const env = ctx?.env as Record<string, unknown> | undefined
    const binding = env?.aplesi_db as Partial<D1DatabaseLike> | undefined
    if (binding && typeof binding.prepare === 'function' && typeof binding.batch === 'function') {
      return binding as D1DatabaseLike
    }
    return null
  } catch {
    return null
  }
}

function getConfig() {
  return {
    accountId: process.env.CF_ACCOUNT_ID || '',
    apiToken: process.env.CF_API_TOKEN || '',
    databaseId: process.env.CF_D1_DATABASE_ID || '',
  }
}

function hasConfig(): boolean {
  const { accountId, apiToken, databaseId } = getConfig()
  return !!(accountId && apiToken && databaseId)
}

export interface D1Result<T = Record<string, unknown>> {
  results: T[]
  success: boolean
  meta?: {
    changes: number
    last_row_id: number
    rows_read: number
    rows_written: number
  }
}

/**
 * Eksekusi query SQL ke D1 (prioritas native binding env.aplesi_db, fallback REST API).
 * Mendukung parameterized queries untuk mencegah SQL injection.
 */
export async function query<T = Record<string, unknown>>(
  sql: string,
  params: (string | number | null)[] = []
): Promise<D1Result<T>> {
  // 1. Jalur cepat di Cloudflare Workers: native D1 binding (0 HTTP subrequest, hemat CPU & memori)
  const nativeDb = await getNativeD1Binding()
  if (nativeDb) {
    try {
      const stmt = params.length > 0 ? nativeDb.prepare(sql).bind(...params) : nativeDb.prepare(sql)
      const result = await stmt.all<T>()
      return {
        results: result.results || [],
        success: result.success !== false,
        meta: result.meta,
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      // Saat local dev/build dengan Miniflare D1 kosong, fallback ke D1 REST API jika kredensial tersedia
      if (!(msg.includes('no such table') && hasConfig())) {
        console.warn(`[D1] Native binding query gagal: ${msg}`)
        return { results: [], success: false }
      }
    }
  }

  // 2. Fallback untuk CLI/scripts/dev lokal: D1 REST API
  if (!hasConfig()) {
    console.warn('[D1] Config tidak lengkap (CF_ACCOUNT_ID / CF_API_TOKEN / CF_D1_DATABASE_ID)')
    return { results: [], success: false }
  }

  const { accountId, apiToken, databaseId } = getConfig()
  const url = `${D1_API_BASE}/${accountId}/d1/database/${databaseId}/query`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15_000)

  let res: Response
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ sql, params }),
      signal: controller.signal,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    console.warn(`[D1] Koneksi/timeout gagal: ${msg}`)
    return { results: [], success: false }
  } finally {
    clearTimeout(timer)
  }

  if (!res.ok) {
    const errorText = await res.text()
    console.warn(`[D1] Query gagal (HTTP ${res.status}): ${errorText}`)
    return { results: [], success: false }
  }

  const data = (await res.json()) as {
    result: Array<{
      results: T[]
      success: boolean
      meta?: D1Result<T>['meta']
    }>
    success: boolean
  }

  if (!data.success || !data.result?.[0]) {
    console.warn('[D1] Response tidak valid')
    return { results: [], success: false }
  }

  return {
    results: data.result[0].results || [],
    success: data.result[0].success,
    meta: data.result[0].meta,
  }
}

/**
 * Eksekusi batch queries (multiple SQL statements).
 * Memakai native D1 db.batch() saat di Workers, fallback sequential di REST API.
 */
export async function batchQuery(
  statements: Array<{ sql: string; params?: (string | number | null)[] }>
): Promise<boolean> {
  if (statements.length === 0) return true

  const nativeDb = await getNativeD1Binding()
  if (nativeDb) {
    try {
      const prepared = statements.map((stmt) =>
        stmt.params && stmt.params.length > 0
          ? nativeDb.prepare(stmt.sql).bind(...stmt.params)
          : nativeDb.prepare(stmt.sql)
      )
      await nativeDb.batch(prepared)
      return true
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      console.warn(`[D1] Native batchQuery gagal: ${msg}`)
      return false
    }
  }

  if (!hasConfig()) {
    console.warn('[D1] Config tidak lengkap')
    return false
  }

  for (const stmt of statements) {
    await query(stmt.sql, stmt.params || [])
  }

  return true
}

/**
 * Shortcut untuk SELECT pertama (single row).
 */
export async function queryFirst<T = Record<string, unknown>>(
  sql: string,
  params: (string | number | null)[] = []
): Promise<T | null> {
  const { results } = await query<T>(sql, params)
  return results[0] || null
}

/**
 * Shortcut untuk INSERT yang mengembalikan last_row_id.
 */
export async function insert(
  sql: string,
  params: (string | number | null)[] = []
): Promise<number> {
  const result = await query(sql, params)
  return result.meta?.last_row_id || 0
}
