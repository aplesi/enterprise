// app/api/settings/test-cloudinary/route.ts
// Endpoint admin untuk mengetes koneksi kredensial Cloudinary (override body atau KV/env).

import { NextRequest, NextResponse } from 'next/server'
import { testCloudinaryConnection } from '@/lib/storage/cloudinary'

interface TestCloudinaryBody {
  cloudName?: string
  apiKey?: string
  apiSecret?: string
}

export async function POST(req: NextRequest) {
  try {
    let body: TestCloudinaryBody = {}
    try {
      const text = await req.text()
      if (text.trim()) {
        body = JSON.parse(text) as TestCloudinaryBody
      }
    } catch {
      return NextResponse.json(
        { success: false, error: 'Format JSON permintaan tidak valid' },
        { status: 400 }
      )
    }

    const result = await testCloudinaryConnection({
      cloudName: typeof body.cloudName === 'string' ? body.cloudName : undefined,
      apiKey: typeof body.apiKey === 'string' ? body.apiKey : undefined,
      apiSecret: typeof body.apiSecret === 'string' ? body.apiSecret : undefined,
    })

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.message },
        { status: 400 }
      )
    }

    return NextResponse.json({
      success: true,
      message: result.message,
    })
  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Gagal menguji koneksi Cloudinary',
      },
      { status: 500 }
    )
  }
}
