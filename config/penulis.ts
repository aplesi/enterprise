// config/penulis.ts
// Sumber kebenaran tunggal untuk profil editor & praktisi APLESI
// (Asosiasi Pembudidaya Ikan Seluruh Indonesia)

export interface PenulisProfile {
  slug: string
  nama: string
  tipe: 'Person' | 'Organization'
  peran: string
  spesialisasi: string
  bio: string
  kredensial: string[]
}

export const PENULIS_LIST: PenulisProfile[] = [
  {
    slug: 'andi',
    nama: 'Andi',
    tipe: 'Person',
    peran: 'Editor Senior & Praktisi Pembenihan Air Tawar — APLESI',
    spesialisasi: 'Pembenihan Lele, Nila, Patin, Gurame & Gabus',
    bio: 'Andi adalah editor senior dan praktisi pembenihan ikan air tawar di Asosiasi Pembudidaya Ikan Seluruh Indonesia (APLESI). Berpengalaman mendampingi unit pembenihan rakyat (UPR) dalam seleksi indukan matang gonad, pemijahan alami maupun buatan, hingga perawatan larva dan pendederan sesuai standar CBIB.',
    kredensial: [
      'Editor Senior — Asosiasi Pembudidaya Ikan Seluruh Indonesia (APLESI)',
      'Fokus teknis: seleksi indukan, pemijahan, pendederan, dan manajemen kolam rakyat',
      'Menyusun panduan operasional berdasarkan praktik lapangan dan acuan SNI/KKP',
    ],
  },
  {
    slug: 'bujang',
    nama: 'Bujang',
    tipe: 'Person',
    peran: 'Editor Teknis Nutrisi Pakan, Bioflok & Kesehatan Ikan — APLESI',
    spesialisasi: 'Formulasi Pakan, Efisiensi FCR, Bioflok & Penyakit Ikan',
    bio: 'Bujang adalah editor teknis sekaligus praktisi nutrisi pakan dan kualitas air di Asosiasi Pembudidaya Ikan Seluruh Indonesia (APLESI). Ia berfokus pada efisiensi rasio konversi pakan (FCR), penerapan sistem bioflok terukur, pengelolaan parameter air (pH, DO, amonia), serta pencegahan penyakit bakterial dan parasit pada ikan air tawar.',
    kredensial: [
      'Editor Teknis Nutrisi & Kualitas Air — Asosiasi Pembudidaya Ikan Seluruh Indonesia (APLESI)',
      'Fokus teknis: formulasi pakan hemat biaya, sistem bioflok, dan pengendalian penyakit ikan',
      'Meninjau akurasi dosis, parameter kualitas air, dan kepatuhan pedoman CBIB',
    ],
  },
  {
    slug: 'dian',
    nama: 'Dian',
    tipe: 'Person',
    peran: 'Editor Agribisnis Perikanan, Pascapanen & Budidaya Udang/Lobster — APLESI',
    spesialisasi: 'Analisa Usaha (BEP), Panen, Grading & Budidaya Krustasea',
    bio: 'Dian adalah editor agribisnis dan spesialis pascapanen di Asosiasi Pembudidaya Ikan Seluruh Indonesia (APLESI). Ia menyusun panduan analisa kelayakan usaha (BEP), SOP panen dan grading untuk menekan penyusutan bobot, penanganan rantai dingin, serta teknis pembenihan dan pengemasan udang serta lobster air tawar.',
    kredensial: [
      'Editor Agribisnis & Pascapanen — Asosiasi Pembudidaya Ikan Seluruh Indonesia (APLESI)',
      'Fokus teknis: kalkulasi BEP/ROI budidaya, SOP panen & grading, dan krustasea air tawar',
      'Meninjau konsistensi perhitungan ekonomi dan standar mutu pascapanen',
    ],
  },
  {
    slug: 'tim-redaksi-aplesi',
    nama: 'Tim Redaksi APLESI',
    tipe: 'Organization',
    peran: 'Meja Redaksi — Asosiasi Pembudidaya Ikan Seluruh Indonesia (APLESI)',
    spesialisasi: 'Kurasi Editorial & Pembaruan Standar CBIB',
    bio: 'Tim Redaksi APLESI terdiri dari editor dan praktisi lapangan Asosiasi Pembudidaya Ikan Seluruh Indonesia (Andi, Bujang, dan Dian) yang menyusun, meninjau, dan memperbarui panduan teknis budidaya ikan air tawar secara berkala agar akurat dan aplikatif bagi pembudidaya di Indonesia.',
    kredensial: [
      'Meja redaksi resmi Asosiasi Pembudidaya Ikan Seluruh Indonesia (APLESI)',
      'Setiap artikel ditinjau lintas peran oleh editor teknis dan praktisi lapangan',
      'Terbuka terhadap koreksi data dan pembaruan standar perikanan terbaru',
    ],
  },
]

export const PENULIS_BY_SLUG: Record<string, PenulisProfile> = Object.fromEntries(
  PENULIS_LIST.map((p) => [p.slug, p])
)

export function slugifyPenulis(nama: string): string {
  return (nama || 'tim-redaksi-aplesi')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
}

export function getPenulisProfileByNama(nama: string): PenulisProfile {
  const slug = slugifyPenulis(nama)
  return PENULIS_BY_SLUG[slug] || PENULIS_BY_SLUG['tim-redaksi-aplesi']
}
