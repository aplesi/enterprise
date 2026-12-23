'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'

export function CariSearchBar({ initialQuery = '' }: { initialQuery?: string }) {
  const [value, setValue] = useState(initialQuery)
  const router = useRouter()

  function handleSearch() {
    const q = value.trim()
    if (q) {
      router.push(`/cari?q=${encodeURIComponent(q)}`)
    } else {
      router.push('/cari')
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleSearch()
    }
  }

  return (
    <div className="flex gap-2">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          type="search"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Cari artikel budidaya ikan..."
          className="w-full text-sm py-2.5 pl-10 pr-4 border border-border rounded-xl bg-white text-[#0a1628] placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#0e7490]/30 focus:border-[#0e7490] transition-colors"
        />
      </div>
      <button
        type="button"
        onClick={handleSearch}
        className="px-5 py-2.5 bg-[#0e7490] hover:bg-[#155e75] text-white text-sm font-semibold rounded-xl transition-colors"
      >
        Cari
      </button>
    </div>
  )
}
