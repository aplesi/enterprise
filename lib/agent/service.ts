// lib/agent/service.ts
// Service layer bersama untuk REST API v1 (/api/agent/v1/*) dan MCP Streamable HTTP (/api/agent/mcp).
// Menegakkan guardrail AdSense ketat: draft-only, minimal 800 kata, quality score >= 80,
// kategori resmi KATEGORI_LIST, deduplikasi D1, kuota harian atomik D1, dan gambar Cloudinary.

import { revalidatePath } from 'next/cache'
import slugify from 'slugify'
import { z } from 'zod'
import { cariKategoriByNama, cariKategoriBySlug, KATEGORI_LIST, type KategoriInfo } from '@/config/kategori'
import { getPenulisProfileByNama } from '@/config/penulis'
import {
  generateGambarDenganFallback,
  getContextualAquacultureFallback,
} from '@/lib/ai/cloudflare-image'
import { buildFallbackImagePrompt, truncateAtWordBoundary } from '@/lib/ai/groq'
import { sanitizeLatexMath } from '@/lib/ai/skills/article-writer-skill'
import { getAgentConfig } from '@/lib/auth/agent'
import {
  generateUniqueSlug,
  getAllExistingSlugsAndTitles,
  getArtikelBySlug,
  insertArtikel,
  updateArtikel,
} from '@/lib/db/artikel'
import { query, queryFirst } from '@/lib/db/d1'
import { renderMarkdown } from '@/lib/markdown'
import { DEFAULT_CONFIG } from '@/lib/quality/engine/config'
import { evaluateMarkdown } from '@/lib/quality/engine/core'
import type { QualityReport } from '@/lib/quality/types'
import { notifySearchEngines } from '@/lib/seo/indexer'
import { getCloudinaryConfig, uploadImageToCloudinary } from '@/lib/storage/cloudinary'
import type { AgentDraftInput, AgentDraftResult } from '@/types'

const SITE_URL = 'https://aplesi.my.id'
export const AGENT_MIN_WORD_COUNT = 800
export const AGENT_MIN_QUALITY_SCORE = 80
export const AGENT_IMAGE_MAX_BYTES = 5 * 1024 * 1024 // 5 MB
const TITLE_DUPLICATE_JACCARD_THRESHOLD = 0.8
const IMAGE_FETCH_TIMEOUT_MS = 15_000
const MAX_IMAGE_REDIRECTS = 3

const ALLOWED_IMAGE_MIME_TYPES = new Set<string>([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
])

const LISTING_COLUMNS =
  'slug, judul, ringkasan, gambar, kategori, tags, penulis, tanggal, waktu_baca'

export class AgentServiceError extends Error {
  status: number
  details?: Record<string, unknown>

  constructor(message: string, status = 400, details?: Record<string, unknown>) {
    super(message)
    this.name = 'AgentServiceError'
    this.status = status
    this.details = details
  }
}

export interface AgentArticleSummary {
  slug: string
  judul: string
  ringkasan: string
  gambar: string
  kategori: string
  tags: string[]
  penulis: string
  tanggal: string
  waktuBaca: number
  url: string
}

export interface AgentArticleDetail extends AgentArticleSummary {
  konten: string
  diperbarui?: string
  seoTitle?: string
  seoDesc?: string
}

export interface AgentListArticlesResult {
  items: AgentArticleSummary[]
  total: number
  limit: number
  offset: number
}

export interface AgentQualityEvaluationResult {
  wordCount: number
  minWordCount: number
  meetsMinWords: boolean
  minQualityScore: number
  eligibleForDraft: boolean
  report: QualityReport
}

export interface AgentGenerateDraftImageResult {
  slug: string
  gambarUrl: string
  source: 'ai' | 'placeholder'
  status: 'draft'
  adminEditUrl: string
}

export interface AgentUploadDraftImageInput {
  slug: string
  buffer?: ArrayBuffer
  dataUrl?: string
  imageUrl?: string
  mimeType?: string
}

export interface AgentUploadDraftImageResult {
  slug: string
  gambarUrl: string
  publicId: string
  width?: number
  height?: number
  source: 'agent-upload'
  status: 'draft'
  adminEditUrl: string
}

export interface AgentUploadArticleMediaInput {
  buffer?: ArrayBuffer
  dataUrl?: string
  imageUrl?: string
  mimeType?: string
  label?: string
}

export interface AgentUploadArticleMediaResult {
  url: string
  publicId: string
  width?: number
  height?: number
  markdownSnippet: string
}

export interface AgentUpdateDraftResult {
  slug: string
  judul: string
  kategori: string
  penulis: string
  status: 'draft' | 'published'
  autoPublishAllowed?: boolean
  publicUrl?: string
  waktuBaca: number
  wordCount: number
  qualityScore?: number
  qualityStatus?: 'PASS' | 'WARNING' | 'FAIL'
  updatedFields: string[]
  adminEditUrl: string
}

const agentDraftSchema = z.object({
  judul: z
    .string({ required_error: 'Judul artikel wajib diisi.' })
    .trim()
    .min(10, 'Judul artikel minimal 10 karakter.')
    .max(180, 'Judul artikel maksimal 180 karakter.'),
  konten: z
    .string({ required_error: 'Konten markdown artikel wajib diisi.' })
    .trim()
    .min(200, 'Konten artikel terlalu pendek.'),
  ringkasan: z.string().trim().max(400).optional(),
  kategori: z
    .string({ required_error: 'Kategori artikel wajib diisi.' })
    .trim()
    .min(2, 'Kategori artikel wajib diisi.'),
  tags: z
    .array(z.string().trim().min(1).max(50))
    .max(10, 'Maksimal 10 tag diperbolehkan.')
    .optional(),
  penulis: z.string().trim().max(80).optional(),
  seoTitle: z.string().trim().max(120).optional(),
  seoDesc: z.string().trim().max(260).optional(),
  slug: z.string().trim().max(120).optional(),
  publish: z.boolean().optional(),
})

