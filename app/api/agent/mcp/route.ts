// app/api/agent/mcp/route.ts
// Model Context Protocol (MCP) over Streamable HTTP (JSON-RPC 2.0 native TypeScript, 0 dependency baru).
// Kompatibel dengan Meta Muse Connector Platform, Zapier MCP, dan klien MCP standar.
// Guardrail AdSense: semua tool tulis terkunci pada status 'draft' dan melewati quality gate.

import { NextRequest, NextResponse } from 'next/server'
import {
  agentCreateDraft,
  agentEvaluateQuality,
  agentGenerateDraftImage,
  agentGetArticle,
  agentListArticles,
  agentListCategories,
  agentUpdateDraft,
  agentUploadArticleMedia,
  agentUploadDraftImage,
  AgentServiceError,
} from '@/lib/agent/service'
import {
  buildAgentResponseHeaders,
  checkAgentRateLimit,
  verifyAgentBearer,
  type AgentRateLimitBucket,
} from '@/lib/auth/agent'
import { GoogleSeoError } from '@/lib/google/auth'
import { getGscPerformance } from '@/lib/google/gsc'
import { getGa4Report } from '@/lib/google/ga4'
import { researchKeywords } from '@/lib/google/keywords'
import type {
  AgentScope,
  GscDimension,
  GscQueryMode,
  McpJsonRpcRequest,
  McpJsonRpcResponse,
  McpToolDefinition,
} from '@/types'

const MCP_PROTOCOL_VERSION = '2025-03-26'

const MCP_SERVER_INFO = {
  name: 'aplesi-muse-mcp',
  version: '1.0.0',
} as const

