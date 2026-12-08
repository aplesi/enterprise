// app/callback/layout.tsx
// Memastikan halaman OAuth callback tidak pernah terindeks mesin pencari.

import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Otorisasi OAuth',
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

export default function CallbackLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