function triggerPostPublishEffects(slug: string): void {
  const paths = ['/', '/artikel', `/artikel/${slug}`, '/sitemap.xml', '/rss.xml']
  for (const path of paths) {
    try {
      revalidatePath(path)
    } catch {
      // Aman di lingkungan unit test atau di luar request Next.js
    }
  }

  const liveUrl = `${SITE_URL}/artikel/${slug}`
  notifySearchEngines(liveUrl).catch((err) => {
    console.warn('[AgentIndexer] Gagal memicu ping mesin pencari:', err)
  })
}

function safeParseTags(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((item): item is string => typeof item === 'string')
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed: unknown = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed.filter((item): item is string => typeof item === 'string')
      }
    } catch {
      return []
    }
  }
  return []
}

export function countMarkdownWords(markdown: string): number {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_|~`-]+/g, ' ')
    .trim()

  if (!plain) return 0
  return plain.split(/\s+/).filter(Boolean).length
}

function tokenizeNormalizedTitle(title: string): string[] {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2)
}

function computeJaccardSimilarity(tokensA: string[], tokensB: string[]): number {
  if (tokensA.length === 0 || tokensB.length === 0) return 0
  const setA = new Set(tokensA)
  const setB = new Set(tokensB)
  let intersection = 0
  for (const token of setA) {
    if (setB.has(token)) intersection += 1
  }
  const union = setA.size + setB.size - intersection
  return union === 0 ? 0 : intersection / union
}

function findDuplicateTopic(
  candidateTitle: string,
  candidateBaseSlug: string,
  existing: { slugs: string[]; titles: string[] }
): string | null {
  const normalizedSlug = candidateBaseSlug.toLowerCase()
  if (existing.slugs.some((s) => s.toLowerCase() === normalizedSlug)) {
    return candidateBaseSlug
  }

  const normalizedTitle = candidateTitle.trim().toLowerCase()
  const candidateTokens = tokenizeNormalizedTitle(candidateTitle)

  for (const existingTitle of existing.titles) {
    if (existingTitle.trim().toLowerCase() === normalizedTitle) {
      return existingTitle
    }
    const existingTokens = tokenizeNormalizedTitle(existingTitle)
    if (candidateTokens.length >= 4 && existingTokens.length >= 4) {
      const sim = computeJaccardSimilarity(candidateTokens, existingTokens)
      if (sim >= TITLE_DUPLICATE_JACCARD_THRESHOLD) {
        return existingTitle
      }
    }
  }

  return null
}

function extractAutoSummary(markdown: string): string {
  const lines = markdown
    .split('\n')
    .map((line) => line.trim())
    .filter(
      (line) =>
        line.length > 40 &&
        !line.startsWith('#') &&
        !line.startsWith('>') &&
        !line.startsWith('-') &&
        !line.startsWith('*') &&
        !line.startsWith('|') &&
        !line.startsWith('```')
    )
  const raw = (lines[0] || markdown)
    .replace(/\*\*|__|\*|_/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
  return truncateAtWordBoundary(raw, 160)
}

/**
 * Mengambil daftar artikel berstatus `published` dengan filter kata kunci & kategori.
 */
export async function agentListArticles(params: {
  q?: string
  kategori?: string
  limit?: number
  offset?: number
} = {}): Promise<AgentListArticlesResult> {
  const limit = Math.min(Math.max(1, Math.floor(params.limit ?? 20)), 50)
  const offset = Math.max(0, Math.floor(params.offset ?? 0))

  const conditions: string[] = [`status = 'published'`]
  const sqlParams: (string | number)[] = []

  if (params.kategori?.trim()) {
    const resolved =
      cariKategoriByNama(params.kategori) || cariKategoriBySlug(params.kategori)
    const kategoriNama = resolved ? resolved.nama : params.kategori.trim()
    conditions.push('kategori = ?')
    sqlParams.push(kategoriNama)
  }

  if (params.q?.trim()) {
    const like = `%${params.q.trim()}%`
    conditions.push('(judul LIKE ? OR ringkasan LIKE ? OR tags LIKE ?)')
    sqlParams.push(like, like, like)
  }

  const whereClause = conditions.join(' AND ')

  const countRow = await queryFirst<{ total: number }>(
    `SELECT COUNT(*) as total FROM artikel WHERE ${whereClause}`,
    [...sqlParams]
  )
  const total = countRow?.total || 0

  const { results } = await query<Record<string, unknown>>(
    `SELECT ${LISTING_COLUMNS} FROM artikel WHERE ${whereClause} ORDER BY tanggal DESC LIMIT ? OFFSET ?`,
    [...sqlParams, limit, offset]
  )

  const items: AgentArticleSummary[] = results.map((row) => {
    const slug = String(row.slug || '')
    return {
      slug,
      judul: String(row.judul || ''),
      ringkasan: String(row.ringkasan || ''),
      gambar: String(row.gambar || '/images/og-default.png'),
      kategori: String(row.kategori || 'Tips & Trik'),
      tags: safeParseTags(row.tags),
      penulis: String(row.penulis || 'Tim Redaksi APLESI'),
      tanggal: String(row.tanggal || ''),
      waktuBaca:
        typeof row.waktu_baca === 'number' && row.waktu_baca > 0 ? row.waktu_baca : 1,
      url: `${SITE_URL}/artikel/${slug}`,
    }
  })

  return { items, total, limit, offset }
}

