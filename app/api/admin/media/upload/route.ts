// app/api/admin/media/upload/route.ts
// Endpoint admin untuk mengunggah foto langsung ke Cloudinary.
// Mendukung multipart/form-data (`file`, `slug?`, `folder?`) dan JSON (`{ dataUrl, slug?, folder? }`).

import { NextRequest, NextResponse } from 'next/server'
import { uploadImageToCloudinary } from '@/lib/storage/cloudinary'

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024 // 5 MB
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
])

function estimateBase64ByteLength(base64Payload: string): number {
  const clean = base64Payload.replace(/\s+/g, '')
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0
  return Math.floor((clean.length * 3) / 4) - padding
}

interface JsonUploadBody {
  dataUrl?: string
  slug?: string
  folder?: string
}

export async function POST(req: NextRequest) {
  try {
    const contentType = (req.headers.get('content-type') || '').toLowerCase()

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData()
      const fileEntry = formData.get('file')
      const slugEntry = formData.get('slug')
      const folderEntry = formData.get('folder')

      if (!(fileEntry instanceof Blob)) {
        return NextResponse.json(
          { success: false, error: 'File gambar wajib disertakan pada field "file".' },
          { status: 400 }
        )
      }

      const mimeType = (fileEntry.type || '').toLowerCase()
      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        return NextResponse.json(
          {
            success: false,
            error: 'Format file tidak didukung. Gunakan JPG, PNG, WebP, atau GIF.',
          },
          { status: 400 }
        )
      }

      if (fileEntry.size <= 0) {
        return NextResponse.json(
          { success: false, error: 'File gambar tidak boleh kosong.' },
          { status: 400 }
        )
      }

      if (fileEntry.size > MAX_UPLOAD_BYTES) {
        return NextResponse.json(
          { success: false, error: 'Ukuran gambar melebihi batas maksimal 5 MB.' },
          { status: 400 }
        )
      }

      const buffer = await fileEntry.arrayBuffer()
      const uploaded = await uploadImageToCloudinary(buffer, {
        mimeType,
        slug: typeof slugEntry === 'string' && slugEntry.trim() ? slugEntry.trim() : undefined,
        folder: typeof folderEntry === 'string' && folderEntry.trim() ? folderEntry.trim() : undefined,
      })

      return NextResponse.json({
        success: true,
        data: {
          url: uploaded.url,
          publicId: uploaded.publicId,
          width: uploaded.width,
          height: uploaded.height,
        },
      })
    }

    // Mode JSON: { dataUrl, slug?, folder? }
    let body: JsonUploadBody
    try {
      body = (await req.json()) as JsonUploadBody
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: 'Format permintaan tidak valid. Kirim FormData ("file") atau JSON ("dataUrl").',
        },
        { status: 400 }
      )
    }

    const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl.trim() : ''
    const match = /^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/=\s]+)$/i.exec(dataUrl)
    if (!match) {
      return NextResponse.json(
        {
          success: false,
          error: 'Format dataUrl gambar tidak valid (harus data:image/...;base64,...).',
        },
        { status: 400 }
      )
    }

    const mimeType = match[1].toLowerCase()
    const base64Data = match[2]

    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Format file tidak didukung. Gunakan JPG, PNG, WebP, atau GIF.',
        },
        { status: 400 }
      )
    }

    const byteSize = estimateBase64ByteLength(base64Data)
    if (byteSize <= 0) {
      return NextResponse.json(
        { success: false, error: 'Data gambar tidak boleh kosong.' },
        { status: 400 }
      )
    }

    if (byteSize > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Ukuran gambar melebihi batas maksimal 5 MB.' },
        { status: 400 }
      )
    }

    const uploaded = await uploadImageToCloudinary(dataUrl, {
      mimeType,
      slug: typeof body.slug === 'string' && body.slug.trim() ? body.slug.trim() : undefined,
      folder: typeof body.folder === 'string' && body.folder.trim() ? body.folder.trim() : undefined,
    })

    return NextResponse.json({
      success: true,
      data: {
        url: uploaded.url,
        publicId: uploaded.publicId,
        width: uploaded.width,
        height: uploaded.height,
      },
    })
  } catch (err: unknown) {
    console.error('[MediaUpload] Gagal upload ke Cloudinary:', err)
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Gagal mengunggah gambar ke Cloudinary',
      },
      { status: 500 }
    )
  }
}
