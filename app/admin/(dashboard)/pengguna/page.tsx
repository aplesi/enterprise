'use client'

import { useState, useEffect } from 'react'
import {
  Check,
  X,
  Info,
  Send,
  Trash2,
  Shield,
  UserPlus,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { cn } from '@/lib/utils'

type Role = 'super_admin' | 'admin' | 'editor'

interface User {
  id: string
  nama: string
  email: string
  role: Role
  aktif: boolean
  createdAt: string
  lastLogin?: string
  jumlahArtikel: number
}

const ROLE_CONFIG: Record<Role, { label: string; warna: string; izin: string[] }> = {
  super_admin: {
    label: 'Super Admin',
    warna: 'bg-[var(--admin-danger-soft)] text-[var(--admin-danger)]',
    izin: [
      'Generate artikel',
      'Publish artikel',
      'Hapus artikel',
      'Kelola kategori',
      'Kelola afiliasi',
      'Lihat analytics',
      'Kelola pengguna',
      'Ubah pengaturan',
    ],
  },
  admin: {
    label: 'Admin',
    warna: 'bg-[var(--admin-info-soft)] text-[var(--admin-info-text)]',
    izin: [
      'Generate artikel',
      'Publish artikel',
      'Hapus artikel',
      'Kelola kategori',
      'Kelola afiliasi',
      'Lihat analytics',
    ],
  },
  editor: {
    label: 'Editor',
    warna: 'bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]',
    izin: ['Generate artikel', 'Publish artikel (perlu review)', 'Kelola kategori'],
  },
}

const USER_DEFAULT: User[] = [
  {
    id: '1',
    nama: 'Super Admin',
    email: 'admin@aplesi.my.id',
    role: 'super_admin',
    aktif: true,
    createdAt: '2024-01-01',
    lastLogin: '2024-06-26',
    jumlahArtikel: 48,
  },
  {
    id: '2',
    nama: 'Budi Santoso',
    email: 'budi@aplesi.my.id',
    role: 'editor',
    aktif: true,
    createdAt: '2024-03-15',
    lastLogin: '2024-06-25',
    jumlahArtikel: 12,
  },
]

export default function PenggunaPage() {
  const [users, setUsers] = useState<User[]>(USER_DEFAULT)
  const [modeTambah, setModeTambah] = useState(false)
  const [roleDetail, setRoleDetail] = useState<Role | null>(null)
  const [form, setForm] = useState({ nama: '', email: '', role: 'editor' as Role, password: '' })
  const [konfirmasiHapus, setKonfirmasiHapus] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/pengguna')
      .then((res) => res.json())
      .then((data: { success?: boolean; data?: User[] }) => {
        if (data.success && data.data && data.data.length > 0) {
          setUsers(data.data)
        }
      })
      .catch(() => {})
  }, [])

  async function simpan(list: User[]) {
    setUsers(list)
    try {
      await fetch('/api/pengguna', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(list),
      })
    } catch (err) {
      console.error('Gagal simpan pengguna', err)
    }
  }

  function tambahUser() {
    if (!form.nama || !form.email) return
    const baru: User = {
      id: Date.now().toString(),
      nama: form.nama,
      email: form.email,
      role: form.role,
      aktif: true,
      createdAt: new Date().toISOString().split('T')[0],
      jumlahArtikel: 0,
    }
    void simpan([...users, baru])
    setForm({ nama: '', email: '', role: 'editor', password: '' })
    setModeTambah(false)
  }

  function ubahRole(id: string, role: Role) {
    void simpan(users.map((u) => (u.id === id ? { ...u, role } : u)))
  }

  function toggleAktif(id: string) {
    void simpan(users.map((u) => (u.id === id ? { ...u, aktif: !u.aktif } : u)))
  }

  function hapus(id: string) {
    void simpan(users.filter((u) => u.id !== id))
    setKonfirmasiHapus(null)
  }

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--admin-text)]">
            Manajemen Pengguna
          </h1>
          <p className="text-sm text-[var(--admin-text-secondary)] mt-1">
            Kelola akses editor dan admin (khusus Super Admin)
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModeTambah(!modeTambah)}
          className="admin-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm"
        >
          <UserPlus className="h-4 w-4" />
          Undang Pengguna Baru
        </button>
      </div>

      {/* Role Info */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(Object.entries(ROLE_CONFIG) as [Role, (typeof ROLE_CONFIG)[Role]][]).map(
          ([role, config]) => (
            <button
              key={role}
              type="button"
              onClick={() => setRoleDetail(roleDetail === role ? null : role)}
              className={cn(
                'admin-card p-5 text-left transition-colors hover:bg-[var(--admin-surface-hover)]',
                roleDetail === role && 'border-[var(--admin-accent)]'
              )}
            >
              <span
                className={cn(
                  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold mb-2',
                  config.warna
                )}
              >
                {config.label}
              </span>
              <p className="text-xs text-[var(--admin-text-secondary)]">
                {config.izin.length} izin akses
              </p>
              <p className="text-xs text-[var(--admin-accent-text)] font-medium mt-1.5 flex items-center gap-1">
                {roleDetail === role ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" />
                    Sembunyikan
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" />
                    Lihat izin
                  </>
                )}
              </p>
            </button>
          )
        )}
      </div>

      {/* Detail Izin */}
      {roleDetail && (
        <div className="admin-card p-5">
          <h3 className="text-sm font-semibold text-[var(--admin-text)] mb-3 flex items-center gap-2">
            Izin
            <span
              className={cn(
                'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
                ROLE_CONFIG[roleDetail].warna
              )}
            >
              {ROLE_CONFIG[roleDetail].label}
            </span>
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
            {ROLE_CONFIG[roleDetail].izin.map((iz) => (
              <div
                key={iz}
                className="flex items-center gap-1.5 text-sm text-[var(--admin-text)]"
              >
                <Check className="h-4 w-4 text-[var(--admin-accent-text)] shrink-0" />
                {iz}
              </div>
            ))}
            {Object.values(ROLE_CONFIG)
              .flatMap((c) => c.izin)
              .filter((v, i, a) => a.indexOf(v) === i)
              .filter((iz) => !ROLE_CONFIG[roleDetail].izin.includes(iz))
              .map((iz) => (
                <div
                  key={iz}
                  className="flex items-center gap-1.5 text-sm text-[var(--admin-text-muted)]"
                >
                  <X className="h-4 w-4 text-[var(--admin-danger)] opacity-60 shrink-0" />
                  {iz}
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Panel Tambah */}
      {modeTambah && (
        <div className="admin-card-muted p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[var(--admin-text)] flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-[var(--admin-accent)]" />
            Undang Pengguna Baru
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-1.5">
                Nama Lengkap *
              </label>
              <input
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                placeholder="cth: Budi Santoso"
                className="admin-input w-full text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-1.5">
                Email *
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="budi@email.com"
                className="admin-input w-full text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-1.5">
                Role
              </label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
                className="admin-input w-full text-sm"
              >
                <option
                  value="editor"
                  className="bg-[var(--admin-surface)] text-[var(--admin-text)]"
                >
                  Editor
                </option>
                <option
                  value="admin"
                  className="bg-[var(--admin-surface)] text-[var(--admin-text)]"
                >
                  Admin
                </option>
                <option
                  value="super_admin"
                  className="bg-[var(--admin-surface)] text-[var(--admin-text)]"
                >
                  Super Admin
                </option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] mb-1.5">
                Password Sementara
              </label>
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Min. 8 karakter"
                className="admin-input w-full text-sm"
              />
            </div>
          </div>
          <div className="flex items-start gap-2 text-xs text-[var(--admin-text-secondary)]">
            <Info className="h-4 w-4 shrink-0 mt-0.5 text-[var(--admin-info-text)]" />
            <span>
              Pengguna akan menerima email undangan dan diminta mengganti password saat login pertama.
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={tambahUser}
              className="admin-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm"
            >
              <Send className="h-4 w-4" />
              Kirim Undangan
            </button>
            <button
              type="button"
              onClick={() => setModeTambah(false)}
              className="admin-btn-secondary px-4 py-2 text-sm"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {/* Tabel Pengguna */}
      <div className="admin-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="admin-table w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-muted)]">
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)]">
                  Pengguna
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] hidden md:table-cell">
                  Role
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] hidden md:table-cell">
                  Login Terakhir
                </th>
                <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)] hidden md:table-cell">
                  Artikel
                </th>
                <th className="text-center px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)]">
                  Status
                </th>
                <th className="text-center px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--admin-text-secondary)]">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--admin-border)]">
              {users.map((user) => (
                <tr
                  key={user.id}
                  className={cn(
                    'hover:bg-[var(--admin-surface-hover)] transition-colors',
                    !user.aktif && 'opacity-55'
                  )}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-[var(--admin-accent)] flex items-center justify-center text-white text-sm font-semibold shrink-0">
                        {user.nama.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="font-medium text-[var(--admin-text)]">{user.nama}</div>
                        <div className="text-xs text-[var(--admin-text-muted)]">{user.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell">
                    <select
                      value={user.role}
                      onChange={(e) => ubahRole(user.id, e.target.value as Role)}
                      disabled={
                        user.role === 'super_admin' &&
                        users.filter((u) => u.role === 'super_admin').length <= 1
                      }
                      className={cn(
                        'text-xs px-2.5 py-1 rounded-full font-semibold border border-[var(--admin-border)] cursor-pointer disabled:opacity-70',
                        ROLE_CONFIG[user.role].warna
                      )}
                    >
                      <option
                        value="editor"
                        className="bg-[var(--admin-surface)] text-[var(--admin-text)]"
                      >
                        Editor
                      </option>
                      <option
                        value="admin"
                        className="bg-[var(--admin-surface)] text-[var(--admin-text)]"
                      >
                        Admin
                      </option>
                      <option
                        value="super_admin"
                        className="bg-[var(--admin-surface)] text-[var(--admin-text)]"
                      >
                        Super Admin
                      </option>
                    </select>
                  </td>
                  <td className="px-4 py-3 text-xs text-[var(--admin-text-secondary)] hidden md:table-cell">
                    {user.lastLogin || '-'}
                  </td>
                  <td className="px-4 py-3 text-right text-sm font-semibold text-[var(--admin-text)] hidden md:table-cell">
                    {user.jumlahArtikel}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => toggleAktif(user.id)}
                      disabled={user.role === 'super_admin'}
                      className={cn(
                        'text-xs px-2.5 py-1 rounded-full font-semibold disabled:opacity-40 transition-colors',
                        user.aktif
                          ? 'bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]'
                          : 'bg-[var(--admin-surface-muted)] text-[var(--admin-text-muted)]'
                      )}
                    >
                      {user.aktif ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {user.role !== 'super_admin' ? (
                      konfirmasiHapus === user.id ? (
                        <div className="flex gap-1.5 justify-center">
                          <button
                            type="button"
                            onClick={() => hapus(user.id)}
                            className="admin-btn-danger text-xs px-2 py-1 font-semibold"
                          >
                            Hapus?
                          </button>
                          <button
                            type="button"
                            onClick={() => setKonfirmasiHapus(null)}
                            className="admin-btn-secondary text-xs px-2 py-1"
                          >
                            ×
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setKonfirmasiHapus(user.id)}
                          className="p-1.5 rounded-lg text-[var(--admin-text-muted)] hover:bg-[var(--admin-danger-soft)] hover:text-[var(--admin-danger)] transition-colors"
                          title="Hapus pengguna"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )
                    ) : (
                      <span className="text-xs text-[var(--admin-text-muted)]">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-info-soft)] p-4 text-sm">
        <div className="flex items-start gap-3">
          <Shield className="h-5 w-5 text-[var(--admin-info-text)] shrink-0 mt-0.5" />
          <div>
            <strong className="text-[var(--admin-text)] font-semibold">Keamanan:</strong>{' '}
            <span className="text-[var(--admin-text-secondary)]">
              Pastikan setiap pengguna menggunakan password unik dan kuat. Untuk keamanan produksi,
              lindungi akses panel admin dengan Cloudflare Access (Zero Trust) dan lakukan rotasi
              password admin secara berkala.
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