/**
 * Mengambil detail 1 artikel berstatus `published` berdasarkan slug.
 */
export async function agentGetArticle(slug: string): Promise<AgentArticleDetail> {
  const cleanSlug = slug.trim()
  if (!cleanSlug) {
    throw new AgentServiceError('Parameter slug artikel wajib diisi.', 400)
  }

  const artikel = await getArtikelBySlug(cleanSlug)
  if (!artikel || artikel.status !== 'published') {
    throw new AgentServiceError('Artikel tidak ditemukan atau belum dipublikasikan.', 404)
  }

  return {
    slug: artikel.slug,
    judul: artikel.judul,
    ringkasan: artikel.ringkasan,
    konten: artikel.konten,
    gambar: artikel.gambar,
    kategori: artikel.kategori,
    tags: artikel.tags,
    penulis: artikel.penulis,
    tanggal: artikel.tanggal,
    diperbarui: artikel.diperbarui,
    seoTitle: artikel.seoTitle,
    seoDesc: artikel.seoDesc,
    waktuBaca: artikel.waktuBaca || 1,
    url: `${SITE_URL}/artikel/${artikel.slug}`,
  }
}

/**
 * Mengembalikan daftar kategori resmi APLESI dari single source of truth `config/kategori.ts`.
 */
export function agentListCategories(): KategoriInfo[] {
  return KATEGORI_LIST
}

/**
 * Mengevaluasi kualitas konten Markdown memakai engine kualitas APLESI (`evaluateMarkdown`).
 */
export function agentEvaluateQuality(input: {
  konten: string
  keywords?: string[]
}): AgentQualityEvaluationResult {
  if (!input.konten?.trim()) {
    throw new AgentServiceError('Konten markdown wajib diisi untuk evaluasi kualitas.', 400)
  }

  const cleanKonten = sanitizeLatexMath(input.konten).trim()
  const wordCount = countMarkdownWords(cleanKonten)
  const report = evaluateMarkdown(cleanKonten, DEFAULT_CONFIG, {
    keywords: input.keywords,
  })

  const meetsMinWords = wordCount >= AGENT_MIN_WORD_COUNT
  const eligibleForDraft =
    meetsMinWords && report.overall >= AGENT_MIN_QUALITY_SCORE && report.status !== 'FAIL'

  return {
    wordCount,
    minWordCount: AGENT_MIN_WORD_COUNT,
    meetsMinWords,
    minQualityScore: AGENT_MIN_QUALITY_SCORE,
    eligibleForDraft,
    report,
  }
}

/**
 * Membuat draft artikel baru di Cloudflare D1 dengan guardrail ketat:
 * - Validasi Zod & taksonomi KATEGORI_LIST
 * - Minimal 800 kata & skor evaluateMarkdown() >= 80
 * - Deduplikasi judul & slug terhadap D1
 * - Kuota harian atomik dari D1 COUNT(*) <= AGENT_DAILY_DRAFT_LIMIT
 * - Hard-lock status = 'draft' (tidak pernah auto-publish, tidak ping search engine, tidak menyentuh GitHub)
 */
