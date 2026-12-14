// app/admin/layout.tsx
// Layout root untuk seluruh route /admin/* termasuk /admin/login
// Memastikan panel admin & halaman login tidak pernah terindeks mesin pencari.

import type { Metadata } from 'next'

// Pastikan seluruh halaman admin (termasuk /admin/login) tidak pernah di-prerender/di-cache publik
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Panel Admin',
  alternates: {
    canonical: null,
  },
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
}

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
