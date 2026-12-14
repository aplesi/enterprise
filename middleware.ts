import { NextRequest, NextResponse } from 'next/server'
import { verifySessionToken } from '@/lib/auth/crypto'

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl

  // Tentukan apakah ini API route yang perlu diproteksi cookie admin.
  // Route /api/agent/* dan /api/webhooks memakai autentikasi khusus (Bearer API Key / HMAC-SHA256)
  // yang diverifikasi ketat di masing-masing route handler.
  const isApiRoute = pathname.startsWith('/api/')
  const isPublicOrDelegatedApi =
    pathname.startsWith('/api/auth/') ||
    pathname.startsWith('/api/subscriber') ||
    pathname.startsWith('/api/ads-config') ||
    pathname === '/api/news' ||
    pathname.startsWith('/api/agent/') ||
    pathname === '/api/webhooks'
  const isProtectedApi = isApiRoute && !isPublicOrDelegatedApi

  // Proteksi semua route /admin/* kecuali /admin/login, dan semua protected API
  if ((pathname.startsWith('/admin') && pathname !== '/admin/login') || isProtectedApi) {
    const sessionCookie = req.cookies.get('aplesi_admin_session')
    let isValid = false

    if (sessionCookie && sessionCookie.value) {
      try {
        const { token, hashedToken } = JSON.parse(sessionCookie.value)
        if (token && hashedToken) {
          isValid = await verifySessionToken(token, hashedToken)
        }
      } catch (e) {
        // parsing failed or validation failed
      }
    }

    if (!isValid) {
      if (isProtectedApi) {
        return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
      } else {
        return NextResponse.redirect(new URL('/admin/login', req.url))
      }
    }
  }

  // Tambahkan simple CSRF headers protection untuk API POST/PUT/DELETE /api/admin/* jika ada
  // Meskipun saat ini belum ada CSRF protection kompleks, kita setidaknya memastikan
  // validasi origin atau content type (opsional)

  const res = NextResponse.next()
  res.headers.set('Cache-Control', 'private, no-store, max-age=0')
  return res
}

export const config = {
  matcher: ['/admin/:path*', '/api/:path*'],
}
