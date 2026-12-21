'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'

const SUGGESTIONS = [
  'Budidaya lele',
  'Budidaya nila',
  'Pakan ikan',
  'Kolam terpal',
  'Bioflok',
]

export function ArticleSearch() {
  const [query, setQuery] = useState('')
  const router = useRouter()

  function handleSearch() {
    const q = query.trim()
    if (q) router.push(`/cari?q=${encodeURIComponent(q)}`)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleSearch()
    }
  }

  function handleSuggestion(tag: string) {
    setQuery(tag)
    router.push(`/cari?q=${encodeURIComponent(tag)}`)
  }

  return (
    <div className="w-full max-w-2xl">
      <div className="relative">
        <div className="group relative flex items-center rounded-full border border-white/20 bg-white/5 shadow-glow backdrop-blur-xl transition-all focus-within:border-aqua-glow/60 focus-within:bg-white/10">
          <div className="pointer-events-none flex items-center pl-5 text-white/60">
            <Search className="h-5 w-5" />
          </div>
          <label htmlFor="hero-search-input" className="sr-only">
            Cari panduan, artikel, atau topik budidaya ikan
          </label>
          <input
            id="hero-search-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Cari panduan, artikel, atau topik budidaya ikan..."
            className="h-14 flex-1 bg-transparent px-3 pr-28 text-base text-white placeholder:text-white/60 focus:outline-none sm:h-16"
          />
          <button
            type="button"
            onClick={handleSearch}
            className="absolute right-2 top-1/2 h-10 -translate-y-1/2 rounded-full bg-[#0e7490] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#155e75] sm:h-12"
          >
            Cari
          </button>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-x-2 gap-y-2">
        <span className="text-xs text-white/50">Populer:</span>
        {SUGGESTIONS.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => handleSuggestion(tag)}
            className="rounded-full border border-white/20 bg-white/5 px-3 py-1 text-xs font-medium text-white/70 transition-all hover:border-aqua-glow/50 hover:bg-aqua-glow/10 hover:text-aqua-glow"
          >
            {tag}
          </button>
        ))}
      </div>
    </div>
  )
}
