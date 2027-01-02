import { bahan, resep } from '../data/bahanMenu.js'

// Permenkes 28/2019, Lampiran I Tabel 1. Energi (kkal) dan protein (g) per hari.
const anak = [[4,1350,20],[7,1400,25],[10,1650,40]]
const pria = [[13,2000,50],[16,2400,70],[19,2650,75],[30,2650,65],[50,2550,65],[65,2150,65],[81,1800,64],[200,1600,64]]
const wanita = [[13,1900,55],[16,2050,65],[19,2100,65],[30,2250,60],[50,2150,60],[65,1800,60],[81,1550,58],[200,1400,58]]
// Lampiran I Tabel 3, kalsium dan besi (mg/hari), batas usia sama dengan Tabel 1.
const mineralAnak = [[4,650,7],[7,1000,10],[10,1000,10]]
const mineralPria = [[13,1200,8],[16,1200,11],[19,1200,11],[30,1000,9],[50,1000,9],[65,1200,9],[81,1200,9],[200,1200,9]]
const mineralWanita = [[13,1200,8],[16,1200,15],[19,1200,15],[30,1000,18],[50,1000,18],[65,1200,8],[81,1200,8],[200,1200,8]]

export function umurBulan(lahir, tanggal) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lahir || '') || !/^\d{4}-\d{2}-\d{2}$/.test(tanggal || '')) return null
  const [y,m,d] = lahir.split('-').map(Number)
  const [Y,M,D] = tanggal.split('-').map(Number)
  const valid = (a,b,c) => { const t = new Date(Date.UTC(a,b-1,c)); return t.getUTCFullYear() === a && t.getUTCMonth() === b-1 && t.getUTCDate() === c }
  if (!valid(y,m,d) || !valid(Y,M,D)) return null
  const n = (Y-y)*12 + M-m - (D < d ? 1 : 0)
  return n >= 0 && n < 2400 ? n : null
}

export function acuanAnggota(a, tanggal) {
  const bulan = umurBulan(a.lahir, tanggal)
  if (bulan === null) throw new Error('Tanggal lahir anggota belum valid.')
  if (bulan < 24) throw new Error('Menu otomatis belum mendukung anak di bawah 2 tahun. Pilih anggota lain atau konsultasikan MPASI dengan tenaga kesehatan.')
  const usia = Math.floor(bulan / 12)
  const sex = a.sex || (a.peran === 'Ayah' ? 'boys' : ['Ibu','Ibu hamil'].includes(a.peran) ? 'girls' : '')
  if (usia >= 10 && !['boys','girls'].includes(sex)) throw new Error('Lengkapi jenis kelamin anggota untuk acuan AKG.')
  const tabel = usia < 10 ? anak : sex === 'boys' ? pria : wanita
  const baris = tabel.find(([batas]) => usia < batas)
  if (!baris) throw new Error('Usia di luar cakupan acuan.')
  let [, energi, protein] = baris
  const mineral = usia < 10 ? mineralAnak : sex === 'boys' ? mineralPria : mineralWanita
  let [, kalsium, besi] = mineral.find(([batas]) => usia < batas)
  if (a.peran === 'Ibu hamil') {
    if (usia < 19 || sex !== 'girls') throw new Error('Kehamilan usia di bawah 19 tahun memerlukan penilaian tenaga kesehatan.')
    const minggu = Number(a.mingguHamil)
    if (!Number.isInteger(minggu) || minggu < 1 || minggu > 40) throw new Error('Isi usia kehamilan saat ini dalam minggu (1–40).')
    const tambahan = minggu <= 13 ? [180,1] : minggu <= 27 ? [300,10] : [300,30]
    energi += tambahan[0]; protein += tambahan[1]
    kalsium += 200
    if (minggu > 13) besi += 9
  }
  return { energi, protein, besi, kalsium }
}

const pembulatan = n => Math.ceil(Math.max(0, n))
const nilai = (jumlah, zat) => Object.entries(jumlah).reduce((n,[id,g]) => n + bahan[id][zat]*g/100, 0)
const tambah = (tujuan, sumber) => {
  for (const [id,g] of Object.entries(sumber)) tujuan[id] = (tujuan[id] || 0) + g
  return tujuan
}
function porsi(r, target, tambahan = []) {
  // Sayur, buah, minyak dan bumbu adalah ukuran resep awal yang diskalakan.
  const skala = target.energi / 700
  const g = { [r.sayur]: pembulatan(80*skala), [r.buah]: pembulatan(70*skala),
    minyak: pembulatan(5*skala), bawang: pembulatan(4*skala), putih: pembulatan(3*skala) }
  for (const id of tambahan) g[id] = (g[id] || 0) + pembulatan(50*skala)
  const sE = target.energi - nilai(g, 'energi')
  const sP = target.protein - nilai(g, 'protein')
  const pokok = bahan[r.pokok], lauk = bahan[r.lauk]
  const pembagi = pokok.energi*lauk.protein - lauk.energi*pokok.protein
  const laukIdeal = pembagi > 0 ? (pokok.energi*sP - pokok.protein*sE)*100/pembagi : 0
  const laukMin = 35*skala
  const laukGram = pembulatan(Math.max(laukMin, laukIdeal))
  g[r.lauk] = (g[r.lauk] || 0) + laukGram
  g[r.pokok] = pembulatan((sE - lauk.energi*laukGram/100)*100/pokok.energi)
  if (nilai(g,'energi') > target.energi * 1.2 || nilai(g,'protein') < target.protein * 0.95) return null
  return g
}

