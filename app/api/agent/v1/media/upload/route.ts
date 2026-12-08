// app/api/agent/v1/media/upload/route.ts
// REST API v1 untuk mengunggah gambar inline tutorial buatan agen ke Cloudinary
// tanpa menimpa cover artikel draft (scope: images:generate, rate limit media: 30/jam).

import { NextRequest, NextResponse } from 'next/server'
import { agentUploadArticleMedia, AgentServiceError } from '@/lib/agent/service'
import {
  buildAgentResponseHeaders,
  checkAgentRateLimit,
  verifyAgentBearer,
} from '@/lib/auth/agent'

interface JsonMediaUploadBody {
  dataUrl?: unknown
  imageUrl?: unknown
  label?: unknown
  mimeType?: unknown
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: buildAgentResponseHeaders(req.headers.get('origin')),
  })
}

export async function POST(req: NextRequest) {
  const headers = buildAgentResponseHeaders(req.headers.get('origin'))

  const auth = await verifyAgentBearer(req, 'images:generate')
  if (!auth.ok) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: auth.status, headers }
    )
  }

  const rateLimit = await checkAgentRateLimit(auth.context.keyId, 'media')
  headers['X-RateLimit-Limit'] = String(rateLimit.limit)
  headers['X-RateLimit-Remaining'] = String(rateLimit.remaining)
  headers['X-RateLimit-Reset'] = String(rateLimit.resetSeconds)

  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: 'Batas unggah media agen (30/jam) telah terlampaui. Coba lagi nanti.',
      },
      { status: 429, headers }
    )
  }

  const contentType = (req.headers.get('content-type') || '').toLowerCase()

  try {
    if (contentType.includes('multipart/form-data')) {
      let formData: FormData
      try {
        formData = await req.formData()
      } catch {
        return NextResponse.json(
          { success: false, error: 'Payload multipart/form-data tidak valid.' },
          { status: 400, headers }
        )
      }

      const fileEntry = formData.get('file')
      if (!fileEntry || typeof fileEntry === 'string') {
        return NextResponse.json(
          {
            success: false,
            error: 'Field "file" gambar wajib disertakan pada multipart/form-data.',
          },
          { status: 400, headers }
        )
      }

      const rawLabel = formData.get('label')
      const label = typeof rawLabel === 'string' ? rawLabel : undefined
      const buffer = await fileEntry.arrayBuffer()

      const result = await agentUploadArticleMedia({
        buffer,
        mimeType: fileEntry.type,
        label,
      })

      return NextResponse.json(
        {
          success: true,
          data: result,
          message: 'Gambar inline tutorial berhasil diunggah ke Cloudinary.',
        },
        { status: 201, headers }
      )
    }

    let rawJson: unknown
    try {
      rawJson = await req.json()
    } catch {
      return NextResponse.json(
        { success: false, error: 'Body permintaan harus berupa JSON yang valid.' },
        { status: 400, headers }
      )
    }

    const body =
      rawJson && typeof rawJson === 'object' && !Array.isArray(rawJson)
        ? (rawJson as JsonMediaUploadBody)
        : {}

    const result = await agentUploadArticleMedia({
      dataUrl: typeof body.dataUrl === 'string' ? body.dataUrl : undefined,
      imageUrl: typeof body.imageUrl === 'string' ? body.imageUrl : undefined,
      label: typeof body.label === 'string' ? body.label : undefined,
      mimeType: typeof body.mimeType === 'string' ? body.mimeType : undefined,
    })

    return NextResponse.json(
      {
        success: true,
        data: result,
        message: 'Gambar inline tutorial berhasil diunggah ke Cloudinary.',
      },
      { status: 201, headers }
    )
  } catch (err: unknown) {
    if (err instanceof AgentServiceError) {
      return NextResponse.json(
        { success: false, error: err.message, details: err.details },
        { status: err.status, headers }
      )
    }
    console.error('[api/agent/v1/media/upload] Error:', err)
    return NextResponse.json(
      { success: false, error: 'Gagal mengunggah media artikel.' },
      { status: 500, headers }
    )
  }
}