export const MCP_TOOLS: readonly McpToolDefinition[] = [
  {
    name: 'search_articles',
    description:
      'Mencari dan mendaftar artikel budidaya perikanan yang sudah dipublikasikan di APLESI (read-only).',
    inputSchema: {
      type: 'object',
      properties: {
        q: { type: 'string', description: 'Kata kunci pencarian judul, ringkasan, atau tag.' },
        kategori: { type: 'string', description: 'Filter nama atau slug kategori resmi APLESI.' },
        limit: { type: 'number', description: 'Jumlah maksimal hasil (1-50, default 20).' },
        offset: { type: 'number', description: 'Offset paginasi (default 0).' },
      },
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: 'get_article',
    description:
      'Mengambil konten lengkap dan metadata 1 artikel yang sudah dipublikasikan berdasarkan slug (read-only).',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string', description: 'Slug artikel yang ingin dibaca.' },
      },
      required: ['slug'],
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: 'list_categories',
    description:
      'Mengambil daftar 7 kategori resmi budidaya perikanan APLESI (read-only).',
    inputSchema: {
      type: 'object',
      properties: {},
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: 'evaluate_article_quality',
    description:
      'Mengevaluasi kualitas naskah Markdown menggunakan quality gate APLESI (cek minimal 800 kata & skor >= 80) sebelum disimpan menjadi draft.',
    inputSchema: {
      type: 'object',
      properties: {
        konten: { type: 'string', description: 'Naskah artikel dalam format Markdown.' },
        keywords: {
          type: 'array',
          items: { type: 'string' },
          description: 'Kata kunci target opsional.',
        },
      },
      required: ['konten'],
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: 'create_article_draft',
    description:
      'Menyimpan draft artikel baru ke Cloudflare D1 untuk ditinjau editor manusia di /admin/artikel. Selalu berstatus draft (tidak pernah auto-publish), wajib kategori resmi, >= 800 kata, dan skor kualitas >= 80.',
    inputSchema: {
      type: 'object',
      properties: {
        judul: { type: 'string', description: 'Judul artikel (10-180 karakter).' },
        konten: { type: 'string', description: 'Isi artikel Markdown lengkap (minimal 800 kata).' },
        kategori: { type: 'string', description: 'Nama atau slug kategori resmi dari list_categories.' },
        ringkasan: { type: 'string', description: 'Ringkasan singkat opsional (maks 160 karakter).' },
        tags: {
          type: 'array',
          items: { type: 'string' },
          description: 'Daftar tag topik (maks 10).',
        },
        penulis: {
          type: 'string',
          description: 'Nama editor resmi APLESI (Andi, Bujang, Dian, atau Tim Redaksi APLESI).',
        },
        seoTitle: { type: 'string', description: 'Judul SEO opsional (maks 60 karakter).' },
        seoDesc: { type: 'string', description: 'Deskripsi meta SEO opsional (maks 160 karakter).' },
        slug: { type: 'string', description: 'Slug kustom opsional.' },
        publish: {
          type: 'boolean',
          description:
            'Opsional. Set true untuk langsung menayangkan artikel (hanya berlaku bila AGENT_ALLOW_AUTO_PUBLISH=true di /admin/settings; jika OFF tetap disimpan sebagai draft).',
        },
      },
      required: ['judul', 'konten', 'kategori'],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  {
    name: 'generate_draft_image',
    description:
      'Membuat ilustrasi visual artikel melalui AI Router Google Gemini dan mengunggahnya ke Cloudinary. Hanya diizinkan untuk artikel berstatus draft. Jika gagal (HTTP 502 / fallbackAction: muse_generate_image), agen Muse.ai WAJIB men-generate gambar sendiri lalu mengunggahnya lewat upload_draft_image atau upload_article_media.',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string', description: 'Slug artikel berstatus draft.' },
        prompt: { type: 'string', description: 'Prompt visual opsional untuk gambar ilustrasi.' },
      },
      required: ['slug'],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  {
    name: 'upload_draft_image',
    description:
      'Mengunggah gambar buatan agen sendiri (base64 dataUrl atau URL HTTPS publik, maks 5 MB, JPEG/PNG/WebP/GIF) ke Cloudinary dan menempelkannya ke artikel draft di D1. Hanya diizinkan untuk artikel berstatus draft.',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string', description: 'Slug artikel berstatus draft.' },
        dataUrl: {
          type: 'string',
          description: 'Gambar dalam format base64 data URI (data:image/webp;base64,...).',
        },
        imageUrl: {
          type: 'string',
          description: 'URL HTTPS publik gambar buatan agen yang akan diunggah ke Cloudinary.',
        },
      },
      required: ['slug'],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  {
    name: 'upload_article_media',
    description:
      'Mengunggah gambar ilustrasi inline tutorial buatan agen (base64 dataUrl atau URL HTTPS publik, maks 5 MB) ke Cloudinary dan mengembalikan URL + markdownSnippet tanpa menimpa cover artikel draft.',
    inputSchema: {
      type: 'object',
      properties: {
        dataUrl: {
          type: 'string',
          description: 'Gambar dalam format base64 data URI (data:image/webp;base64,...).',
        },
        imageUrl: {
          type: 'string',
          description: 'URL HTTPS publik gambar inline buatan agen.',
        },
        label: {
          type: 'string',
          description: 'Label singkat langkah tutorial untuk publicId dan alt text Markdown.',
        },
      },
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  {
    name: 'update_article_draft',
    description:
      'Merevisi draft artikel yang sudah ada di Cloudflare D1 (hanya untuk status draft; artikel published ditolak 403). Bila konten diubah, tetap wajib >= 800 kata dan skor kualitas >= 80, serta status tetap terkunci sebagai draft.',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string', description: 'Slug draft artikel yang ingin direvisi.' },
        judul: { type: 'string', description: 'Judul baru opsional (10-180 karakter).' },
        konten: { type: 'string', description: 'Isi Markdown revisi opsional (minimal 800 kata).' },
        kategori: { type: 'string', description: 'Kategori resmi baru opsional dari list_categories.' },
        ringkasan: { type: 'string', description: 'Ringkasan singkat baru opsional (maks 160 karakter).' },
        tags: {
          type: 'array',
          items: { type: 'string' },
          description: 'Daftar tag baru opsional (maks 10).',
        },
        penulis: {
          type: 'string',
          description: 'Nama editor resmi APLESI opsional (Andi, Bujang, Dian, atau Tim Redaksi APLESI).',
        },
        seoTitle: { type: 'string', description: 'Judul SEO baru opsional (maks 60 karakter).' },
        seoDesc: { type: 'string', description: 'Deskripsi meta SEO baru opsional (maks 160 karakter).' },
        publish: {
          type: 'boolean',
          description:
            'Opsional. Set true untuk menayangkan draft setelah cover & konten siap (hanya berlaku bila AGENT_ALLOW_AUTO_PUBLISH=true di /admin/settings; jika OFF status tetap draft).',
        },
      },
      required: ['slug'],
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  {
    name: 'get_gsc_performance',
    description:
      'Mengambil data performa SEO Google Search Console (read-only) untuk aplesi.my.id: top queries, top pages, atau quick-win opportunities (posisi 8-20 dengan impresi tinggi untuk dioptimasi).',
    inputSchema: {
      type: 'object',
      properties: {
        mode: {
          type: 'string',
          description:
            'Mode laporan: "top_queries" (default), "top_pages", atau "opportunities" (query posisi 8-20).',
        },
        days: {
          type: 'number',
          description: 'Rentang hari ke belakang (1-365, default 28).',
        },
        startDate: { type: 'string', description: 'Tanggal mulai opsional format YYYY-MM-DD.' },
        endDate: { type: 'string', description: 'Tanggal akhir opsional format YYYY-MM-DD.' },
        rowLimit: { type: 'number', description: 'Maksimal jumlah baris hasil (1-100, default 25).' },
        queryFilter: { type: 'string', description: 'Filter query yang mengandung kata kunci tertentu.' },
        pageFilter: { type: 'string', description: 'Filter URL halaman yang mengandung path tertentu.' },
      },
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: 'get_ga4_report',
    description:
      'Mengambil laporan trafik Google Analytics 4 (read-only) untuk aplesi.my.id: total pageviews, pengguna aktif, sesi, durasi baca, daftar halaman terpopuler, dan sumber trafik.',
    inputSchema: {
      type: 'object',
      properties: {
        days: { type: 'number', description: 'Rentang hari ke belakang (1-365, default 28).' },
        startDate: { type: 'string', description: 'Tanggal mulai opsional format YYYY-MM-DD.' },
        endDate: { type: 'string', description: 'Tanggal akhir opsional format YYYY-MM-DD.' },
        limit: { type: 'number', description: 'Jumlah maksimal halaman terpopuler (1-100, default 20).' },
      },
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: 'research_keywords',
    description:
      'Riset ide kata kunci Indonesia (read-only) menggabungkan Google Autocomplete Indonesia, query asli GSC (bila aktif), dan volume pencarian + kompetisi Google Ads Keyword Planner (bila sudah dikonfigurasi).',
    inputSchema: {
      type: 'object',
      properties: {
        seedKeywords: {
          type: 'array',
          items: { type: 'string' },
          description: 'Daftar 1-10 kata kunci awal (contoh: ["budidaya ikan nila", "kolam bioflok"]).',
        },
        expandPrefixes: {
          type: 'boolean',
          description: 'Perluas saran dengan prefix cara/tips/harga/penyakit/pakan (default true).',
        },
        includeGoogleAds: {
          type: 'boolean',
          description: 'Sertakan volume & kompetisi Google Ads Keyword Planner bila aktif (default true).',
        },
        includeGsc: {
          type: 'boolean',
          description: 'Cross-reference dengan query asli Google Search Console bila aktif (default true).',
        },
        limit: { type: 'number', description: 'Maksimal jumlah ide kata kunci (5-100, default 30).' },
      },
      required: ['seedKeywords'],
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
] as const

const TOOL_ACCESS_POLICY: Record<string, { scope: AgentScope; bucket: AgentRateLimitBucket }> = {
  search_articles: { scope: 'articles:read', bucket: 'read' },
  get_article: { scope: 'articles:read', bucket: 'read' },
  list_categories: { scope: 'categories:read', bucket: 'read' },
  evaluate_article_quality: { scope: 'articles:read', bucket: 'read' },
  create_article_draft: { scope: 'articles:draft', bucket: 'write' },
  generate_draft_image: { scope: 'images:generate', bucket: 'media' },
  upload_draft_image: { scope: 'images:generate', bucket: 'media' },
  upload_article_media: { scope: 'images:generate', bucket: 'media' },
  update_article_draft: { scope: 'articles:draft', bucket: 'write' },
  get_gsc_performance: { scope: 'articles:read', bucket: 'read' },
  get_ga4_report: { scope: 'articles:read', bucket: 'read' },
  research_keywords: { scope: 'articles:read', bucket: 'read' },
}

function jsonRpcResult(
  id: string | number | null,
  result: unknown,
  headers: Record<string, string>,
  status = 200
): NextResponse<McpJsonRpcResponse> {
  return NextResponse.json(
    {
      jsonrpc: '2.0',
      id,
      result,
    },
    { status, headers }
  )
}

function jsonRpcError(
  id: string | number | null,
  code: number,
  message: string,
  headers: Record<string, string>,
  httpStatus = 200,
  data?: unknown
): NextResponse<McpJsonRpcResponse> {
  return NextResponse.json(
    {
      jsonrpc: '2.0',
      id,
      error: data !== undefined ? { code, message, data } : { code, message },
    },
    { status: httpStatus, headers }
  )
}

function asRecord(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : {}
}

function getOptionalString(obj: Record<string, unknown>, key: string): string | undefined {
  const value = obj[key]
  return typeof value === 'string' ? value : undefined
}

function getOptionalNumber(obj: Record<string, unknown>, key: string): number | undefined {
  const value = obj[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function getOptionalStringArray(obj: Record<string, unknown>, key: string): string[] | undefined {
  const value = obj[key]
  if (!Array.isArray(value)) return undefined
  return value.filter((item): item is string => typeof item === 'string')
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: buildAgentResponseHeaders(req.headers.get('origin')),
  })
}

export async function POST(req: NextRequest) {
  const headers = buildAgentResponseHeaders(req.headers.get('origin'))

  let rawBody: unknown
  try {
    rawBody = await req.json()
  } catch {
    return jsonRpcError(null, -32700, 'Payload JSON tidak valid.', headers, 400)
  }

  const body = asRecord(rawBody)
  const rpcId: string | number | null =
    typeof body.id === 'string' || typeof body.id === 'number' ? body.id : null

  if (body.jsonrpc !== '2.0' || typeof body.method !== 'string') {
    return jsonRpcError(
      rpcId,
      -32600,
      'Permintaan JSON-RPC 2.0 tidak valid (jsonrpc dan method wajib diisi).',
      headers,
      400
    )
  }

  const rpcReq: McpJsonRpcRequest = {
    jsonrpc: '2.0',
    id: rpcId,
    method: body.method,
    params: asRecord(body.params),
  }

  // Autentikasi baseline untuk seluruh permintaan MCP (read scope)
  const baseAuth = await verifyAgentBearer(req, 'articles:read')
  if (!baseAuth.ok) {
    return jsonRpcError(rpcId, -32001, baseAuth.error, headers, baseAuth.status)
  }

  // Handle MCP lifecycle & discovery methods
  if (rpcReq.method === 'initialize') {
    return jsonRpcResult(
      rpcId,
      {
        protocolVersion: MCP_PROTOCOL_VERSION,
        capabilities: {
          tools: { listChanged: false },
        },
        serverInfo: MCP_SERVER_INFO,
        instructions:
          'Server MCP resmi APLESI (aplesi.my.id). Semua operasi penulisan artikel terkunci sebagai draft untuk tinjauan editor manusia dan wajib memenuhi quality gate AdSense (>= 800 kata, skor >= 80).',
      },
      headers
    )
  }

  if (rpcReq.method === 'notifications/initialized') {
    return new NextResponse(null, { status: 202, headers })
  }

  if (rpcReq.method === 'ping') {
    return jsonRpcResult(rpcId, {}, headers)
  }

  if (rpcReq.method === 'tools/list') {
    const rl = await checkAgentRateLimit(baseAuth.context.keyId, 'read')
    headers['X-RateLimit-Limit'] = String(rl.limit)
    headers['X-RateLimit-Remaining'] = String(rl.remaining)
    if (!rl.allowed) {
      return jsonRpcError(
        rpcId,
        -32029,
        'Batas permintaan baca agen terlampaui. Coba lagi nanti.',
        headers,
        429
      )
    }
    return jsonRpcResult(rpcId, { tools: MCP_TOOLS }, headers)
  }

  if (rpcReq.method === 'tools/call') {
    const params = asRecord(rpcReq.params)
    const toolName = getOptionalString(params, 'name')
    const toolArgs = asRecord(params.arguments)

    if (!toolName || !(toolName in TOOL_ACCESS_POLICY)) {
      return jsonRpcError(
        rpcId,
        -32602,
        `Tool MCP "${toolName || ''}" tidak dikenal.`,
        headers,
        200
      )
    }

    const policy = TOOL_ACCESS_POLICY[toolName]
    const toolAuth = await verifyAgentBearer(req, policy.scope)
    if (!toolAuth.ok) {
      return jsonRpcError(rpcId, -32003, toolAuth.error, headers, toolAuth.status)
    }

    const rateLimit = await checkAgentRateLimit(toolAuth.context.keyId, policy.bucket)
    headers['X-RateLimit-Limit'] = String(rateLimit.limit)
    headers['X-RateLimit-Remaining'] = String(rateLimit.remaining)
    headers['X-RateLimit-Reset'] = String(rateLimit.resetSeconds)

    if (!rateLimit.allowed) {
      const rateLimitMessage =
        policy.bucket === 'media'
          ? 'Batas permintaan media agen (30/jam) telah terlampaui.'
          : policy.bucket === 'write'
            ? 'Batas permintaan tulis agen (20/jam) telah terlampaui.'
            : 'Batas permintaan baca agen (60/menit) telah terlampaui.'
      return jsonRpcError(rpcId, -32029, rateLimitMessage, headers, 429)
    }

    try {
      let output: unknown

      switch (toolName) {
        case 'search_articles':
          output = await agentListArticles({
            q: getOptionalString(toolArgs, 'q'),
            kategori: getOptionalString(toolArgs, 'kategori'),
            limit: getOptionalNumber(toolArgs, 'limit'),
            offset: getOptionalNumber(toolArgs, 'offset'),
          })
          break

        case 'get_article':
          output = await agentGetArticle(getOptionalString(toolArgs, 'slug') || '')
          break

        case 'list_categories':
          output = { categories: agentListCategories() }
          break

        case 'evaluate_article_quality':
          output = agentEvaluateQuality({
            konten: getOptionalString(toolArgs, 'konten') || '',
            keywords: getOptionalStringArray(toolArgs, 'keywords'),
          })
          break

        case 'create_article_draft':
          output = await agentCreateDraft(toolArgs)
          break

        case 'generate_draft_image':
          output = await agentGenerateDraftImage(
            getOptionalString(toolArgs, 'slug') || '',
            getOptionalString(toolArgs, 'prompt')
          )
          break

        case 'upload_draft_image':
          output = await agentUploadDraftImage({
            slug: getOptionalString(toolArgs, 'slug') || '',
            dataUrl: getOptionalString(toolArgs, 'dataUrl'),
            imageUrl: getOptionalString(toolArgs, 'imageUrl'),
          })
          break

        case 'upload_article_media':
          output = await agentUploadArticleMedia({
            dataUrl: getOptionalString(toolArgs, 'dataUrl'),
            imageUrl: getOptionalString(toolArgs, 'imageUrl'),
            label: getOptionalString(toolArgs, 'label'),
          })
          break

        case 'update_article_draft': {
          const slug = getOptionalString(toolArgs, 'slug') || ''
          const { slug: _ignoredSlug, ...restFields } = toolArgs
          output = await agentUpdateDraft(slug, restFields)
          break
        }

        case 'get_gsc_performance': {
          const rawMode = getOptionalString(toolArgs, 'mode')
          const mode: GscQueryMode =
            rawMode === 'top_pages' || rawMode === 'opportunities' ? rawMode : 'top_queries'
          const rawDims = getOptionalStringArray(toolArgs, 'dimensions')
          const validDims: GscDimension[] | undefined = rawDims
            ?.filter((d): d is GscDimension =>
              d === 'query' || d === 'page' || d === 'country' || d === 'device'
            )
          output = await getGscPerformance({
            mode,
            days: getOptionalNumber(toolArgs, 'days'),
            startDate: getOptionalString(toolArgs, 'startDate'),
            endDate: getOptionalString(toolArgs, 'endDate'),
            dimensions: validDims && validDims.length > 0 ? validDims : undefined,
            rowLimit: getOptionalNumber(toolArgs, 'rowLimit'),
            queryFilter: getOptionalString(toolArgs, 'queryFilter'),
            pageFilter: getOptionalString(toolArgs, 'pageFilter'),
          })
          break
        }

        case 'get_ga4_report':
          output = await getGa4Report({
            days: getOptionalNumber(toolArgs, 'days'),
            startDate: getOptionalString(toolArgs, 'startDate'),
            endDate: getOptionalString(toolArgs, 'endDate'),
            limit: getOptionalNumber(toolArgs, 'limit'),
          })
          break

        case 'research_keywords': {
          const seeds = getOptionalStringArray(toolArgs, 'seedKeywords') || []
          output = await researchKeywords({
            seedKeywords: seeds,
            expandPrefixes:
              typeof toolArgs.expandPrefixes === 'boolean' ? toolArgs.expandPrefixes : true,
            includeGoogleAds:
              typeof toolArgs.includeGoogleAds === 'boolean' ? toolArgs.includeGoogleAds : true,
            includeGsc: typeof toolArgs.includeGsc === 'boolean' ? toolArgs.includeGsc : true,
            limit: getOptionalNumber(toolArgs, 'limit'),
          })
          break
        }

        default:
          return jsonRpcError(rpcId, -32602, `Tool "${toolName}" tidak didukung.`, headers)
      }

      return jsonRpcResult(
        rpcId,
        {
          content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
          structuredContent: output,
          isError: false,
        },
        headers
      )
    } catch (err: unknown) {
      if (err instanceof AgentServiceError || err instanceof GoogleSeoError) {
        const payload = {
          error: err.message,
          status: err.status,
          ...(err.details ? { details: err.details } : {}),
        }
        return jsonRpcResult(
          rpcId,
          {
            content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
            structuredContent: payload,
            isError: true,
          },
          headers
        )
      }

      console.error(`[api/agent/mcp] Tool "${toolName}" error:`, err)
      return jsonRpcError(
        rpcId,
        -32603,
        'Terjadi kesalahan internal saat mengeksekusi tool MCP.',
        headers,
        500
      )
    }
  }

  return jsonRpcError(
    rpcId,
    -32601,
    `Method JSON-RPC "${rpcReq.method}" tidak ditemukan.`,
    headers,
    200
  )
}
