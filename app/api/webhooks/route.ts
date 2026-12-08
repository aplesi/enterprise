// app/api/webhooks/route.ts
// Receiver Webhook Muse.ai dengan verifikasi HMAC-SHA256 + anti-replay ±300 detik.
// Semua event dicatat secara aman ke Cloudflare KV — TIDAK PERNAH melakukan auto-publish artikel.

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import {
  buildAgentResponseHeaders,
  checkAgentRateLimit,
  verifyMuseWebhookSignature,
} from '@/lib/auth/agent'
import { kvSet } from '@/lib/cloudflare/kv'

const WEBHOOK_LOG_TTL_SECONDS = 60 * 60 * 24 * 7 // 7 hari

const webhookPayloadSchema = z.object({
  event: z.string({ required_error: 'Field event wajib diisi.' }).trim().min(1).max(120),
  uuid: z.string().trim().max(120).optional(),
  jobId: z.string().trim().max(120).optional(),
  status: z.string().trim().max(60).optional(),
  timestamp: z.string().trim().max(60).optional(),
  data: z.record(z.unknown()).optional(),
})

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: buildAgentResponseHeaders(req.headers.get('origin')),
  })
}

export async function POST(req: NextRequest) {
  const headers = buildAgentResponseHeaders(req.headers.get('origin'))

  const rateLimit = await checkAgentRateLimit('muse_webhook', 'read')
  headers['X-RateLimit-Limit'] = String(rateLimit.limit)
  headers['X-RateLimit-Remaining'] = String(rateLimit.remaining)
  headers['X-RateLimit-Reset'] = String(rateLimit.resetSeconds)

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { success: false, error: 'Batas permintaan webhook terlampaui. Coba lagi nanti.' },
      { status: 429, headers }
    )
  }

  let rawBody = ''
  try {
    rawBody = await req.text()
  } catch {
    return NextResponse.json(
      { success: false, error: 'Gagal membaca body permintaan webhook.' },
      { status: 400, headers }
    )
  }

  const signatureHeader = req.headers.get('x-muse-signature')
  const timestampHeader = req.headers.get('x-muse-timestamp')

  const verification = await verifyMuseWebhookSignature(
    rawBody,
    signatureHeader,
    timestampHeader
  )

  if (!verification.ok) {
    return NextResponse.json(
      { success: false, error: verification.error },
      { status: verification.status, headers }
    )
  }

  let parsedJson: unknown
  try {
    parsedJson = JSON.parse(rawBody)
  } catch {
    return NextResponse.json(
      { success: false, error: 'Payload webhook harus berupa JSON yang valid.' },
      { status: 400, headers }
    )
  }

  const validation = webhookPayloadSchema.safeParse(parsedJson)
  if (!validation.success) {
    return NextResponse.json(
      {
        success: false,
        error: validation.error.issues[0]?.message || 'Struktur payload webhook tidak valid.',
      },
      { status: 400, headers }
    )
  }

  const payload = validation.data
  const receivedAt = new Date().toISOString()
  const eventId =
    payload.uuid || payload.jobId || `evt_${verification.timestamp}_${Math.random().toString(36).slice(2, 8)}`

  const logEntry = {
    eventId,
    event: payload.event,
    status: payload.status || 'received',
    webhookTimestamp: verification.timestamp,
    receivedAt,
    autoPublished: false,
    dataSummary: payload.data ? Object.keys(payload.data).slice(0, 20) : [],
  }

  try {
    await Promise.all([
      kvSet(
        `webhook:muse:${verification.timestamp}:${eventId}`,
        JSON.stringify(logEntry),
        WEBHOOK_LOG_TTL_SECONDS
      ),
      kvSet('webhook:muse:latest', JSON.stringify(logEntry), WEBHOOK_LOG_TTL_SECONDS),
    ])
  } catch (err) {
    console.error('[api/webhooks] Gagal mencatat log webhook ke KV:', err)
    return NextResponse.json(
      { success: false, error: 'Gagal menyimpan log webhook.' },
      { status: 500, headers }
    )
  }

  return NextResponse.json(
    {
      success: true,
      data: logEntry,
      message: 'Webhook Muse.ai berhasil diverifikasi dan dicatat tanpa auto-publish.',
    },
    { status: 200, headers }
  )
}
