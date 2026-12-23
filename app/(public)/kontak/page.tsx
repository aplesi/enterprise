import type { Metadata } from 'next'
import Link from 'next/link'
import { Mail, Clock, BookOpen, ShieldCheck, Users } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Kontak Redaksi — APLESI',
  description:
    'Hubungi meja redaksi Asosiasi Pembudidaya Ikan Seluruh Indonesia (APLESI) untuk pertanyaan budidaya, koreksi data teknis, atau kerja sama edukasi.',
  alternates: { canonical: 'https://aplesi.my.id/kontak' },
}

export default function KontakPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <h1 className="text-3xl sm:text-4xl font-black text-gray-900 mb-6">Hubungi Redaksi APLESI</h1>

      <div className="prose max-w-none mb-10">
        <p className="text-lg text-gray-700 leading-relaxed">
          Apakah Anda memiliki pertanyaan seputar budidaya ikan air tawar, ingin mengajukan koreksi teknis pada artikel, menjalin kerja sama edukasi, atau melaporkan kendala pada situs <strong>Asosiasi Pembudidaya Ikan Seluruh Indonesia (APLESI)</strong>? Meja redaksi kami siap membantu Anda.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <Mail className="h-6 w-6 text-blue-600 mb-3" />
          <h2 className="text-lg font-bold text-gray-900 mb-2">Email Resmi Redaksi</h2>
          <p className="text-sm text-gray-600 mb-4 leading-relaxed">
            Untuk pertanyaan umum, masukan materi edukasi, permintaan koreksi data teknis, hak data pribadi (UU PDP), serta kerja sama publikasi.
          </p>
          <a
            href="mailto:admin@aplesi.my.id"
            className="text-blue-600 font-semibold hover:underline"
          >
            admin@aplesi.my.id
          </a>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <Clock className="h-6 w-6 text-blue-600 mb-3" />
          <h2 className="text-lg font-bold text-gray-900 mb-2">Jam Operasional Redaksi</h2>
          <p className="text-sm text-gray-600 mb-4 leading-relaxed">
            Pesan yang masuk melalui email ditinjau dan dibalas oleh tim editor (Andi, Bujang, dan Dian) pada hari kerja berikut:
          </p>
          <span className="text-gray-900 font-semibold text-sm">
            Senin – Jumat (08:00 – 16:00 WIB)
          </span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <ShieldCheck className="h-6 w-6 text-accent mb-3" aria-hidden="true" />
          <h2 className="text-base font-bold text-gray-900 mb-2">Kebijakan Koreksi Konten Teknis</h2>
          <p className="text-sm text-gray-600 leading-relaxed">
            Menemukan kekeliruan rumus FCR/BEP, parameter kualitas air, atau rujukan SNI/KKP pada artikel kami? Kirimkan URL artikel beserta catatan perbaikannya ke <strong>admin@aplesi.my.id</strong> dengan subjek <em>[Koreksi Artikel]</em>. Redaksi akan memverifikasi dan menindaklanjuti dalam 2–3 hari kerja.
          </p>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <Users className="h-6 w-6 text-accent mb-3" aria-hidden="true" />
          <h2 className="text-base font-bold text-gray-900 mb-2">Tim Redaksi APLESI</h2>
          <p className="text-sm text-gray-600 leading-relaxed mb-3">
            Dikelola oleh meja redaksi <strong>Asosiasi Pembudidaya Ikan Seluruh Indonesia (APLESI)</strong> — portal edukasi akuakultur di Indonesia.
          </p>
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <Link href="/penulis/andi" prefetch={false} className="px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-[#0e7490] hover:bg-sky-100 transition-colors">
              Andi (Pembenihan)
            </Link>
            <Link href="/penulis/bujang" prefetch={false} className="px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-[#0e7490] hover:bg-sky-100 transition-colors">
              Bujang (Pakan &amp; Bioflok)
            </Link>
            <Link href="/penulis/dian" prefetch={false} className="px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-[#0e7490] hover:bg-sky-100 transition-colors">
              Dian (Agribisnis &amp; Panen)
            </Link>
          </div>
        </div>
      </div>

      <div className="mt-8 bg-gray-50 border border-gray-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <BookOpen className="h-5 w-5 text-blue-600 mt-0.5 shrink-0" />
          <div>
            <h3 className="text-base font-bold text-gray-900">Mencari Panduan Budidaya?</h3>
            <p className="text-sm text-gray-600 mt-1">
              Temukan panduan teknis budidaya lele, nila, patin, gurame, udang, dan lobster air tawar secara gratis.
            </p>
          </div>
        </div>
        <Link
          href="/artikel"
          className="shrink-0 inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
        >
          Buka Daftar Artikel
        </Link>
      </div>
    </div>
  )
}
