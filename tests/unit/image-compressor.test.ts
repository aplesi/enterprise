import { describe, it, expect } from 'vitest'
import { optimizeImageForWeb } from '../../lib/image/compressor'

describe('Image Compressor Module (Cloudflare Workers Zero-Sharp Pass-Through)', () => {
  it('mendeteksi format JPEG dari magic bytes tanpa dependensi native sharp', async () => {
    const fakeJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46])
    const result = await optimizeImageForWeb(fakeJpeg)

    expect(result.ext).toBe('jpg')
    expect(result.mimeType).toBe('image/jpeg')
    expect(result.optimized).toBe(false)
    expect(result.sizeBefore).toBe(fakeJpeg.length)
    expect(result.sizeAfter).toBe(fakeJpeg.length)
    expect(result.buffer).toEqual(fakeJpeg)
  })

  it('mendeteksi format PNG dari magic bytes secara akurat', async () => {
    const fakePng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00])
    const result = await optimizeImageForWeb(fakePng)

    expect(result.ext).toBe('png')
    expect(result.mimeType).toBe('image/png')
    expect(result.sizeAfter).toBe(fakePng.length)
  })

  it('mendeteksi format WebP dari magic bytes RIFF....WEBP secara akurat', async () => {
    const fakeWebp = Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ', 'latin1')
    const result = await optimizeImageForWeb(fakeWebp)

    expect(result.ext).toBe('webp')
    expect(result.mimeType).toBe('image/webp')
    expect(result.sizeAfter).toBe(fakeWebp.length)
  })

  it('melakukan fallback aman ke jpg saat magic bytes tidak dikenali tanpa crash', async () => {
    const unknownBuffer = Buffer.from('DATA_TIDAK_DIKENALI_1234567890')
    const result = await optimizeImageForWeb(unknownBuffer)

    expect(result.ext).toBe('jpg')
    expect(result.mimeType).toBe('image/jpeg')
    expect(result.optimized).toBe(false)
    expect(result.savingsPercent).toBe(0)
    expect(result.buffer).toEqual(unknownBuffer)
  })

  it('harus throw error jika buffer input kosong (0 bytes)', async () => {
    const emptyBuffer = Buffer.alloc(0)
    await expect(optimizeImageForWeb(emptyBuffer)).rejects.toThrow('Buffer gambar kosong (0 bytes)')
  })
})
