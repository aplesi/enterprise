'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Fish, Mail, Lock, Loader2, Sun, Moon, AlertCircle } from 'lucide-react'

type AdminTheme = 'light' | 'dark'

function readThemeCookie(): AdminTheme {
  if (typeof document === 'undefined') return 'light'
  const match = document.cookie.match(/(?:^|;\s*)aplesi_admin_theme=(dark|light)/)
  return match?.[1] === 'dark' ? 'dark' : 'light'
}

function writeThemeCookie(theme: AdminTheme): void {
  document.cookie = `aplesi_admin_theme=${theme}; path=/admin; max-age=31536000; SameSite=Lax`
}

export default function LoginPage() {
  const router = useRouter()
  const [theme, setTheme] = useState<AdminTheme>('light')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setTheme(readThemeCookie())
  }, [])

  function handleToggleTheme() {
    const nextTheme: AdminTheme = theme === 'dark' ? 'light' : 'dark'
    setTheme(nextTheme)
    writeThemeCookie(nextTheme)
  }

  async function handleLogin() {
    if (loading) return
    if (!email.trim() || !password) {
      setError('Email dan password wajib diisi.')
      return
    }

    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      })

      if (res.ok) {
        router.push('/admin')
        router.refresh()
      } else {
        const data = (await res.json()) as { error?: string }
        setError(data.error || 'Email atau password salah.')
      }
    } catch {
      setError('Terjadi kesalahan jaringan, silakan coba lagi.')
    } finally {
      setLoading(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault()
      void handleLogin()
    }
  }

  return (
    <div
      className="admin-shell relative min-h-screen flex flex-col items-center justify-center p-4 bg-[var(--admin-bg)] text-[var(--admin-text)]"
      data-admin-theme={theme}
    >
      {/* Top-right Theme Toggle */}
      <div className="fixed top-4 right-4">
        <button
          type="button"
          onClick={handleToggleTheme}
          className="admin-btn-secondary text-xs px-3 py-1.5"
          title={theme === 'dark' ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-3.5 w-3.5 text-[var(--admin-warning-text)]" />
              <span>Mode Terang</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-[var(--admin-text-secondary)]" />
              <span>Mode Gelap</span>
            </>
          )}
        </button>
      </div>

      {/* Login Card */}
      <div className="admin-card w-full max-w-md p-7 sm:p-8 shadow-sm">
        {/* Brand */}
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="mb-3.5 grid h-12 w-12 place-items-center rounded-xl bg-[var(--admin-accent)] text-white">
            <Fish className="h-6 w-6" strokeWidth={2.4} />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--admin-text)]">
            APLESI Admin
          </h1>
          <p className="mt-1 text-sm text-[var(--admin-text-secondary)]">
            Masuk untuk mengelola konten &amp; pengaturan aplesi.my.id
          </p>
        </div>

        {/* Input kredensial dengan event handler langsung */}
        <div className="space-y-4">
          <div>
            <label
              htmlFor="admin-login-email"
              className="mb-1.5 block text-xs font-semibold text-[var(--admin-text-secondary)]"
            >
              Email Admin
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--admin-text-muted)]" />
              <input
                id="admin-login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="admin@aplesi.my.id"
                autoComplete="email"
                disabled={loading}
                className="admin-input w-full pl-9 text-sm"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-login-password"
              className="mb-1.5 block text-xs font-semibold text-[var(--admin-text-secondary)]"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--admin-text-muted)]" />
              <input
                id="admin-login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="••••••••••••"
                autoComplete="current-password"
                disabled={loading}
                className="admin-input w-full pl-9 text-sm"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-[var(--admin-danger)] bg-[var(--admin-danger-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--admin-danger)]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleLogin()}
            disabled={loading}
            className="admin-btn-primary w-full py-2.5 text-sm font-semibold"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Memverifikasi...</span>
              </>
            ) : (
              <span>Masuk ke Panel Admin</span>
            )}
          </button>
        </div>

        <p className="mt-7 text-center text-xs text-[var(--admin-text-muted)]">
          APLESI Enterprise · Panel Redaksi &amp; Sistem
        </p>
      </div>
    </div>
  )
}
