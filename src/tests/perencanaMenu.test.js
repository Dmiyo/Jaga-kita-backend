import test from 'node:test'
import assert from 'node:assert/strict'
import { rencanakanMenu } from '../services/perencanaMenu.js'

const anggota = [
  { id: '1', nama: 'Ibu', peran: 'Ibu hamil', lahir: '1995-03-12', sex: 'girls', mingguHamil: 24 },
  { id: '2', nama: 'Anak', peran: 'Anak', lahir: '2020-05-10', sex: 'girls' },
]
const input = { anggota, tanggal: '2026-12-27', makan: 3, anggaran: 100000 }

test('menu dan biaya berada dalam anggaran', () => {
  const hasil = rencanakanMenu(input)
  assert.equal(hasil.cukup, true)
  assert.equal(hasil.menu.length, 3)
  assert.equal(hasil.menu[0].porsi.length, 2)
  assert.ok(hasil.total <= input.anggaran)
  assert.equal(hasil.total, hasil.belanja.reduce((n,b) => n + b.biaya, 0))
  assert.equal(hasil.acuan[0].besi, 27)
})

test('anggaran kecil dan usia yang belum didukung dijelaskan', () => {
  assert.equal(rencanakanMenu({ ...input, anggaran: 1000 }).cukup, false)
  assert.throws(() => rencanakanMenu({ ...input, anggota: [{ ...anggota[1], lahir: '2026-10-01' }] }), /di bawah 2 tahun/)
})

test('bahan yang dihindari tidak masuk keranjang', () => {
  const hasil = rencanakanMenu({ ...input, hindari: ['telur', 'kembung', 'tahu', 'bayam'] })
  assert.equal(hasil.cukup, true)
  assert.ok(hasil.belanja.every(b => !['telur', 'kembung', 'tahu', 'bayam'].includes(b.id)))
})

test('mode hemat dan alternatif menghasilkan rencana yang dapat diulang', () => {
  const hemat = rencanakanMenu({ ...input, gaya: 'hemat' })
  const alternatif = rencanakanMenu({ ...input, variasi: 1 })
  assert.ok(hemat.total <= input.anggaran)
  assert.deepEqual(alternatif, rencanakanMenu({ ...input, variasi: 1 }))
})
