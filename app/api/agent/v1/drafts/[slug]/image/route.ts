// app/api/agent/v1/drafts/[slug]/image/route.ts
// REST API v1 untuk mengunggah gambar buatan agen (multipart/form-data, base64 dataUrl, atau HTTPS imageUrl)
// atau membuat gambar ilustrasi baru via AI router — keduanya disimpan ke Cloudinary.
// Hanya diizinkan pada artikel berstatus 'draft' (menolak artikel published dengan 403).

import { NextRequest, NextResponse } from 'next/server'
import {
  agentGenerateDraftImage,
  agentUploadDraftImage,
  AgentServiceError,
} from '@/lib/agent/service'
import {
  buildAgentResponseHeaders,
  checkAgentRateLimit,
  verifyAgentBearer,
} from '@/lib/auth/agent'

interface JsonImageRequestBody {
  prompt?: unknown
  dataUrl?: unknown
  imageUrl?: unknown
  mimeType?: unknown
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: buildAgentResponseHeaders(req.headers.get('origin')),
  })
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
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
        error: 'Batas permintaan gambar agen (30/jam) telah terlampaui.',
      },
      { status: 429, headers }
    )
  }

  const { slug } = await params
  const contentType = (req.headers.get('content-type') || '').toLowerCase()

  try {
    // Mode 1: Multipart file upload (field "file")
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

      const buffer = await fileEntry.arrayBuffer()
      const result = await agentUploadDraftImage({
        slug,
        buffer,
        mimeType: fileEntry.type,
      })

      return NextResponse.json(
        {
          success: true,
          data: result,
          message: 'Gambar buatan agen berhasil diunggah ke Cloudinary dan dipasang ke draft.',
        },
        { status: 200, headers }
      )
    }

    // Mode 2 & 3: JSON (dataUrl / imageUrl untuk upload buatan agen, atau prompt/kosong untuk generate)
    let prompt: string | undefined
    let dataUrl: string | undefined
    let imageUrl: string | undefined
    let mimeType: string | undefined

    const text = await req.text()
    if (text.trim()) {
      let parsed: unknown
      try {
        parsed = JSON.parse(text)
      } catch {
        return NextResponse.json(
          { success: false, error: 'Body permintaan harus berupa JSON yang valid.' },
          { status: 400, headers }
        )
      }

      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const body = parsed as JsonImageRequestBody
        if (typeof body.prompt === 'string') prompt = body.prompt
        if (typeof body.dataUrl === 'string') dataUrl = body.dataUrl
        if (typeof body.imageUrl === 'string') imageUrl = body.imageUrl
        if (typeof body.mimeType === 'string') mimeType = body.mimeType
      }
    }

    if (dataUrl?.trim() || imageUrl?.trim()) {
      const result = await agentUploadDraftImage({
        slug,
        dataUrl,
        imageUrl,
        mimeType,
      })
      return NextResponse.json(
        {
          success: true,
          data: result,
          message: 'Gambar buatan agen berhasil diunggah ke Cloudinary dan dipasang ke draft.',
        },
        { status: 200, headers }
      )
    }

    const result = await agentGenerateDraftImage(slug, prompt)
    return NextResponse.json(
      {
        success: true,
        data: result,
        message: 'Gambar ilustrasi draft berhasil dibuat dan disimpan ke Cloudinary.',
      },
      { status: 200, headers }
    )
  } catch (err: unknown) {
    if (err instanceof AgentServiceError) {
      return NextResponse.json(
        { success: false, error: err.message, details: err.details },
        { status: err.status, headers }
      )
    }
    console.error('[api/agent/v1/drafts/[slug]/image] Error:', err)
    return NextResponse.json(
      { success: false, error: 'Gagal memproses gambar ilustrasi draft.' },
      { status: 500, headers }
    )
  }
}
