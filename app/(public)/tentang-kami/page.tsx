import type { Metadata } from 'next'
import Link from 'next/link'
import { ShieldCheck, BookOpenCheck, Users, Mail, CheckCircle2 } from 'lucide-react'
import { PENULIS_LIST } from '@/config/penulis'

export const metadata: Metadata = {
  title: 'Tentang Kami — APLESI',
  description:
    'Mengenal Asosiasi Pembudidaya Ikan Seluruh Indonesia (APLESI), tim redaksi manusia (Andi, Bujang, Dian), serta pedoman editorial dan verifikasi fakta kami.',
  alternates: { canonical: 'https://aplesi.my.id/tentang-kami' },
}

export default function TentangKamiPage() {
  const editorManusia = PENULIS_LIST.filter((p) => p.tipe === 'Person')

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <h1 className="text-3xl sm:text-4xl font-black text-gray-900 mb-6">Tentang Kami</h1>

      <div className="prose max-w-none">
        <p className="text-lg text-gray-700 leading-relaxed mb-8">
          <strong>APLESI (Asosiasi Pembudidaya Ikan Seluruh Indonesia)</strong> adalah portal edukasi, informasi teknis, dan referensi praktik terbaik budidaya ikan air tawar serta krustasea bagi pembudidaya di seluruh Indonesia.
        </p>

        <h2>Visi &amp; Misi</h2>
        <p>
          Kami bertujuan menjadi rujukan tepercaya bagi pembudidaya ikan di Indonesia untuk mencapai kemandirian produksi, efisiensi pakan, dan hasil panen optimal melalui penerapan <em>Cara Budidaya Ikan yang Baik</em> (CBIB).
        </p>
        <ul>
          <li><strong>Edukasi Berkelanjutan:</strong> Menyajikan panduan teknis terstruktur dari persiapan kolam, pembenihan, pembesaran, hingga panen dan pascapanen.</li>
          <li><strong>Inovasi &amp; Efisiensi:</strong> Mendorong penerapan sistem bioflok, manajemen kualitas air terukur (pH, DO, amonia, nitrit), serta formulasi pakan alternatif yang ekonomis.</li>
          <li><strong>Pemberdayaan Pembudidaya:</strong> Membantu peternak menekan angka FCR (<em>Feed Conversion Ratio</em>), menurunkan mortalitas benih, dan menyusun perhitungan usaha (BEP) yang realistis.</li>
        </ul>

        <h2>Tim Redaksi &amp; Editor Teknis</h2>
        <p>
          Seluruh artikel panduan di APLESI disusun, disunting, dan ditinjau oleh tim editor dan praktisi budidaya kami sebelum dipublikasikan:
        </p>
      </div>

      <div className="mt-6 mb-10 grid grid-cols-1 md:grid-cols-3 gap-5">
        {editorManusia.map((editor) => (
          <div key={editor.slug} className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm flex flex-col justify-between">
            <div>
              <div className="w-11 h-11 rounded-full bg-green-100 text-green-800 font-bold text-lg flex items-center justify-center mb-3">
                {editor.nama.charAt(0)}
              </div>
              <h3 className="text-base font-bold text-gray-900">{editor.nama}</h3>
              <p className="text-xs font-semibold text-green-700 mt-0.5 mb-2">{editor.spesialisasi}</p>
              <p className="text-sm text-gray-600 leading-relaxed">{editor.bio}</p>
            </div>
            <div className="mt-4 pt-3 border-t border-gray-100">
              <Link
                href={`/penulis/${editor.slug}`}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                Lihat profil &amp; artikel {editor.nama} →
              </Link>
            </div>
          </div>
        ))}
      </div>

      <div className="prose max-w-none">
        <h2>Pedoman Editorial &amp; Verifikasi Fakta</h2>
        <p>
          Untuk menjaga kualitas dan keandalan informasi teknis di <strong>aplesi.my.id</strong>, setiap panduan melewati standar editorial berikut:
        </p>
      </div>

      <div className="mt-4 mb-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
          <BookOpenCheck className="h-5 w-5 text-blue-600 mb-2.5" />
          <h3 className="text-sm font-bold text-gray-900 mb-1">Rujukan Standar SNI &amp; KKP</h3>
          <p className="text-xs text-gray-600 leading-relaxed">
            Parameter kualitas air, kepadatan tebar, dan nutrisi pakan merujuk pada pedoman CBIB, SNI akuakultur, serta pengalaman praktik kolam rakyat.
          </p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
          <ShieldCheck className="h-5 w-5 text-blue-600 mb-2.5" />
          <h3 className="text-sm font-bold text-gray-900 mb-1">Verifikasi Editor Manusia</h3>
          <p className="text-xs text-gray-600 leading-relaxed">
            Setiap naskah—termasuk draf yang dibantu perangkat penulisan—ditinjau ulang oleh editor manusia untuk mengecek hitungan FCR/BEP, dosis, dan akurasi biologis sebelum terbit.
          </p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
          <CheckCircle2 className="h-5 w-5 text-blue-600 mb-2.5" />
          <h3 className="text-sm font-bold text-gray-900 mb-1">Kebijakan Koreksi Terbuka</h3>
          <p className="text-xs text-gray-600 leading-relaxed">
            Pembaca dapat melaporkan kekeliruan teknis melalui email redaksi. Artikel yang diperbarui akan menampilkan tanggal pembaruan terbaru secara transparan.
          </p>
        </div>
      </div>

      <div className="prose max-w-none">
        <p>
          Informasi mengenai batasan tanggung jawab teknis dapat dibaca di halaman <Link href="/disclaimer">Disclaimer</Link>, serta kebijakan pengelolaan data pengunjung dan periklanan di halaman <Link href="/privacy-policy">Kebijakan Privasi</Link>.
        </p>

        <h2>Kontak Redaksi Resmi</h2>
        <p>
          Untuk pertanyaan teknis, usulan koreksi data, atau kerja sama edukasi perikanan, silakan hubungi meja redaksi Asosiasi Pembudidaya Ikan Seluruh Indonesia (APLESI):
        </p>
      </div>

      <div className="mt-4 bg-white border border-gray-200 rounded-xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Mail className="h-5 w-5 text-blue-600 shrink-0" />
          <div>
            <div className="text-sm font-semibold text-gray-900">Email Redaksi &amp; Administrasi APLESI</div>
            <a href="mailto:admin@aplesi.my.id" className="text-sm text-blue-600 hover:underline">
              admin@aplesi.my.id
            </a>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-gray-400 hidden sm:block" />
          <Link
            href="/kontak"
            className="inline-flex items-center justify-center rounded-lg border border-gray-300 bg-gray-50 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-100 transition-colors"
          >
            Lihat Halaman Kontak
          </Link>
        </div>
      </div>
    </div>
  )
}
