// app/admin/(dashboard)/layout.tsx
// Server layout untuk panel admin: cek autentikasi sesi & baca preferensi tema dari cookie
// agar rendering SSR langsung sesuai tema (Light default / Dark solid, tanpa flash).

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { checkAuth } from '@/lib/auth'
import { AdminShell, type AdminTheme } from '@/components/admin/AdminShell'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const isAuth = await checkAuth()
  if (!isAuth) redirect('/admin/login')

  const cookieStore = await cookies()
  const rawTheme = cookieStore.get('aplesi_admin_theme')?.value
  const initialTheme: AdminTheme = rawTheme === 'dark' ? 'dark' : 'light'

  return <AdminShell initialTheme={initialTheme}>{children}</AdminShell>
}
