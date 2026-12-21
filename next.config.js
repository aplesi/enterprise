import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare'

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // OpenNext Cloudflare adapter mendukung image optimization via binding
    // "IMAGES" di wrangler.jsonc -- tapi untuk sekarang tetap unoptimized:true
    // (konsisten dengan setup lama, bisa dievaluasi terpisah nanti)
    unoptimized: true,
    remotePatterns: [
      { protocol: 'https', hostname: '**.cloudflare.com' },
      { protocol: 'https', hostname: '**.aplesi.my.id' },
      { protocol: 'https', hostname: 'picsum.photos' },
      { protocol: 'https', hostname: 'res.cloudinary.com' },
    ],
  },

  trailingSlash: false,

  env: {
    SITE_NAME: 'Aplesi',
    SITE_URL: 'https://aplesi.my.id',
    SITE_DESCRIPTION: 'Portal Budidaya Lele Terlengkap di Indonesia',
  },

  async headers() {
    const publicHtmlCache = [
      {
        key: 'Cache-Control',
        value: 'public, max-age=600, s-maxage=600, stale-while-revalidate=3600',
      },
    ]
    const publicXmlCache = [
      {
        key: 'Cache-Control',
        value: 'public, max-age=600, s-maxage=3600, stale-while-revalidate=86400',
      },
    ]
    const privateNoStore = [
      {
        key: 'Cache-Control',
        value: 'private, no-store, max-age=0',
      },
    ]

    return [
      // Rute privat, autentikasi, API, pencarian, & affiliate redirect: WAJIB tidak di-cache
      { source: '/admin/:path*', headers: privateNoStore },
      { source: '/api/:path*', headers: privateNoStore },
      { source: '/cari', headers: privateNoStore },
      { source: '/go/:path*', headers: privateNoStore },
      // Sitemap & RSS publik: aman di-cache di Cloudflare Edge
      { source: '/sitemap.xml', headers: publicXmlCache },
      { source: '/rss.xml', headers: publicXmlCache },
      // Halaman HTML publik terindeks Google: aktifkan tiered cache & request collapsing
      { source: '/', headers: publicHtmlCache },
      { source: '/artikel', headers: publicHtmlCache },
      { source: '/artikel/:slug', headers: publicHtmlCache },
      { source: '/kategori/:slug', headers: publicHtmlCache },
      { source: '/penulis/:nama', headers: publicHtmlCache },
      { source: '/tentang-kami', headers: publicHtmlCache },
      { source: '/kontak', headers: publicHtmlCache },
      { source: '/privacy-policy', headers: publicHtmlCache },
      { source: '/disclaimer', headers: publicHtmlCache },
    ]
  },

  async redirects() {
    return [
      {
        source: '/:year(\\d{4})/:month(\\d{2})/:slug([a-zA-Z0-9_-]+).html',
        destination: '/artikel/:slug',
        permanent: true,
      },
      {
        source: '/:slug([a-zA-Z0-9_-]+).html',
        destination: '/artikel/:slug',
        permanent: true,
      },
      {
        source: '/search/label/:label*',
        destination: '/artikel',
        permanent: true,
      },
      {
        source: '/feeds/posts/default',
        destination: '/rss.xml',
        permanent: true,
      },
      // Redirect defensif untuk URL gambar Cloudinary ber-prefix ganda yang pernah terekam Googlebot
      {
        source: '/https\\:/res.cloudinary.com/:path*',
        destination: 'https://res.cloudinary.com/:path*',
        permanent: true,
      },
    ]
  },
}

// Mengaktifkan akses ke Cloudflare bindings (KV, D1, dll) versi lokal saat
// `next dev` -- pengganti setupDevPlatform() dari @cloudflare/next-on-pages lama.
// Sengaja dibungkus kondisi (konsisten dengan pola lama) supaya `next build`
// di CI/production tidak ikut spin up Miniflare yang tidak perlu.
if (process.env.NODE_ENV !== 'production') {
  initOpenNextCloudflareForDev()
}

export default nextConfig
