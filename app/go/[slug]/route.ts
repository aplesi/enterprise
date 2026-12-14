// app/go/[slug]/route.ts
// Tracking klik afiliasi + redirect ke URL tujuan (berbasis Cloudflare KV native binding)

import { NextRequest, NextResponse } from 'next/server'
import { kvGet, kvSet } from '@/lib/cloudflare/kv'

interface LinkAfiliasiRecord {
  id: string
  nama: string
  url: string
  aktif: boolean
}

function slugLink(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-')
}

async function hashIp(ip: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(ip + 'aplesi-salt')
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16)
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params
  const fallbackUrl = 'https://aplesi.my.id/artikel'

  try {
    const raw = await kvGet('aplesi_afiliasi')
    if (raw) {
      const links = JSON.parse(raw) as LinkAfiliasiRecord[]
      const matched = links.find(
        (l) => l.aktif && (slugLink(l.nama) === slug || l.id === slug) && /^https?:\/\//i.test(l.url)
      )

      if (matched) {
        const ip = req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip') || 'unknown'
        const ipHash = await hashIp(ip)
        const logKey = `klik-log:${slugLink(matched.nama)}:${Date.now()}-${ipHash.slice(0, 6)}`
        await kvSet(logKey, JSON.stringify({ ts: Date.now(), ipHash }), 60 * 60 * 24 * 90).catch(() => {})
        return NextResponse.redirect(matched.url, { status: 302 })
      }
    }
  } catch (err) {
    console.error('[Afiliasi] Error:', err)
  }

  return NextResponse.redirect(fallbackUrl, { status: 302 })
}
