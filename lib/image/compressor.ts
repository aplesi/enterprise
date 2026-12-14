// lib/image/compressor.ts
// Modul validasi & deteksi format gambar ringan tanpa dependensi native (`sharp` dihapus
// karena tidak berjalan di Cloudflare Workers; optimasi WebP/AVIF & resize `w_1200,c_limit`
// ditangani otomatis di edge oleh CDN Cloudinary melalui `toOptimizedCloudinaryUrl`).

export interface OptimizeImageOptions {
  maxWidth?: number
  maxHeight?: number
  quality?: number
  effort?: number
  lossless?: boolean
  fit?: 'contain' | 'cover' | 'fill' | 'inside' | 'outside'
  withoutEnlargement?: boolean
}

export interface OptimizedImageResult {
  buffer: Buffer
  ext: 'webp' | 'jpg' | 'png'
  mimeType: 'image/webp' | 'image/jpeg' | 'image/png'
  width?: number
  height?: number
  sizeBefore: number
  sizeAfter: number
  savingsPercent: number
  optimized: boolean
}

/**
 * Mendeteksi format gambar dari magic bytes buffer secara deterministik.
 */
function detectImageFormat(buffer: Buffer): {
  ext: 'webp' | 'jpg' | 'png'
  mime: 'image/webp' | 'image/jpeg' | 'image/png'
} {
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { ext: 'png', mime: 'image/png' }
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' }
  }
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return { ext: 'webp', mime: 'image/webp' }
  }
  return { ext: 'jpg', mime: 'image/jpeg' }
}

/**
 * Menyiapkan buffer gambar untuk diunggah ke Cloudinary tanpa membebani CPU/memori Worker.
 * Cloudinary CDN secara otomatis menerapkan `f_auto,q_auto,w_1200,c_limit` pada delivery.
 */
export async function optimizeImageForWeb(
  input: ArrayBuffer | Buffer | Uint8Array,
  _options: OptimizeImageOptions = {}
): Promise<OptimizedImageResult> {
  const rawBuffer = Buffer.isBuffer(input)
    ? input
    : input instanceof ArrayBuffer
      ? Buffer.from(input)
      : Buffer.from(input.buffer, input.byteOffset, input.byteLength)

  const sizeBefore = rawBuffer.length

  if (sizeBefore === 0) {
    throw new Error('Buffer gambar kosong (0 bytes)')
  }

  const detected = detectImageFormat(rawBuffer)

  return {
    buffer: rawBuffer,
    ext: detected.ext,
    mimeType: detected.mime,
    sizeBefore,
    sizeAfter: sizeBefore,
    savingsPercent: 0,
    optimized: false,
  }
}