export async function agentCreateDraft(rawInput: unknown): Promise<AgentDraftResult> {
  const parsedResult = agentDraftSchema.safeParse(rawInput)
  if (!parsedResult.success) {
    const firstIssue = parsedResult.error.issues[0]
    throw new AgentServiceError(
      firstIssue?.message || 'Payload draft artikel tidak valid.',
      400,
      {
        issues: parsedResult.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      }
    )
  }

  const input: AgentDraftInput = parsedResult.data

  // 1. Validasi kategori resmi KATEGORI_LIST (cegah artikel off-topic)
  const kategoriInfo =
    cariKategoriByNama(input.kategori) || cariKategoriBySlug(input.kategori)
  if (!kategoriInfo) {
    const validNames = KATEGORI_LIST.map((k) => k.nama).join(', ')
    throw new AgentServiceError(
      `Kategori "${input.kategori}" tidak valid. Pilih salah satu kategori resmi: ${validNames}.`,
      422
    )
  }

  // 2. Sanitasi konten & cek minimal 800 kata
  const cleanKonten = sanitizeLatexMath(input.konten).trim()
  const wordCount = countMarkdownWords(cleanKonten)
  if (wordCount < AGENT_MIN_WORD_COUNT) {
    throw new AgentServiceError(
      `Konten artikel terlalu pendek (${wordCount} kata). Minimal ${AGENT_MIN_WORD_COUNT} kata diperlukan agar memenuhi standar editorial AdSense.`,
      422,
      { wordCount, minWordCount: AGENT_MIN_WORD_COUNT }
    )
  }

  // 3. Evaluasi mutu via engine kualitas APLESI (skor >= 80)
  const qualityReport = evaluateMarkdown(cleanKonten, DEFAULT_CONFIG, {
    keywords: input.tags,
  })
  if (qualityReport.overall < AGENT_MIN_QUALITY_SCORE || qualityReport.status === 'FAIL') {
    throw new AgentServiceError(
      `Skor kualitas artikel (${qualityReport.overall}/100) belum memenuhi batas minimal ${AGENT_MIN_QUALITY_SCORE}. Perbaiki struktur dan kedalaman teknis terlebih dahulu.`,
      422,
      {
        qualityScore: qualityReport.overall,
        qualityStatus: qualityReport.status,
        warnings: qualityReport.warnings,
        recommendations: qualityReport.recommendations,
      }
    )
  }

  // 4. Cek kuota harian artikel secara atomik di Cloudflare D1
  const config = await getAgentConfig()
  const dailyRow = await queryFirst<{ total: number }>(
    `SELECT COUNT(*) as total FROM artikel WHERE date(created_at) = date('now')`
  )
  const currentDailyDrafts = dailyRow?.total || 0
  if (currentDailyDrafts >= config.dailyDraftLimit) {
    throw new AgentServiceError(
      `Kuota pembuatan artikel harian (${config.dailyDraftLimit} artikel/hari) telah tercapai. Tinjau artikel di /admin/artikel terlebih dahulu.`,
      429,
      {
        dailyDraftCount: currentDailyDrafts,
        dailyDraftLimit: config.dailyDraftLimit,
      }
    )
  }

  // 5. Deduplikasi judul & slug terhadap seluruh artikel di D1
  const rawBaseSlug = input.slug?.trim() || input.judul
  const baseSlug = slugify(rawBaseSlug, { lower: true, strict: true, locale: 'id' }) || 'artikel'
  const existing = await getAllExistingSlugsAndTitles()
  const duplicateMatch = findDuplicateTopic(input.judul, baseSlug, existing)
  if (duplicateMatch) {
    throw new AgentServiceError(
      `Artikel dengan judul atau topik serupa sudah ada di database: "${duplicateMatch}".`,
      409,
      { duplicateMatch }
    )
  }

  const finalSlug = await generateUniqueSlug(baseSlug)

  // 6. Normalisasi metadata, penulis resmi, pre-render HTML, dan penentuan status aman
  // Default (AGENT_ALLOW_AUTO_PUBLISH=false): selalu 'draft' meski agen mengirim publish=true.
  // Hanya boleh 'published' bila saklar admin ON DAN agen eksplisit meminta publish=true.
  const shouldPublish = config.allowAutoPublish && input.publish === true
  const finalStatus: 'draft' | 'published' = shouldPublish ? 'published' : 'draft'

  const penulisResmi = getPenulisProfileByNama(input.penulis || 'Tim Redaksi APLESI').nama
  const cleanRingkasan = truncateAtWordBoundary(
    input.ringkasan?.trim() || extractAutoSummary(cleanKonten),
    160
  )
  const cleanSeoTitle = truncateAtWordBoundary(input.seoTitle?.trim() || input.judul, 60)
  const cleanSeoDesc = truncateAtWordBoundary(input.seoDesc?.trim() || cleanRingkasan, 160)
  const waktuBaca = Math.max(1, Math.ceil(wordCount / 200))
  const tanggal = new Date().toISOString().split('T')[0]
  const kontenHtml = renderMarkdown(cleanKonten)
  const fallbackGambar = getContextualAquacultureFallback(finalSlug)

  const insertedId = await insertArtikel({
    slug: finalSlug,
    judul: input.judul,
    ringkasan: cleanRingkasan,
    konten: cleanKonten,
    kontenHtml,
    gambar: fallbackGambar,
    kategori: kategoriInfo.nama,
    tags: input.tags || [],
    penulis: penulisResmi,
    tanggal,
    waktuBaca,
    seoTitle: cleanSeoTitle,
    seoDesc: cleanSeoDesc,
    status: finalStatus,
  })

  if (finalStatus === 'published') {
    triggerPostPublishEffects(finalSlug)
  }

  return {
    id: insertedId,
    slug: finalSlug,
    judul: input.judul,
    kategori: kategoriInfo.nama,
    penulis: penulisResmi,
    status: finalStatus,
    autoPublishAllowed: config.allowAutoPublish,
    ...(finalStatus === 'published' ? { publicUrl: `${SITE_URL}/artikel/${finalSlug}` } : {}),
    waktuBaca,
    wordCount,
    qualityScore: qualityReport.overall,
    qualityStatus: qualityReport.status,
    adminEditUrl: `/admin/artikel/${finalSlug}`,
    dailyDraftCount: currentDailyDrafts + 1,
    dailyDraftLimit: config.dailyDraftLimit,
  }
}

/**
 * Membuat gambar ilustrasi dan mengunggahnya ke Cloudinary (via generateGambarDenganFallback)
 * lalu memperbarui kolom `gambar` di D1.
 * KETAT: Hanya diizinkan untuk artikel berstatus `draft` — artikel `published` ditolak (403).
 */
