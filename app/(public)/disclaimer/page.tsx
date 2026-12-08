import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Disclaimer — APLESI',
  description:
    'Penyangkalan (Disclaimer), batasan tanggung jawab teknis, dan kebijakan koreksi konten di APLESI — Asosiasi Pembudidaya Ikan Seluruh Indonesia (https://aplesi.my.id).',
  alternates: { canonical: 'https://aplesi.my.id/disclaimer' },
}

export default function DisclaimerPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <h1 className="text-3xl sm:text-4xl font-black text-gray-900 mb-8">Disclaimer</h1>

      <div className="prose max-w-none">
        <p className="text-sm text-gray-500">
          Terakhir diperbarui: 8 Desember 2026
        </p>

        <p>
          Dokumen penafian ini berlaku untuk seluruh halaman dan materi edukasi pada situs <strong>APLESI — Asosiasi Pembudidaya Ikan Seluruh Indonesia</strong> (<code>https://aplesi.my.id</code>). Apabila Anda memerlukan informasi lebih lanjut atau ingin mengajukan koreksi teknis, silakan hubungi tim redaksi melalui halaman <Link href="/kontak">Kontak</Link> atau email <a href="mailto:admin@aplesi.my.id">admin@aplesi.my.id</a>.
        </p>

        <h2>1. Sifat Informasi &amp; Batasan Tanggung Jawab Teknis</h2>
        <p>
          Semua panduan budidaya, perhitungan FCR/BEP, formulasi pakan, dan rekomendasi penanganan penyakit ikan di situs ini diterbitkan dengan itikad baik semata-mata untuk tujuan edukasi dan informasi umum akuakultur. Kondisi aktual di setiap lokasi budidaya sangat dipengaruhi oleh faktor kualitas sumber air, cuaca, genetika benih, kepadatan tebar, dan manajemen harian kolam.
        </p>
        <p>
          Oleh karena itu, Asosiasi Pembudidaya Ikan Seluruh Indonesia (APLESI) tidak menjamin hasil panen atau keuntungan finansial yang identik bagi setiap pembudidaya. Untuk kasus wabah penyakit berat atau penggunaan obat ikan terdaftar, kami menganjurkan konsultasi langsung dengan penyuluh perikanan setempat, dokter hewan akuatik, atau laboratorium kesehatan ikan Dinas Perikanan daerah Anda.
        </p>
        <p>
          Segala keputusan operasional maupun investasi yang Anda ambil berdasarkan informasi dari situs ini sepenuhnya menjadi tanggung jawab Anda sendiri. APLESI tidak bertanggung jawab atas kerugian langsung maupun tidak langsung yang timbul dari penerapan informasi di lapangan.
        </p>

        <h2>2. Transparansi Editorial &amp; Kebijakan Koreksi</h2>
        <p>
          Seluruh panduan yang tayang di APLESI ditinjau oleh tim editor kami (<strong>Andi, Bujang, dan Dian</strong>) dengan mengacu pada prinsip Cara Budidaya Ikan yang Baik (CBIB) dan standar perikanan yang berlaku. Jika Anda menemukan kesalahan angka, perubahan regulasi/SNI, atau informasi yang perlu diperbarui, silakan laporkan ke <a href="mailto:admin@aplesi.my.id">admin@aplesi.my.id</a>. Tim redaksi akan memverifikasi dan memperbarui artikel terkait secepat mungkin.
        </p>

        <h2>3. Tautan Eksternal &amp; Afiliasi</h2>
        <p>
          Dari situs web kami, Anda mungkin menemukan tautan menuju situs rujukan eksternal atau mitra penyedia peralatan budidaya. Meski kami berupaya hanya merujuk sumber yang bermanfaat dan relevan, kami tidak memiliki kendali atas konten, harga, maupun kebijakan situs pihak ketiga tersebut.
        </p>

        <h2>4. Persetujuan &amp; Pembaruan</h2>
        <p>
          Dengan mengakses dan menggunakan situs <strong>aplesi.my.id</strong>, Anda menyetujui ketentuan dalam Disclaimer ini serta <Link href="/privacy-policy">Kebijakan Privasi</Link> kami. Perubahan atas dokumen ini akan diumumkan secara jelas melalui pembaruan tanggal di halaman ini.
        </p>
      </div>
    </div>
  )
}
