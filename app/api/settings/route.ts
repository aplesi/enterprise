// app/api/settings/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { kvGet, kvSet } from '@/lib/cloudflare/kv'
import { mapWithConcurrency } from '@/lib/utils'



const ALLOWED_KEYS = [
  'GROQ_API_KEY', 'GROQ_API_KEY_2', 'GROQ_API_KEY_3', 'GROQ_API_KEY_4', 'GROQ_API_KEY_5',
  'CF_ACCOUNT_ID', 'CF_API_TOKEN', 'CF_KV_NAMESPACE_ID',
  'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET', 'CLOUDINARY_FOLDER',
  'RESEND_API_KEY', 'EMAIL_FROM',
  'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'NEXTAUTH_SECRET',
  'NEXT_PUBLIC_GA_ID', 'NEXT_PUBLIC_ADSENSE_ID', 'ADSENSE_SCRIPT_RAW', 'AFFILIATE_SECRET',
  'IMAGE_ROUTER_ENABLED', 'IMAGE_ROUTER_URL', 'IMAGE_ROUTER_KEY', 'IMAGE_ROUTER_MODEL',
  'MUSE_AGENT_API_KEY', 'MUSE_WEBHOOK_SECRET', 'AGENT_DAILY_DRAFT_LIMIT', 'AGENT_ALLOW_AUTO_PUBLISH',
  'GOOGLE_SEO_OAUTH_CLIENT_ID', 'GOOGLE_SEO_OAUTH_CLIENT_SECRET', 'GOOGLE_SEO_OAUTH_REFRESH_TOKEN',
  'GOOGLE_SERVICE_ACCOUNT_EMAIL', 'GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY', 'GSC_SITE_URL', 'GA4_PROPERTY_ID',
  'GOOGLE_ADS_DEVELOPER_TOKEN', 'GOOGLE_ADS_CUSTOMER_ID', 'GOOGLE_ADS_LOGIN_CUSTOMER_ID',
  'GOOGLE_ADS_CLIENT_ID', 'GOOGLE_ADS_CLIENT_SECRET', 'GOOGLE_ADS_REFRESH_TOKEN',
]

const isLocalDevUrl = (val: string) =>
  /^https?:\/\/(localhost|127\.0\.0\.1)\b/i.test(val.trim())

export async function GET() {
  try {
    const settings: Record<string, string> = {}
    await mapWithConcurrency(ALLOWED_KEYS, 5, async (key) => {
      const val = await kvGet(`settings:${key}`)
      if (val) settings[key] = val
    })

    if (process.env.NODE_ENV === 'development' && process.env.LOCAL_IMAGE_ROUTER_URL?.trim()) {
      settings.IMAGE_ROUTER_URL = process.env.LOCAL_IMAGE_ROUTER_URL.trim()
    }

    return NextResponse.json({ success: true, data: settings })
  } catch (err) {
    return NextResponse.json({ success: false, error: 'Gagal membaca settings' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    let body: Record<string, unknown>
    try {
      body = (await req.json()) as Record<string, unknown>
    } catch {
      return NextResponse.json(
        { success: false, error: 'Format JSON pengaturan tidak valid' },
        { status: 400 }
      )
    }

    let skippedLocalRouterUrl = false

    const entriesToSave = Object.entries(body).filter(
      ([key, value]) =>
        ALLOWED_KEYS.includes(key) &&
        value !== undefined &&
        value !== null &&
        typeof value !== 'object'
    )

    await mapWithConcurrency(entriesToSave, 5, ([key, rawValue]) => {
      const value = String(rawValue)
      // Cegah URL localhost menimpa KV production saat dev lokal
      if (process.env.NODE_ENV === 'development' && key === 'IMAGE_ROUTER_URL' && isLocalDevUrl(value)) {
        skippedLocalRouterUrl = true
        return Promise.resolve(true)
      }
      return kvSet(`settings:${key}`, value)
    })

    const message = skippedLocalRouterUrl
      ? 'Settings disimpan ke Cloudflare KV (URL localhost diabaikan agar production tetap aman)'
      : 'Settings berhasil disimpan ke Cloudflare KV'

    return NextResponse.json({ success: true, message })
  } catch (err) {
    return NextResponse.json({ success: false, error: 'Gagal menyimpan settings' }, { status: 500 })
  }
}