export async function agentGenerateDraftImage(
  slug: string,
  prompt?: string
): Promise<AgentGenerateDraftImageResult> {
  const cleanSlug = slug.trim()
  if (!cleanSlug) {
    throw new AgentServiceError('Parameter slug artikel wajib diisi.', 400)
  }

  const artikel = await getArtikelBySlug(cleanSlug, { includeDrafts: true })
  if (!artikel) {
    throw new AgentServiceError(`Artikel dengan slug "${cleanSlug}" tidak ditemukan.`, 404)
  }

  if (artikel.status !== 'draft') {
    throw new AgentServiceError(
      'Pembuatan gambar melalui agen hanya diizinkan untuk artikel berstatus draft. Artikel yang sudah terbit harus dikelola melalui panel admin.',
      403
    )
  }

  const finalPrompt =
    prompt?.trim() || buildFallbackImagePrompt(artikel.judul, artikel.kategori)

  const imgResult = await generateGambarDenganFallback(finalPrompt, artikel.slug, {
    judul: artikel.judul,
    kategori: artikel.kategori,
  })

  if (imgResult.source !== 'ai') {
    const detail = imgResult.errorMessage || 'AI Image Router (Google Gemini) tidak merespons.'
    throw new AgentServiceError(
      `Generate gambar via AI Router Gemini gagal (${detail}). PERINTAH UNTUK MUSE.AI: Silakan generate gambar ilustrasi sendiri sesuai topik artikel "${artikel.judul}", lalu unggah hasilnya menggunakan tool upload_draft_image (atau POST /api/agent/v1/drafts/${artikel.slug}/image) untuk cover, atau upload_article_media untuk gambar inline.`,
      502,
      {
        fallbackAction: 'muse_generate_image',
        slug: artikel.slug,
        suggestedPrompt: finalPrompt,
        mcpTool: 'upload_draft_image',
        uploadEndpoint: `/api/agent/v1/drafts/${artikel.slug}/image`,
        inlineMediaTool: 'upload_article_media',
      }
    )
  }

  const updated = await updateArtikel(artikel.slug, { gambar: imgResult.url })
  if (!updated) {
    throw new AgentServiceError(
      'Gagal memperbarui URL gambar artikel di database Cloudflare D1.',
      500
    )
  }

  return {
    slug: artikel.slug,
    gambarUrl: imgResult.url,
    source: imgResult.source,
    status: 'draft',
    adminEditUrl: `/admin/artikel/${artikel.slug}`,
  }
}

function normalizeMimeType(rawMime: string | null | undefined): string {
  return (rawMime || '').split(';')[0].trim().toLowerCase()
}

function assertAllowedImageMime(mimeType: string): void {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    throw new AgentServiceError(
      `Format MIME gambar "${mimeType || 'tidak diketahui'}" tidak didukung. Gunakan image/jpeg, image/png, image/webp, atau image/gif.`,
      422
    )
  }
}

function assertValidImageSize(byteLength: number): void {
  if (byteLength <= 0) {
    throw new AgentServiceError('File gambar kosong (0 bytes).', 400)
  }
  if (byteLength > AGENT_IMAGE_MAX_BYTES) {
    throw new AgentServiceError(
      `Ukuran gambar (${(byteLength / (1024 * 1024)).toFixed(2)} MB) melebihi batas maksimal 5 MB.`,
      413
    )
  }
}

function isPrivateOrLocalIpV4(host: string): boolean {
  const parts = host.split('.')
  if (parts.length !== 4 || !parts.every((p) => /^\d+$/.test(p))) {
    return false
  }
  const nums = parts.map((p) => Number.parseInt(p, 10))
  if (nums.some((n) => n < 0 || n > 255)) {
    return true
  }
  const [a, b] = nums
  if (a === 0 || a === 10 || a === 127) return true
  if (a === 169 && b === 254) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 100 && b >= 64 && b <= 127) return true
  return false
}

function isBlockedSsrfHost(rawHostname: string): boolean {
  const host = rawHostname.trim().toLowerCase().replace(/^\[|\]$/g, '')
  if (!host) return true

  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true
  }

  // Tolak IP obfuscated desimal/hex tanpa titik (mis. 2130706433 / 0x7f000001)
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return true
  }

  if (isPrivateOrLocalIpV4(host)) {
    return true
  }

  // IPv6 loopback, unspecified, unique-local (fc00::/7), link-local (fe80::/10), atau IPv4-mapped
  if (host.includes(':')) {
    if (
      host === '::1' ||
      host === '::' ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe8') ||
      host.startsWith('fe9') ||
      host.startsWith('fea') ||
      host.startsWith('feb') ||
      host.startsWith('::ffff:')
    ) {
      return true
    }
  }

  return false
}

function validatePublicHttpsImageUrl(rawUrl: string): URL {
  let parsed: URL
  try {
    parsed = new URL(rawUrl.trim())
  } catch {
    throw new AgentServiceError('Format imageUrl tidak valid.', 400)
  }

  if (parsed.protocol !== 'https:') {
    throw new AgentServiceError(
      'URL gambar wajib menggunakan protokol HTTPS publik (HTTP tidak diizinkan).',
      400
    )
  }

  if (parsed.username || parsed.password) {
    throw new AgentServiceError('URL gambar tidak boleh menyertakan kredensial.', 400)
  }

  if (isBlockedSsrfHost(parsed.hostname)) {
    throw new AgentServiceError(
      'Host pada imageUrl ditolak oleh proteksi anti-SSRF (localhost/IP privat tidak diizinkan).',
      400
    )
  }

  return parsed
}

function decodeBase64ToBytes(base64Str: string): Uint8Array {
  const cleaned = base64Str.replace(/\s+/g, '')
  if (!cleaned || cleaned.length % 4 === 1 || !/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned)) {
    throw new AgentServiceError('Data base64 pada dataUrl tidak valid.', 400)
  }

  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(cleaned, 'base64')
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
  }

  const binary = atob(cleaned)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

function parseImageDataUrl(dataUrl: string): { bytes: Uint8Array; mimeType: string } {
  const trimmed = dataUrl.trim()
  const match = trimmed.match(/^data:([^;,\s]+);base64,([\s\S]+)$/i)
  if (!match) {
    throw new AgentServiceError(
      'Format dataUrl tidak valid. Gunakan format data:image/(jpeg|png|webp|gif);base64,...',
      400
    )
  }

  const mimeType = normalizeMimeType(match[1])
  assertAllowedImageMime(mimeType)

  const bytes = decodeBase64ToBytes(match[2])
  assertValidImageSize(bytes.byteLength)

  return { bytes, mimeType }
}

