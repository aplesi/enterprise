'use client'

// components/admin/AdminShell.tsx
// Shell Admin Panel SaaS modern (solid Light & Dark mode, tanpa glassmorphism).
// Persistensi tema memakai cookie `aplesi_admin_theme` (tanpa web storage browser).

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { LucideIcon } from 'lucide-react'
import {
  Fish,
  Home,
  FileText,
  PenSquare,
  Sparkles,
  Folder,
  Calendar,
  ClipboardList,
  Megaphone,
  ShoppingBag,
  DollarSign,
  BarChart3,
  KeyRound,
  Users,
  Settings,
  ExternalLink,
  LogOut,
  Plus,
  Sun,
  Moon,
  Menu,
  X,
} from 'lucide-react'

export type AdminTheme = 'light' | 'dark'

interface NavItem {
  label: string
  href: string
  icon: LucideIcon
}

interface NavGroup {
  title: string
  items: NavItem[]
}

const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    title: 'Utama',
    items: [{ label: 'Dashboard', href: '/admin', icon: Home }],
  },
  {
    title: 'Konten',
    items: [
      { label: 'Semua Artikel', href: '/admin/artikel', icon: FileText },
      { label: 'Tulis Artikel', href: '/admin/artikel/baru', icon: PenSquare },
      { label: 'Generate AI', href: '/admin/generate', icon: Sparkles },
      { label: 'Kategori', href: '/admin/kategori', icon: Folder },
      { label: 'Jadwal', href: '/admin/jadwal', icon: Calendar },
      { label: 'Riwayat', href: '/admin/riwayat', icon: ClipboardList },
    ],
  },
  {
    title: 'Monetisasi',
    items: [
      { label: 'Iklan AdSense', href: '/admin/ads', icon: Megaphone },
      { label: 'Produk', href: '/admin/produk', icon: ShoppingBag },
      { label: 'Afiliasi', href: '/admin/afiliasi', icon: DollarSign },
    ],
  },
  {
    title: 'Sistem',
    items: [
      { label: 'Analytics', href: '/admin/analytics', icon: BarChart3 },
      { label: 'Akun AI Router', href: '/admin/ai-accounts', icon: KeyRound },
      { label: 'Pengguna', href: '/admin/pengguna', icon: Users },
      { label: 'Pengaturan', href: '/admin/settings', icon: Settings },
    ],
  },
]

function isNavItemActive(pathname: string, href: string): boolean {
  if (href === '/admin') return pathname === '/admin'
  if (href === '/admin/artikel') {
    return pathname === '/admin/artikel' || (pathname.startsWith('/admin/artikel/') && pathname !== '/admin/artikel/baru')
  }
  return pathname === href || pathname.startsWith(`${href}/`)
}

function getActivePageTitle(pathname: string): string {
  if (pathname === '/admin/artikel/baru') return 'Tulis Artikel'
  if (pathname.startsWith('/admin/artikel/')) return 'Edit Artikel'
  for (const group of ADMIN_NAV_GROUPS) {
    for (const item of group.items) {
      if (isNavItemActive(pathname, item.href)) {
        return item.label
      }
    }
  }
  return 'Panel Admin'
}

function writeThemeCookie(nextTheme: AdminTheme): void {
  document.cookie = `aplesi_admin_theme=${nextTheme}; path=/admin; max-age=31536000; SameSite=Lax`
}

export function AdminShell({
  initialTheme,
  children,
}: {
  initialTheme: AdminTheme
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [theme, setTheme] = useState<AdminTheme>(initialTheme)
  const [mobileOpen, setMobileOpen] = useState(false)

  const pageTitle = getActivePageTitle(pathname)

  function handleToggleTheme() {
    const nextTheme: AdminTheme = theme === 'dark' ? 'light' : 'dark'
    setTheme(nextTheme)
    writeThemeCookie(nextTheme)
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex h-14 items-center justify-between border-b border-[var(--admin-border)] px-4">
        <Link
          href="/admin"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5"
        >
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--admin-accent)] text-white">
            <Fish className="h-4 w-4" strokeWidth={2.4} />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight text-[var(--admin-text)]">
              APLESI
            </div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-[var(--admin-text-muted)]">
              Panel Admin
            </div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Tutup menu navigasi"
          className="rounded-lg p-1.5 text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-hover)] md:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Navigasi Admin">
        {ADMIN_NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--admin-text-muted)]">
              {group.title}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon
                const active = isNavItemActive(pathname, item.href)
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={
                      active
                        ? 'flex items-center gap-2.5 rounded-lg bg-[var(--admin-accent-soft)] px-2.5 py-2 text-xs font-semibold text-[var(--admin-accent-text)] transition-colors'
                        : 'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-text)] transition-colors'
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Sidebar Footer */}
      <div className="border-t border-[var(--admin-border)] p-3 space-y-1">
        <Link
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-text)] transition-colors"
        >
          <ExternalLink className="h-4 w-4 shrink-0" />
          <span>Lihat Situs</span>
        </Link>
        <a
          href="/api/auth/logout"
          className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--admin-danger)] hover:bg-[var(--admin-danger-soft)] transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Keluar</span>
        </a>
      </div>
    </div>
  )

  return (
    <div
      className="admin-shell min-h-screen flex bg-[var(--admin-bg)] text-[var(--admin-text)]"
      data-admin-theme={theme}
    >
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-[var(--admin-border)] bg-[var(--admin-sidebar)] sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <button
            type="button"
            aria-label="Tutup latar belakang menu"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/50"
          />
          <aside className="relative z-10 flex w-64 max-w-[80vw] flex-col border-r border-[var(--admin-border)] bg-[var(--admin-sidebar)]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--admin-border)] bg-[var(--admin-surface)] px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-1.5 text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-text)] md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-[var(--admin-text)]">
                {pageTitle}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/admin/artikel/baru"
              className="admin-btn-primary text-xs px-3 py-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Tulis Artikel</span>
              <span className="sm:hidden">Tulis</span>
            </Link>

            <Link
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="admin-btn-secondary hidden lg:inline-flex text-xs px-3 py-1.5"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Lihat Situs</span>
            </Link>

            <button
              type="button"
              onClick={handleToggleTheme}
              title={theme === 'dark' ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
              className="admin-btn-secondary text-xs px-2.5 py-1.5"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-[var(--admin-warning-text)]" />
                  <span className="hidden sm:inline">Mode Terang</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-[var(--admin-text-secondary)]" />
                  <span className="hidden sm:inline">Mode Gelap</span>
                </>
              )}
            </button>

            <a
              href="/api/auth/logout"
              className="admin-btn-secondary hidden sm:inline-flex text-xs px-2.5 py-1.5 text-[var(--admin-danger)] border-[var(--admin-border)] hover:bg-[var(--admin-danger-soft)]"
              title="Keluar dari panel admin"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Keluar</span>
            </a>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 overflow-x-hidden">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  )
}
