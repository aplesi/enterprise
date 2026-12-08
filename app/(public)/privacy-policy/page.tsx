import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Kebijakan Privasi — APLESI',
  description:
    'Kebijakan privasi, penggunaan cookie, periklanan Google AdSense, serta perlindungan data pribadi pengunjung di APLESI (https://aplesi.my.id).',
  alternates: { canonical: 'https://aplesi.my.id/privacy-policy' },
}

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <h1 className="text-3xl sm:text-4xl font-black text-gray-900 mb-8">Kebijakan Privasi (Privacy Policy)</h1>

      <div className="prose max-w-none">
        <p className="text-sm text-gray-500">
          Terakhir diperbarui: 8 Desember 2026
        </p>

        <p>
          Selamat datang di <strong>APLESI — Asosiasi Pembudidaya Ikan Seluruh Indonesia</strong> (<code>https://aplesi.my.id</code>). Privasi pengunjung adalah prioritas kami. Dokumen ini menjelaskan jenis informasi yang dikumpulkan saat Anda mengakses situs kami, bagaimana informasi tersebut digunakan, serta hak Anda terkait data pribadi sesuai dengan prinsip perlindungan data pribadi di Indonesia (<strong>UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi / UU PDP</strong>).
        </p>

        <h2>1. Informasi yang Kami Kumpulkan</h2>
        <ul>
          <li><strong>Data Teknis &amp; Log Server:</strong> Seperti situs web pada umumnya, infrastruktur server dan CDN kami mencatat informasi teknis standar seperti alamat IP (anonim/terbatas), jenis browser, perangkat, halaman yang dikunjungi, halaman perujuk, serta cap waktu akses untuk keamanan sistem dan analitik performa situs.</li>
          <li><strong>Data yang Anda Berikan Secara Sukarela:</strong> Apabila Anda menghubungi redaksi melalui email (<code>admin@aplesi.my.id</code>) atau mendaftar buletin edukasi, kami hanya menggunakan alamat email dan isi pesan Anda untuk menanggapi pertanyaan, koreksi artikel, atau pengiriman informasi yang Anda minta.</li>
        </ul>

        <h2>2. Penggunaan Cookie &amp; Teknologi Serupa</h2>
        <p>
          Situs kami menggunakan cookie dan teknologi penyimpanan browser untuk menyimpan preferensi tampilan, menjaga keamanan akses, mengukur kinerja halaman, serta mendukung layanan analitik dan periklanan yang relevan bagi pengunjung. Anda dapat menonaktifkan atau menghapus cookie kapan saja melalui pengaturan browser Anda.
        </p>

        <h2>3. Periklanan Pihak Ketiga &amp; Google AdSense</h2>
        <p>
          APLESI bermitra dengan vendor periklanan pihak ketiga, termasuk <strong>Google AdSense</strong>, untuk menayangkan iklan yang relevan dan membantu menjaga akses materi edukasi tetap gratis bagi pembudidaya.
        </p>
        <ul>
          <li>Google dan mitra periklanannya menggunakan cookie untuk menayangkan iklan berdasarkan kunjungan Anda sebelumnya ke situs ini maupun situs lain di internet.</li>
          <li>Penggunaan cookie periklanan memungkinkan Google dan mitranya menayangkan iklan yang disesuaikan dengan minat Anda.</li>
          <li>Anda dapat memilih keluar (<em>opt-out</em>) dari iklan yang dipersonalisasi kapan saja melalui halaman{' '}
            <a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer">
              Google Ad Settings (adssettings.google.com)
            </a>{' '}
            atau meninjau kebijakan teknologi periklanan Google di{' '}
            <a href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener noreferrer">
              policies.google.com/technologies/ads
            </a>.
          </li>
          <li>Anda juga dapat mengelola preferensi iklan dari jaringan pihak ketiga lainnya melalui{' '}
            <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer">
              aboutads.info/choices
            </a>.
          </li>
        </ul>
        <p>
          APLESI tidak memiliki akses atau kendali langsung atas cookie yang ditempatkan oleh pengiklan pihak ketiga. Kami menyarankan Anda meninjau kebijakan privasi masing-masing layanan pihak ketiga tersebut.
        </p>

        <h2>4. Transparansi Tautan Afiliasi &amp; Konten Editorial</h2>
        <p>
          Sebagian halaman atau tautan keluar pada situs ini (termasuk tautan rujukan produk melalui jalur <code>/go/</code> bila diaktifkan) dapat merupakan tautan afiliasi yang memberikan komisi kecil kepada pengelola situs tanpa menambah biaya bagi pembeli. Rekomendasi teknis dan ulasan budidaya disusun secara independen oleh tim redaksi APLESI (<strong>Andi, Bujang, dan Dian</strong>) sesuai standar <Link href="/tentang-kami">Pedoman Editorial</Link> kami.
        </p>

        <h2>5. Hak Subjek Data (UU PDP Indonesia)</h2>
        <p>
          Sesuai ketentuan UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi, Anda berhak untuk:
        </p>
        <ul>
          <li>Meminta informasi mengenai data pribadi yang Anda kirimkan kepada kami (misalnya melalui korespondensi email).</li>
          <li>Meminta perbaikan, pembaruan, atau penghapusan data pribadi Anda dari arsip komunikasi kami.</li>
          <li>Menarik persetujuan komunikasi atau berlangganan informasi kapan saja.</li>
        </ul>

        <h2>6. Kebijakan Koreksi &amp; Hubungi Kami</h2>
        <p>
          Jika Anda memiliki pertanyaan mengenai Kebijakan Privasi ini, ingin mengajukan permintaan terkait data pribadi, atau melaporkan kekeliruan teknis pada konten situs, silakan hubungi tim redaksi Asosiasi Pembudidaya Ikan Seluruh Indonesia (APLESI) melalui email{' '}
          <a href="mailto:admin@aplesi.my.id">admin@aplesi.my.id</a> atau halaman <Link href="/kontak">Kontak</Link>.
        </p>
      </div>
    </div>
  )
}