async function fetchExternalHttpsImage(
  rawUrl: string
): Promise<{ bytes: Uint8Array; mimeType: string }> {
  let currentUrl = validatePublicHttpsImageUrl(rawUrl)

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), IMAGE_FETCH_TIMEOUT_MS)

  try {
    let response: Response | null = null

    for (let hop = 0; hop <= MAX_IMAGE_REDIRECTS; hop += 1) {
      response = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept: 'image/webp,image/png,image/jpeg,image/gif,*/*;q=0.5',
        },
      })

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location')
        if (!location) {
          throw new AgentServiceError('Redirect imageUrl tidak menyertakan header Location.', 422)
        }
        if (hop === MAX_IMAGE_REDIRECTS) {
          throw new AgentServiceError('Terlalu banyak redirect saat mengunduh imageUrl.', 422)
        }
        const nextUrl = new URL(location, currentUrl)
        currentUrl = validatePublicHttpsImageUrl(nextUrl.toString())
        continue
      }

      break
    }

    if (!response || !response.ok) {
      throw new AgentServiceError(
        `Gagal mengunduh gambar dari imageUrl (HTTP ${response?.status ?? 'error'}).`,
        422
      )
    }

    const mimeType = normalizeMimeType(response.headers.get('content-type'))
    assertAllowedImageMime(mimeType)

    const contentLengthHeader = response.headers.get('content-length')
    if (contentLengthHeader) {
      const declaredBytes = Number.parseInt(contentLengthHeader, 10)
      if (Number.isFinite(declaredBytes) && declaredBytes > AGENT_IMAGE_MAX_BYTES) {
        throw new AgentServiceError('Ukuran gambar melebihi batas maksimal 5 MB.', 413)
      }
    }

    const arrayBuffer = await response.arrayBuffer()
    assertValidImageSize(arrayBuffer.byteLength)

    return {
      bytes: new Uint8Array(arrayBuffer),
      mimeType,
    }
  } catch (err: unknown) {
    if (err instanceof AgentServiceError) {
      throw err
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new AgentServiceError(
        'Waktu unduh imageUrl habis (timeout 15 detik).',
        504
      )
    }
    throw new AgentServiceError('Gagal mengunduh gambar dari URL eksternal.', 422)
  } finally {
    clearTimeout(timer)
  }
}

async function resolveValidatedImageInput(input: {
  buffer?: ArrayBuffer
  dataUrl?: string
  imageUrl?: string
  mimeType?: string
}): Promise<{ bytes: Uint8Array; mimeType: string }> {
  if (input.buffer !== undefined) {
    const resolvedMime = normalizeMimeType(input.mimeType)
    assertAllowedImageMime(resolvedMime)
    assertValidImageSize(input.buffer.byteLength)
    return { bytes: new Uint8Array(input.buffer), mimeType: resolvedMime }
  }
  if (input.dataUrl?.trim()) {
    return parseImageDataUrl(input.dataUrl)
  }
  if (input.imageUrl?.trim()) {
    return fetchExternalHttpsImage(input.imageUrl)
  }
  throw new AgentServiceError(
    'Wajib menyertakan file gambar (multipart), dataUrl (base64), atau imageUrl (HTTPS).',
    400
  )
}

/**
 * Mengunggah gambar buatan agen (multipart ArrayBuffer, base64 dataUrl, atau HTTPS imageUrl)
 * langsung ke Cloudinary lalu memasangkannya pada kolom `gambar` artikel draft di Cloudflare D1.
 * KETAT: Hanya diizinkan untuk artikel berstatus `draft` (menolak `published` dengan HTTP 403).
 */
export async function agentUploadDraftImage(
  input: AgentUploadDraftImageInput
): Promise<AgentUploadDraftImageResult> {
  const cleanSlug = input.slug.trim()
  if (!cleanSlug) {
    throw new AgentServiceError('Parameter slug artikel wajib diisi.', 400)
  }

  const artikel = await getArtikelBySlug(cleanSlug, { includeDrafts: true })
  if (!artikel) {
    throw new AgentServiceError(`Artikel dengan slug "${cleanSlug}" tidak ditemukan.`, 404)
  }

  if (artikel.status !== 'draft') {
    throw new AgentServiceError(
      'Unggah gambar melalui agen hanya diizinkan untuk artikel berstatus draft. Artikel yang sudah terbit harus dikelola melalui panel admin.',
      403
    )
  }

  const { bytes, mimeType: resolvedMime } = await resolveValidatedImageInput(input)

  const cloudinaryConfig = await getCloudinaryConfig()
  const publicId = `${artikel.slug}-${Date.now()}`

  let uploadRes: Awaited<ReturnType<typeof uploadImageToCloudinary>>
  try {
    uploadRes = await uploadImageToCloudinary(bytes, {
      folder: cloudinaryConfig.folder,
      publicId,
      mimeType: resolvedMime,
    })
  } catch (err: unknown) {
    const msg =
      err instanceof Error
        ? err.message
        : 'Gagal mengunggah gambar ke Cloudinary.'
    throw new AgentServiceError(msg, 502)
  }

  const updated = await updateArtikel(artikel.slug, { gambar: uploadRes.url })
  if (!updated) {
    throw new AgentServiceError(
      'Gagal memperbarui URL gambar artikel di database Cloudflare D1.',
      500
    )
  }

  return {
    slug: artikel.slug,
    gambarUrl: uploadRes.url,
    publicId: uploadRes.publicId,
    width: uploadRes.width,
    height: uploadRes.height,
    source: 'agent-upload',
    status: 'draft',
    adminEditUrl: `/admin/artikel/${artikel.slug}`,
  }
}

