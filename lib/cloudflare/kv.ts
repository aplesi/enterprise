// lib/cloudflare/kv.ts
// Cloudflare KV — simpan settings & state ringan dengan prioritas native binding (env.aplesi_kv)
// dan fallback REST API untuk local dev / CLI scripts / unit test.

interface KVListResultLike {
  keys: Array<{ name: string }>
  list_complete: boolean
  cursor?: string
}

interface KVNamespaceLike {
  get: (key: string) => Promise<string | null>
  put: (key: string, value: string, options?: { expirationTtl?: number }) => Promise<void>
  delete: (key: string) => Promise<void>
  list: (options?: { prefix?: string; cursor?: string }) => Promise<KVListResultLike>
}

async function getNativeKvBinding(): Promise<KVNamespaceLike | null> {
  try {
    const mod = await import('@opennextjs/cloudflare')
    if (typeof mod.getCloudflareContext !== 'function') return null
    const ctx = await mod.getCloudflareContext({ async: true })
    const env = ctx?.env as Record<string, unknown> | undefined
    const binding = env?.aplesi_kv as Partial<KVNamespaceLike> | undefined
    if (
      binding &&
      typeof binding.get === 'function' &&
      typeof binding.put === 'function' &&
      typeof binding.delete === 'function' &&
      typeof binding.list === 'function'
    ) {
      return binding as KVNamespaceLike
    }
    return null
  } catch {
    return null
  }
}

// In-memory fallback terbatas untuk local development / unit test tanpa koneksi CF KV
const MAX_LOCAL_STORE_ENTRIES = 500
const localStore = new Map<string, string>()
const localExpiry = new Map<string, number>()

function isLocalExpired(key: string): boolean {
  const expiresAt = localExpiry.get(key)
  if (expiresAt !== undefined && Date.now() >= expiresAt) {
    localStore.delete(key)
    localExpiry.delete(key)
    return true
  }
  return false
}

function enforceLocalStoreCap(): void {
  if (localStore.size < MAX_LOCAL_STORE_ENTRIES) return
  const now = Date.now()
  for (const [k, exp] of localExpiry.entries()) {
    if (now >= exp) {
      localStore.delete(k)
      localExpiry.delete(k)
    }
  }
  while (localStore.size >= MAX_LOCAL_STORE_ENTRIES) {
    const oldestKey = localStore.keys().next().value
    if (oldestKey === undefined) break
    localStore.delete(oldestKey)
    localExpiry.delete(oldestKey)
  }
}

function hasConfig(): boolean {
  const CF_ACCOUNT_ID = process.env.CF_ACCOUNT_ID
  const CF_API_TOKEN = process.env.CF_API_TOKEN
  const KV_NAMESPACE_ID = process.env.CF_KV_NAMESPACE_ID
  return !!(CF_ACCOUNT_ID && CF_API_TOKEN && KV_NAMESPACE_ID)
}

function getBaseUrl(): string {
  return `https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/storage/kv/namespaces/${process.env.CF_KV_NAMESPACE_ID}`
}

function getHeaders(): Record<string, string> {
  return {
    Authorization: `Bearer ${process.env.CF_API_TOKEN}`,
    'Content-Type': 'application/json',
  }
}

export async function kvGet(key: string): Promise<string | null> {
  const nativeKv = await getNativeKvBinding()
  if (nativeKv) {
    try {
      return await nativeKv.get(key)
    } catch {
      return null
    }
  }

  if (!hasConfig()) {
    if (isLocalExpired(key)) return null
    return localStore.get(key) || null
  }

  try {
    const res = await fetch(`${getBaseUrl()}/values/${encodeURIComponent(key)}`, { headers: getHeaders() })
    if (!res.ok) {
      await res.body?.cancel()
      return null
    }
    return await res.text()
  } catch {
    return null
  }
}

