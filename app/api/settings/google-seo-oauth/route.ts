// app/api/settings/google-seo-oauth/route.ts
// Alur OAuth 2.0 untuk menghubungkan akun pemilik (aplesi.co@gmail.com) ke Google Search Console & GA4
// tanpa terkena bug Service Account Google Search Console.

import { NextRequest, NextResponse } from 'next/server'
import { kvDelete, kvGet, kvSet } from '@/lib/cloudflare/kv'
import { getGoogleSeoConfig } from '@/lib/google/auth'

const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth'
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token'
const OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/webmasters.readonly',
  'https://www.googleapis.com/auth/analytics.readonly',
].join(' ')
const STATE_KV_PREFIX = 'google:seo_oauth_state:'
const STATE_TTL_SEC = 600

function getCallbackUrl(req: NextRequest): string {
  const origin = req.nextUrl.origin || 'https://aplesi.my.id'
  return `${origin}/api/settings/google-seo-oauth`
}

// POST: Buat URL otorisasi Google OAuth 2.0 (sekaligus simpan Client ID & Secret jika dikirim)
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      clientId?: string
      clientSecret?: string
    }

    const stored = await getGoogleSeoConfig()
    const clientId = (body.clientId?.trim() || stored.oauthClientId).trim()
    const clientSecret = (body.clientSecret?.trim() || stored.oauthClientSecret).trim()

    if (!clientId || !clientSecret) {
      return NextResponse.json(
        {
          success: false,
          error: 'Google OAuth Client ID dan Client Secret wajib diisi terlebih dahulu.',
        },
        { status: 400 }
      )
    }

    // Pastikan Client ID & Secret tersimpan di KV sebelum redirect OAuth
    await Promise.all([
      kvSet('settings:GOOGLE_SEO_OAUTH_CLIENT_ID', clientId),
      kvSet('settings:GOOGLE_SEO_OAUTH_CLIENT_SECRET', clientSecret),
    ])

    const state = crypto.randomUUID().replace(/-/g, '')
    const redirectUri = getCallbackUrl(req)
    await kvSet(`${STATE_KV_PREFIX}${state}`, redirectUri, STATE_TTL_SEC)

    const authUrl = new URL(GOOGLE_AUTH_ENDPOINT)
    authUrl.searchParams.set('client_id', clientId)
    authUrl.searchParams.set('redirect_uri', redirectUri)
    authUrl.searchParams.set('response_type', 'code')
    authUrl.searchParams.set('scope', OAUTH_SCOPES)
    authUrl.searchParams.set('access_type', 'offline')
    authUrl.searchParams.set('prompt', 'consent')
    authUrl.searchParams.set('state', state)

    return NextResponse.json({
      success: true,
      data: {
        authUrl: authUrl.toString(),
        redirectUri,
      },
    })
  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Gagal membuat URL OAuth Google.',
      },
      { status: 500 }
    )
  }
}

// GET: Callback OAuth 2.0 dari Google -> tukar code jadi refresh_token -> simpan ke KV
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams
  const code = sp.get('code')?.trim() || ''
  const state = sp.get('state')?.trim() || ''
  const oauthError = sp.get('error')?.trim() || ''

  const redirectToSettings = (status: 'success' | 'error', message?: string) => {
    const target = new URL('/admin/settings', req.nextUrl.origin)
    target.searchParams.set('google_oauth', status)
    if (message) target.searchParams.set('google_oauth_msg', message.slice(0, 180))
    return NextResponse.redirect(target)
  }

  if (oauthError) {
    return redirectToSettings('error', `Otorisasi Google dibatalkan: ${oauthError}`)
  }

  if (!code || !state) {
    return redirectToSettings('error', 'Parameter code atau state OAuth tidak lengkap.')
  }

  const stateKey = `${STATE_KV_PREFIX}${state}`
  const savedRedirectUri = await kvGet(stateKey)
  if (!savedRedirectUri) {
    return redirectToSettings('error', 'Sesi OAuth kedaluwarsa atau tidak valid. Silakan ulangi.')
  }
  await kvDelete(stateKey)

  const config = await getGoogleSeoConfig()
  if (!config.oauthClientId || !config.oauthClientSecret) {
    return redirectToSettings('error', 'Client ID atau Client Secret OAuth belum tersimpan di KV.')
  }

  try {
    const tokenBody = new URLSearchParams({
      code,
      client_id: config.oauthClientId,
      client_secret: config.oauthClientSecret,
      redirect_uri: savedRedirectUri,
      grant_type: 'authorization_code',
    })

    const res = await fetch(GOOGLE_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: tokenBody.toString(),
    })

    const json = (await res.json().catch(() => ({}))) as {
      refresh_token?: string
      access_token?: string
      error_description?: string
      error?: string
    }

    if (!res.ok || !json.refresh_token) {
      const detail =
        json.error_description ||
        json.error ||
        'Google tidak mengembalikan refresh_token (pastikan akses disetujui dengan prompt=consent).'
      return redirectToSettings('error', detail)
    }

    await kvSet('settings:GOOGLE_SEO_OAUTH_REFRESH_TOKEN', json.refresh_token)
    return redirectToSettings('success', 'Akun Google berhasil terhubung ke GSC & GA4!')
  } catch (err: unknown) {
    return redirectToSettings(
      'error',
      err instanceof Error ? err.message : 'Gagal menukarkan kode OAuth Google.'
    )
  }
}
