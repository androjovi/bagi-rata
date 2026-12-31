import test from 'node:test';
import assert from 'node:assert/strict';
import { hitung } from '../js/hitung.js';
import { keAngka, rupiah, susunTitik, teksHasil } from '../js/teks.js';

test('keAngka membaca penulisan rupiah yang jelas', () => {
  for (const [teks, n] of [
    ['', 0], ['  ', 0], ['Rp', 0],
    ['15000', 15000], ['15.000', 15000], ['1.500.000', 1500000],
    ['Rp 15.000', 15000], ['rp15.000', 15000], ['Rp. 15.000', 15000], ['Rp\u00a015.000', 15000],
    ['15.000,00', 15000], ['Rp 15.000,00', 15000], ['15000,00', 15000], ['15.000,-', 15000], ['15000,-', 15000],
    ['15,000', 15000], ['1,500,000', 1500000], ['100,000', 100000],
    ['999.999.999.999', 999999999999],
  ]) assert.equal(keAngka(teks), n, teks);
});

test('keAngka menolak yang meragukan', () => {
  for (const teks of [
    '15.50', '1.5', '15.00', '15.000.00', 'Rp15.000.00', '1500.000', '1.50.000', '15.000.', '.', '15.000,000',
    '5000 3000', '15.000 5.000', '15 000', '15.000\n5.000', '15.000\t5.000',
    '15.000,50', '15000.00', '15000.5', '-5000', 'Rp -5.000', '50rb', '1,5jt', '1,5', '15.000+5.000',
    'Total: Rp 1.500.000', '15,000.00', '1.50,00', '15,00,000', '1e5', '0x10', 'abc', ',00', '-',
  ]) assert.ok(Number.isNaN(keAngka(teks)), teks);
});

test('angka di teks salin sama dengan hitung()', () => {
  const data = {
    orang: [{ id: 'a', nama: 'Andi' }, { id: 'b', nama: 'Budi' }, { id: 'c', nama: 'Citra' }],
    belanja: [
      { id: '1', nama: 'Makan', harga: 100000, penalang: [{ id: 'a', jumlah: 100000 }], peserta: ['a', 'b', 'c'] },
      { id: '2', nama: 'Tiket', harga: 30000, penalang: [], peserta: ['b', 'c'] },
    ],
  };
  const baris = teksHasil(data).split('\n');
  const { total, perOrang, transfer } = hitung(data);
  const nama = (id) => data.orang.find((o) => o.id === id).nama;
  assert.ok(baris.includes(`Total belanja: ${rupiah(total)}`));
  for (const o of perOrang) assert.ok(baris.includes(`- ${o.nama}: ${rupiah(o.bagian)}`));
  assert.equal(transfer.length, 2);
  for (const t of transfer) assert.ok(baris.includes(`- ${nama(t.dari)}: ${rupiah(t.jumlah)}`));
});

// Meniru ketikan di kolom: `|` adalah kursor, '<' Backspace.
function ketik(awal, tombol) {
  let kursor = awal.indexOf('|');
  let teks = awal.replace('|', '');
  for (const t of tombol) {
    const lama = { teks, kursor };
    teks = teks.slice(0, t === '<' ? kursor - 1 : kursor) + (t === '<' ? '' : t) + teks.slice(kursor);
    kursor += t === '<' ? -1 : 1;
    ({ teks, kursor } = susunTitik(lama, { teks, kursor }) ?? { teks, kursor });
  }
  return `${teks.slice(0, kursor)}|${teks.slice(kursor)}`;
}