export async function kvSet(key: string, value: string, expirationTtl?: number): Promise<boolean> {
  const normalizedTtl =
    typeof expirationTtl === 'number' && Number.isFinite(expirationTtl) && expirationTtl > 0
      ? Math.max(60, Math.floor(expirationTtl))
      : undefined

  const nativeKv = await getNativeKvBinding()
  if (nativeKv) {
    try {
      await nativeKv.put(key, value, normalizedTtl !== undefined ? { expirationTtl: normalizedTtl } : undefined)
      return true
    } catch {
      return false
    }
  }

  if (!hasConfig()) {
    enforceLocalStoreCap()
    localStore.set(key, value)
    if (normalizedTtl !== undefined) {
      localExpiry.set(key, Date.now() + normalizedTtl * 1000)
    } else {
      localExpiry.delete(key)
    }
    return true
  }

  try {
    const ttlQuery = normalizedTtl !== undefined ? `?expiration_ttl=${normalizedTtl}` : ''
    const res = await fetch(`${getBaseUrl()}/values/${encodeURIComponent(key)}${ttlQuery}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: value,
    })
    await res.body?.cancel()
    return res.ok
  } catch {
    return false
  }
}

export async function kvDelete(key: string): Promise<boolean> {
  const nativeKv = await getNativeKvBinding()
  if (nativeKv) {
    try {
      await nativeKv.delete(key)
      return true
    } catch {
      return false
    }
  }

  if (!hasConfig()) {
    localStore.delete(key)
    localExpiry.delete(key)
    return true
  }

  try {
    const res = await fetch(`${getBaseUrl()}/values/${encodeURIComponent(key)}`, {
      method: 'DELETE',
      headers: getHeaders(),
    })
    await res.body?.cancel()
    return res.ok
  } catch {
    return false
  }
}

export async function kvList(prefix?: string): Promise<string[]> {
  const nativeKv = await getNativeKvBinding()
  if (nativeKv) {
    try {
      const res = await nativeKv.list(prefix ? { prefix } : undefined)
      return (res.keys || []).map((k) => k.name)
    } catch {
      return []
    }
  }

  if (!hasConfig()) {
    const keys = Array.from(localStore.keys()).filter((k) => !isLocalExpired(k))
    if (prefix) return keys.filter((k) => k.startsWith(prefix))
    return keys
  }

  try {
    const url = prefix
      ? `${getBaseUrl()}/keys?prefix=${encodeURIComponent(prefix)}`
      : `${getBaseUrl()}/keys`
    const res = await fetch(url, { headers: getHeaders() })
    if (!res.ok) {
      await res.body?.cancel()
      return []
    }
    const data = (await res.json()) as { result: { name: string }[] }
    return data.result.map((k) => k.name)
  } catch {
    return []
  }
}

// Hitung jumlah key dengan prefix tertentu, ikuti cursor pagination penuh
// (API list Cloudflare KV maks 1000 key per halaman).
export async function kvCountByPrefix(prefix: string): Promise<number> {
  const nativeKv = await getNativeKvBinding()
  if (nativeKv) {
    try {
      let jumlah = 0
      let cursor: string | undefined
      do {
        const res = await nativeKv.list(cursor ? { prefix, cursor } : { prefix })
        jumlah += res.keys?.length || 0
        cursor = res.list_complete ? undefined : res.cursor
      } while (cursor)
      return jumlah
    } catch {
      return 0
    }
  }

  if (!hasConfig()) {
    return Array.from(localStore.keys()).filter((k) => !isLocalExpired(k) && k.startsWith(prefix)).length
  }

  try {
    let jumlah = 0
    let cursor: string | undefined

    do {
      const url = new URL(`${getBaseUrl()}/keys`)
      url.searchParams.set('prefix', prefix)
      if (cursor) url.searchParams.set('cursor', cursor)

      const res = await fetch(url.toString(), { headers: getHeaders() })
      if (!res.ok) {
        await res.body?.cancel()
        break
      }

      const data = (await res.json()) as {
        result: { name: string }[]
        result_info?: { cursor?: string }
      }
      jumlah += data.result?.length || 0
      cursor = data.result_info?.cursor || undefined
    } while (cursor)

    return jumlah
  } catch {
    return 0
  }
}