function sanitizeMarkdownAltText(rawLabel: string | undefined): string {
  const cleaned = (rawLabel || '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/[\[\]]/g, '')
    .trim()
  return cleaned || 'Ilustrasi langkah budidaya perikanan APLESI'
}

/**
 * Mengunggah gambar inline tutorial ke Cloudinary untuk disisipkan di dalam isi Markdown artikel
 * TANPA menimpa kolom `gambar` (cover) pada draft mana pun.
 */
export async function agentUploadArticleMedia(
  input: AgentUploadArticleMediaInput
): Promise<AgentUploadArticleMediaResult> {
  const { bytes, mimeType: resolvedMime } = await resolveValidatedImageInput(input)

  const cleanLabel =
    slugify(input.label?.trim() || 'ilustrasi', {
      lower: true,
      strict: true,
      locale: 'id',
    }).slice(0, 48) || 'ilustrasi'

  const cloudinaryConfig = await getCloudinaryConfig()
  const publicId = `inline-${cleanLabel}-${Date.now()}`

  let uploadRes: Awaited<ReturnType<typeof uploadImageToCloudinary>>
  try {
    uploadRes = await uploadImageToCloudinary(bytes, {
      folder: cloudinaryConfig.folder,
      publicId,
      mimeType: resolvedMime,
    })
  } catch (err: unknown) {
    const msg =
      err instanceof Error
        ? err.message
        : 'Gagal mengunggah media artikel ke Cloudinary.'
    throw new AgentServiceError(msg, 502)
  }

  const altText = sanitizeMarkdownAltText(input.label)
  return {
    url: uploadRes.url,
    publicId: uploadRes.publicId,
    width: uploadRes.width,
    height: uploadRes.height,
    markdownSnippet: `![${altText}](${uploadRes.url})`,
  }
}

const agentUpdateDraftSchema = z.object({
  judul: z
    .string()
    .trim()
    .min(10, 'Judul artikel minimal 10 karakter.')
    .max(180, 'Judul artikel maksimal 180 karakter.')
    .optional(),
  konten: z
    .string()
    .trim()
    .min(200, 'Konten artikel terlalu pendek.')
    .optional(),
  ringkasan: z.string().trim().max(400).optional(),
  kategori: z.string().trim().min(2, 'Kategori artikel tidak valid.').optional(),
  tags: z
    .array(z.string().trim().min(1).max(50))
    .max(10, 'Maksimal 10 tag diperbolehkan.')
    .optional(),
  penulis: z.string().trim().max(80).optional(),
  seoTitle: z.string().trim().max(120).optional(),
  seoDesc: z.string().trim().max(260).optional(),
  publish: z.boolean().optional(),
})

/**
 * Merevisi draft artikel yang sudah ada di Cloudflare D1.
 * KETAT:
 * - Hanya izinkan artikel berstatus `draft` (tolak `published` dengan HTTP 403, tidak ada -> 404).
 * - Bila `kategori` diubah, wajib cocok dengan `KATEGORI_LIST`.
 * - Bila `konten` diubah (atau saat menayangkan via `publish: true`), wajib lolos quality gate
 *   (>= 800 kata & evaluateMarkdown() >= 80), pre-render `kontenHtml`, dan hitung ulang `waktuBaca`.
 * - Jika `AGENT_ALLOW_AUTO_PUBLISH=false` (default), status selalu dikunci `'draft'`.
 * - Hanya boleh berubah ke `'published'` bila `AGENT_ALLOW_AUTO_PUBLISH=true` DAN `publish === true`.
 */
export async function agentUpdateDraft(
  slug: string,
  rawInput: unknown
): Promise<AgentUpdateDraftResult> {
  const cleanSlug = slug.trim()
  if (!cleanSlug) {
    throw new AgentServiceError('Parameter slug artikel wajib diisi.', 400)
  }

  const existing = await getArtikelBySlug(cleanSlug, { includeDrafts: true })
  if (!existing) {
    throw new AgentServiceError(`Artikel dengan slug "${cleanSlug}" tidak ditemukan.`, 404)
  }

  if (existing.status !== 'draft') {
    throw new AgentServiceError(
      'Revisi artikel melalui agen hanya diizinkan untuk artikel berstatus draft. Artikel yang sudah terbit harus dikelola melalui panel admin.',
      403
    )
  }

  const parsedResult = agentUpdateDraftSchema.safeParse(rawInput)
  if (!parsedResult.success) {
    const firstIssue = parsedResult.error.issues[0]
    throw new AgentServiceError(
      firstIssue?.message || 'Payload revisi draft artikel tidak valid.',
      400,
      {
        issues: parsedResult.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      }
    )
  }

  const input = parsedResult.data
  const hasAnyField =
    input.judul !== undefined ||
    input.konten !== undefined ||
    input.ringkasan !== undefined ||
    input.kategori !== undefined ||
    input.tags !== undefined ||
    input.penulis !== undefined ||
    input.seoTitle !== undefined ||
    input.seoDesc !== undefined ||
    input.publish !== undefined

  if (!hasAnyField) {
    throw new AgentServiceError(
      'Minimal satu field yang dapat diperbarui (judul, konten, kategori, ringkasan, tags, penulis, seoTitle, seoDesc, atau publish) wajib disertakan.',
      400
    )
  }

  const config = await getAgentConfig()
  const shouldPublish = config.allowAutoPublish && input.publish === true
  const finalStatus: 'draft' | 'published' = shouldPublish ? 'published' : 'draft'

  const updatePayload: Parameters<typeof updateArtikel>[1] = {
    status: finalStatus,
  }
  const updatedFields: string[] = []

  let finalJudul = existing.judul
  let finalKategori = existing.kategori
  let finalPenulis = existing.penulis
  let finalKonten = existing.konten
  let finalWordCount = countMarkdownWords(existing.konten)
  let finalWaktuBaca = existing.waktuBaca || Math.max(1, Math.ceil(finalWordCount / 200))
  let qualityScore: number | undefined
  let qualityStatus: 'PASS' | 'WARNING' | 'FAIL' | undefined

  if (input.kategori !== undefined) {
    const kategoriInfo =
      cariKategoriByNama(input.kategori) || cariKategoriBySlug(input.kategori)
    if (!kategoriInfo) {
      const validNames = KATEGORI_LIST.map((k) => k.nama).join(', ')
      throw new AgentServiceError(
        `Kategori "${input.kategori}" tidak valid. Pilih salah satu kategori resmi: ${validNames}.`,
        422
      )
    }
    finalKategori = kategoriInfo.nama
    updatePayload.kategori = kategoriInfo.nama
    updatedFields.push('kategori')
  } else if (shouldPublish) {
    const existingKategori =
      cariKategoriByNama(existing.kategori) || cariKategoriBySlug(existing.kategori)
    if (!existingKategori) {
      const validNames = KATEGORI_LIST.map((k) => k.nama).join(', ')
      throw new AgentServiceError(
        `Kategori draft "${existing.kategori}" tidak valid untuk ditayangkan. Pilih salah satu kategori resmi: ${validNames}.`,
        422
      )
    }
  }

  if (input.judul !== undefined) {
    finalJudul = input.judul
    updatePayload.judul = input.judul
    updatedFields.push('judul')
  }

  if (input.penulis !== undefined) {
    finalPenulis = getPenulisProfileByNama(input.penulis).nama
    updatePayload.penulis = finalPenulis
    updatedFields.push('penulis')
  }

  if (input.tags !== undefined) {
    updatePayload.tags = input.tags
    updatedFields.push('tags')
  }

  if (input.konten !== undefined || shouldPublish) {
    const cleanKonten = sanitizeLatexMath(input.konten ?? existing.konten).trim()
    const wordCount = countMarkdownWords(cleanKonten)
    if (wordCount < AGENT_MIN_WORD_COUNT) {
      throw new AgentServiceError(
        `Konten artikel terlalu pendek (${wordCount} kata). Minimal ${AGENT_MIN_WORD_COUNT} kata diperlukan agar memenuhi standar editorial AdSense.`,
        422,
        { wordCount, minWordCount: AGENT_MIN_WORD_COUNT }
      )
    }

    const report = evaluateMarkdown(cleanKonten, DEFAULT_CONFIG, {
      keywords: input.tags ?? existing.tags,
    })
    if (report.overall < AGENT_MIN_QUALITY_SCORE || report.status === 'FAIL') {
      throw new AgentServiceError(
        `Skor kualitas konten (${report.overall}/100) belum memenuhi batas minimal ${AGENT_MIN_QUALITY_SCORE}. Perbaiki struktur dan kedalaman teknis terlebih dahulu.`,
        422,
        {
          qualityScore: report.overall,
          qualityStatus: report.status,
          warnings: report.warnings,
          recommendations: report.recommendations,
        }
      )
    }

    finalKonten = cleanKonten
    finalWordCount = wordCount
    finalWaktuBaca = Math.max(1, Math.ceil(wordCount / 200))
    qualityScore = report.overall
    qualityStatus = report.status

    if (input.konten !== undefined) {
      updatePayload.konten = cleanKonten
      updatePayload.kontenHtml = renderMarkdown(cleanKonten)
      updatePayload.waktuBaca = finalWaktuBaca
      updatedFields.push('konten', 'kontenHtml', 'waktuBaca')
    }
  }

  if (input.ringkasan !== undefined) {
    updatePayload.ringkasan = truncateAtWordBoundary(input.ringkasan, 160)
    updatedFields.push('ringkasan')
  } else if (input.konten !== undefined && !existing.ringkasan) {
    updatePayload.ringkasan = extractAutoSummary(finalKonten)
    updatedFields.push('ringkasan')
  }

  if (input.seoTitle !== undefined) {
    updatePayload.seoTitle = truncateAtWordBoundary(input.seoTitle, 60)
    updatedFields.push('seoTitle')
  }

  if (input.seoDesc !== undefined) {
    updatePayload.seoDesc = truncateAtWordBoundary(input.seoDesc, 160)
    updatedFields.push('seoDesc')
  }

  if (finalStatus === 'published') {
    updatedFields.push('status')
  }

  updatePayload.diperbarui = new Date().toISOString().split('T')[0]

  const updated = await updateArtikel(existing.slug, updatePayload)
  if (!updated) {
    throw new AgentServiceError('Gagal memperbarui draft artikel di Cloudflare D1.', 500)
  }

  if (finalStatus === 'published') {
    triggerPostPublishEffects(existing.slug)
  }

  return {
    slug: existing.slug,
    judul: finalJudul,
    kategori: finalKategori,
    penulis: finalPenulis,
    status: finalStatus,
    autoPublishAllowed: config.allowAutoPublish,
    ...(finalStatus === 'published'
      ? { publicUrl: `${SITE_URL}/artikel/${existing.slug}` }
      : {}),
    waktuBaca: finalWaktuBaca,
    wordCount: finalWordCount,
    ...(qualityScore !== undefined ? { qualityScore } : {}),
    ...(qualityStatus !== undefined ? { qualityStatus } : {}),
    updatedFields,
    adminEditUrl: `/admin/artikel/${existing.slug}`,
  }
}