function belanja(edible, harga) {
  return Object.entries(edible).map(([id,gram]) => {
    const gramBeli = pembulatan(gram*100/bahan[id].bdd)
    return { id, nama: bahan[id].nama, gramBeli, hargaKg: harga[id], biaya: Math.ceil(gramBeli*harga[id]/1000) }
  })
}
const biaya = (g,h) => belanja(g,h).reduce((n,b) => n+b.biaya, 0)
const ringkasGizi = g => Object.fromEntries(['energi','protein','besi','kalsium'].map(z => [z, Math.round(nilai(g,z)*10)/10]))

export function rencanakanMenu(input) {
  const { anggaran, makan, anggota, tanggal, harga: hargaInput = {}, hindari = [], gaya = 'beragam', variasi = 0 } = input || {}
  if (!Number.isSafeInteger(anggaran) || anggaran < 1 || anggaran > 100000000) throw new Error('Anggaran harian harus berupa rupiah positif.')
  if (!Number.isInteger(makan) || makan < 1 || makan > 5) throw new Error('Jumlah makan harus 1–5 kali per hari.')
  if (!Array.isArray(anggota) || anggota.length < 1 || anggota.length > 20) throw new Error('Pilih 1–20 anggota keluarga.')
  if (!Array.isArray(hindari)) throw new Error('Pilihan bahan tidak valid.')
  if (!['hemat','beragam'].includes(gaya) || !Number.isInteger(variasi) || variasi < 0 || variasi > 100000)
    throw new Error('Pilihan variasi tidak valid.')
  const harga = Object.fromEntries(Object.entries(bahan).map(([id,b]) => [id, hargaInput[id] ?? b.harga]))
  if (Object.values(harga).some(h => !Number.isSafeInteger(h) || h < 1 || h > 10000000)) throw new Error('Harga per kg harus berupa rupiah positif.')
  const tersedia = resep.filter(r => ![r.pokok,r.lauk,r.sayur,r.buah,'minyak','bawang','putih'].some(id => hindari.includes(id)))
  if (!tersedia.length) throw new Error('Tidak ada resep yang cocok dengan bahan yang dipilih untuk dihindari.')
  const skorMineral = (g, target) =>
    Math.min(1, nilai(g,'besi') / (target.besi/makan)) +
    Math.min(1, nilai(g,'kalsium') / (target.kalsium/makan))
  const cacheProfil = new Map()
  const profil = anggota.map((a,i) => {
    const target = acuanAnggota(a,tanggal)
    const kunciTarget = JSON.stringify(target)
    if (cacheProfil.has(kunciTarget))
      return { id: String(a.id ?? i), nama: String(a.nama || 'Anggota '+(i+1)).slice(0,80), target, pilihan: cacheProfil.get(kunciTarget) }
    const perMakan = { energi: target.energi/makan, protein: target.protein/makan }
    const pelengkap = ['tahu','bayam'].filter(id => !hindari.includes(id))
    const varian = [[], ...pelengkap.map(id => [id]), pelengkap]
    const semua = tersedia.flatMap(r => varian.map(t => ({ resep: r, tambahan: t, gram: porsi(r,perMakan,t) })))
      .filter(p => p.gram).map(p => ({ ...p, biaya: biaya(p.gram,harga), mineral: skorMineral(p.gram,target) }))
      .sort((x,y) => x.biaya-y.biaya || y.mineral-x.mineral)
    // Simpan pilihan yang menambah kualitas mineral pada biaya yang lebih tinggi.
    const terbaik = new Map()
    const pilihan = semua.filter(p => {
      const lama = terbaik.get(p.resep.nama) ?? -1
      if (p.mineral <= lama) return false
      terbaik.set(p.resep.nama,p.mineral)
      return true
    })
    if (!pilihan.length) throw new Error('Tidak ada resep yang dapat mendekati acuan untuk salah satu anggota.')
    cacheProfil.set(kunciTarget,pilihan)
    return { id: String(a.id ?? i), nama: String(a.nama || 'Anggota '+(i+1)).slice(0,80), target, pilihan }
  })
  const slot = Array.from({ length: makan }, (_,i) => profil.map(p => ({ profil: p, waktu: i, pilihan: p.pilihan[0] }))).flat()
  const gabung = () => slot.reduce((g,s) => tambah(g,s.pilihan.gram), {})
  let total = biaya(gabung(),harga)
  if (total > anggaran) return { cukup: false, minimum: total, kekurangan: total-anggaran,
    acuan: profil.map(p => ({ id:p.id, nama:p.nama, ...p.target })), sumber: 'Permenkes 28/2019 dan TKPI 2017' }
  // Mode hemat membatasi tambahan belanja hingga 10% dari keranjang termurah.
  const batas = gaya === 'hemat' ? Math.min(anggaran, Math.ceil(total * 1.1)) : anggaran
  const stok = gabung()
  const pakaiMenu = new Map(), pakaiLauk = new Map(), pakaiPokok = new Map(), pakaiSayur = new Map()
  const menuWaktu = new Map()
  const hitung = (map,k) => map.get(k) || 0
  const catat = (map,k) => map.set(k,hitung(map,k)+1)
  const variasikan = (nama) => {
    let hash = variasi + 1
    for (const c of nama) hash = (hash * 31 + c.charCodeAt(0)) >>> 0
    return hash / 4294967296
  }
  const ubahGabungan = (g, arah) => {
    for (const [id,gram] of Object.entries(g)) stok[id] = (stok[id] || 0) + arah*gram
  }
  const biayaGabungan = () => biaya(Object.fromEntries(Object.entries(stok).filter(([,g]) => g > 0)),harga)
  for (const s of slot) {
    const skor = p => {
      const r = p.resep
      return (menuWaktu.get(s.waktu) === r.nama ? 8 : 0)
        - 3*hitung(pakaiMenu,r.nama) - 2*hitung(pakaiLauk,r.lauk)
        - hitung(pakaiPokok,r.pokok) - hitung(pakaiSayur,r.sayur)
        + 2*p.mineral + variasikan(r.nama)
    }
    const pilihan = [...s.profil.pilihan].sort((a,b) => skor(b)-skor(a) || a.biaya-b.biaya)
    const lama = s.pilihan
    let dipilih = false
    ubahGabungan(lama.gram,-1)
    for (const p of pilihan) {
      ubahGabungan(p.gram,1)
      const baru = biayaGabungan()
      if (baru <= batas) { s.pilihan = p; total = baru; dipilih = true; break }
      ubahGabungan(p.gram,-1)
    }
    if (!dipilih) ubahGabungan(lama.gram,1)
    const r = s.pilihan.resep
    if (!menuWaktu.has(s.waktu)) menuWaktu.set(s.waktu,r.nama)
    catat(pakaiMenu,r.nama); catat(pakaiLauk,r.lauk); catat(pakaiPokok,r.pokok); catat(pakaiSayur,r.sayur)
  }
  const gabungan = gabung()
  const daftarBelanja = belanja(gabungan,harga)
  total = daftarBelanja.reduce((n,b) => n+b.biaya,0)
  return { cukup: true, total, sisa: anggaran-total, belanja: daftarBelanja,
    acuan: profil.map(p => ({ id:p.id, nama:p.nama, ...p.target,
      estimasiHarian: ringkasGizi(slot.filter(s => s.profil === p).reduce((g,s) => tambah(g,s.pilihan.gram), {})) })),
    menu: Array.from({ length:makan }, (_,i) => ({ urutan:i+1, porsi: slot.filter(s => s.waktu === i).map(s => ({
      anggotaId:s.profil.id, namaAnggota:s.profil.nama, masakan:s.pilihan.resep.nama,
      cara:s.pilihan.resep.cara + (s.pilihan.tambahan.length ? ' Masak juga pelengkap yang tercantum pada rincian bahan.' : ''),
      bahan:Object.entries(s.pilihan.gram).map(([id,gram]) => ({ nama:bahan[id].nama, gram })),
      estimasi:ringkasGizi(s.pilihan.gram),
    })) })),
    catatan: 'Estimasi bahan mentah BDD, energi dan protein dibandingkan dengan AKG rata-rata yang dibagi rata per waktu makan. Besi dan kalsium adalah estimasi bahan, belum memperhitungkan susut masak atau kecukupan seluruh zat gizi. Harga contoh dapat diubah. Kebutuhan klinis, alergi, tekstur dan porsi perlu ditinjau tenaga gizi.',
  }
}

