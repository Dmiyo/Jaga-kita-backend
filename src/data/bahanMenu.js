// TKPI 2017, per 100 g bagian dapat dimakan (BDD), bahan mentah/segar.
// Kemenkes RI: https://repository.kemkes.go.id/book/777
// Salinan tabel yang digunakan: https://github.com/NauliaSahya/DB_TKPI/blob/tpkidb/Tabel%20Komposisi%20Pangan%20Indonesia%202017%202.pdf
// Harga per kg bahan dibeli adalah contoh yang dapat diubah pengguna.
export const bahan = {
  beras: { nama: 'Beras', kode: 'AR001', bdd: 100, energi: 357, protein: 8.4, besi: 1.8, kalsium: 147, harga: 15000 },
  telur: { nama: 'Telur ayam', kode: 'HR002', bdd: 89, energi: 154, protein: 12.4, besi: 3, kalsium: 86, harga: 30000 },
  ayam: { nama: 'Daging ayam', kode: 'FR005', bdd: 58, energi: 298, protein: 18.2, besi: 1.5, kalsium: 14, harga: 40000 },
  tempe: { nama: 'Tempe', kode: 'CP077', bdd: 100, energi: 201, protein: 20.8, besi: 4, kalsium: 155, harga: 18000 },
  tahu: { nama: 'Tahu', kode: 'CP061', bdd: 100, energi: 80, protein: 10.9, besi: 3.4, kalsium: 223, harga: 18000 },
  bayam: { nama: 'Bayam', kode: 'DR008', bdd: 71, energi: 16, protein: 0.9, besi: 3.5, kalsium: 166, harga: 12000 },
  wortel: { nama: 'Wortel', kode: 'DR166', bdd: 80, energi: 36, protein: 1, besi: 1, kalsium: 45, harga: 16000 },
  pisang: { nama: 'Pisang ambon', kode: 'ER074', bdd: 75, energi: 108, protein: 1, besi: 0.2, kalsium: 20, harga: 20000 },
  minyak: { nama: 'Minyak sawit', kode: 'KR012', bdd: 100, energi: 884, protein: 0, besi: 0, kalsium: 0, harga: 20000 },
  bawang: { nama: 'Bawang merah', kode: 'NR007', bdd: 90, energi: 46, protein: 1.5, besi: 0.8, kalsium: 36, harga: 40000 },
  putih: { nama: 'Bawang putih', kode: 'NR008', bdd: 88, energi: 112, protein: 4.5, besi: 1, kalsium: 42, harga: 40000 },
  kembung: { nama: 'Ikan kembung', kode: 'GR050', bdd: 80, energi: 125, protein: 21.3, besi: 0.8, kalsium: 136, harga: 45000 },
  ubi: { nama: 'Ubi kuning', kode: 'BR028', bdd: 85, energi: 119, protein: 0.5, besi: 0.4, kalsium: 30, harga: 12000 },
  jagung: { nama: 'Jagung pipil kering', kode: 'AR016', bdd: 100, energi: 366, protein: 9.8, besi: 2.3, kalsium: 30, harga: 18000 },
  kangkung: { nama: 'Kangkung', kode: 'DR100', bdd: 60, energi: 28, protein: 3.4, besi: 2.3, kalsium: 67, harga: 10000 },
  kacangPanjang: { nama: 'Kacang panjang', kode: 'DR097', bdd: 92, energi: 31, protein: 2.3, besi: 0.6, kalsium: 60, harga: 18000 },
  pepaya: { nama: 'Pepaya', kode: 'ER073', bdd: 75, energi: 46, protein: 0.5, besi: 1.7, kalsium: 23, harga: 16000 },
}

const pokok = [
  { id: 'beras', nama: 'Nasi', cara: 'Masak beras menjadi nasi.' },
  { id: 'ubi', nama: 'Ubi kukus', cara: 'Kupas dan kukus ubi hingga matang.' },
  { id: 'jagung', nama: 'Bubur jagung', cara: 'Rendam jagung kering lalu rebus hingga lunak.' },
]
const lauk = [
  { id: 'telur', nama: 'telur rebus', cara: 'Rebus telur hingga matang.' },
  { id: 'tempe', nama: 'tempe tumis', cara: 'Tumis tempe dengan bawang hingga matang.' },
  { id: 'tahu', nama: 'tahu tumis', cara: 'Tumis tahu dengan bawang hingga matang.' },
  { id: 'ayam', nama: 'ayam kuah bawang', cara: 'Masak ayam dengan air dan bawang hingga matang.' },
  { id: 'kembung', nama: 'ikan kembung kuah bawang', cara: 'Masak ikan dengan air dan bawang hingga matang, buang durinya.' },
]

// Kombinasi bahan dan cara masak sederhana. Buah disajikan terpisah.
export const resep = pokok.flatMap(p => lauk.flatMap(l =>
  ['bayam','wortel','kangkung','kacangPanjang'].flatMap(s =>
    ['pisang','pepaya'].map(f => ({
      nama: p.nama + ', ' + l.nama + ', dan sayur ' + bahan[s].nama.toLowerCase(),
      pokok: p.id, lauk: l.id, sayur: s, buah: f,
      cara: p.cara + ' ' + l.cara + ' Tumis ' + bahan[s].nama.toLowerCase() + ' dengan bawang. Sajikan buah terpisah.',
    }))
  )
))