test('titik ribuan disusun ulang saat mengetik dan menghapus digit', () => {
  for (const [awal, tombol, hasil] of [
    ['|', '15000', '15.000|'], ['1.500|', '0', '15.000|'], ['15.000|', '<', '1.500|'], ['1|', '<', '|'],
    ['15|.000', '2', '152|.000'], ['1|5.000', '2', '12|5.000'], ['15|.000', '<', '1|.000'],
    ['1.2|34.567', '<', '1|34.567'], ['15.|000', '<', '15|.000'], ['1|0.500', '<', '|0.500'], ['1|0.500', '<2', '2|0.500'],
    ['100,000|', '<', '10.000|'], ['Rp 15.000|', '<', '1.500|'], ['|', '999999999999', '999.999.999.999|'],
  ]) assert.equal(ketik(awal, tombol), hasil, `${awal} + ${tombol}`);
});

test('titik, koma, dan karakter lain yang diketik tidak pernah dibuang', () => {
  for (const [tombol, hasil, n] of [
    ['15000.00', '15.000.00|', NaN], ['15000.5', '15.000.5|', NaN], ['15.000.00', '15.000.00|', NaN],
    ['1.5', '1.5|', NaN], ['15.50', '15.50|', NaN], ['5000 3000', '5.000 3000|', NaN], ['-5000', '-5000|', NaN],
    ['15.000', '15.000|', 15000], ['100,000', '100,000|', 100000], ['1,500,000', '1,500,000|', 1500000],
    ['15000,00', '15.000,00|', 15000], ['Rp 15.000', '15.000|', 15000], ['15.5<<000', '15.000|', 15000],
  ]) {
    const isi = ketik('|', tombol);
    assert.equal(isi, hasil, tombol);
    assert.equal(keAngka(isi.replace('|', '')), n, tombol);
  }
  // Beberapa karakter sekaligus, misalnya dari saran keyboard HP.
  assert.equal(susunTitik({ teks: '', kursor: 0 }, { teks: '5000.00', kursor: 7 }), null);
});

test('susunTitik membiarkan teks lebih dari 30 karakter', () => {
  const susun = (n) => susunTitik({ teks: '1'.repeat(n - 1), kursor: n - 1 }, { teks: '1'.repeat(n), kursor: n });
  assert.equal(susun(30).teks, Array(10).fill('111').join('.'));
  assert.equal(susun(31), null);
  assert.equal(susun(100000), null);
});

test('teks salin dikelompokkan per penerima', () => {
  const data = {
    orang: ['A', 'B', 'C', 'D'].map((id) => ({ id, nama: id })),
    belanja: [
      { id: '1', nama: 'X', harga: 90000, penalang: [{ id: 'C', jumlah: 90000 }], peserta: ['A', 'B', 'C'] },
      { id: '2', nama: 'Y', harga: 20000, penalang: [{ id: 'B', jumlah: 20000 }], peserta: ['B', 'D'] },
    ],
  };
  assert.ok(teksHasil(data).endsWith(
    '\n\n*Yang harus diganti*\nBayar ke B (Rp10.000)\n- D: Rp10.000\n\nBayar ke C (Rp60.000)\n- A: Rp30.000\n- B: Rp30.000',
  ));
  data.belanja = [{ ...data.belanja[0], penalang: [] }];
  assert.ok(!teksHasil(data).includes('Yang harus diganti'));
});

test('teks salin memuat harga tiap orang hanya kalau harganya beda', () => {
  const rata = { id: '1', nama: 'Makan', harga: 64000, penalang: [{ id: 'C', jumlah: 64000 }], peserta: ['A', 'B', 'C'] };
  const bagian = [{ id: 'A', jumlah: 10000 }, { id: 'B', jumlah: 20000 }, { id: 'C', jumlah: 34000 }];
  const orang = ['A', 'B', 'C'].map((id) => ({ id, nama: id }));
  const baris = teksHasil({ orang, belanja: [rata, { ...rata, bagian }] }).split('\n');
  assert.equal(baris[4], '- Makan: Rp64.000, ditombokin C, untuk A, B, C');
  assert.equal(baris[5], '- Makan: Rp64.000, ditombokin C, untuk A Rp10.000, B Rp20.000, C Rp34.000');
});
