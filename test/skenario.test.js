import test from 'node:test';
import assert from 'node:assert/strict';
import { hitung, perPenerima } from '../js/hitung.js';

const jumlahkan = (daftar) => daftar.reduce((t, n) => t + n, 0);
const buatOrang = (ids) => ids.map((id) => ({ id, nama: id }));

const daftar = (isi) => Object.entries(isi).map(([id, jumlah]) => ({ id, jumlah }));
// b(harga, { A: jumlah }, 'ABC', { A: jumlah }): penalang {} = bayar masing-masing, bagian hanya untuk harga beda.
const b = (harga, penalang, peserta, bagian) => ({
  harga,
  penalang: daftar(penalang),
  peserta: [...peserta],
  ...(bagian && { bagian: daftar(bagian) }),
});
const beda = { A: 10000, B: 20000, C: 34000 };
const ringkas = (transfer) => Object.fromEntries(transfer.map((t) => [`${t.dari}>${t.ke}`, t.jumlah]));

// [nama, belanja, bagian A sampai E, transfer, bayar sendiri A sampai E]
const skenario = [
  ['1 tanpa penalang', [b(90000, {}, 'ABC')], [30000, 30000, 30000, 0, 0], {}, [30000, 30000, 30000, 0, 0]],
  ['2 sisa pembulatan', [b(100000, { A: 100000 }, 'ABC')], [33334, 33333, 33333, 0, 0], { 'B>A': 33333, 'C>A': 33333 }],
  ['3 penalang tidak ikut', [b(10001, { A: 10001 }, 'BC')], [0, 5001, 5000, 0, 0], { 'B>A': 5001, 'C>A': 5000 }],
  ['4 untuk diri sendiri', [b(50000, { A: 50000 }, 'A')], [50000, 0, 0, 0, 0], {}],
  ['5 dibelikan orang lain', [b(20000, { A: 20000 }, 'B')], [0, 20000, 0, 0, 0], { 'B>A': 20000 }],
  ['6 dua penalang, satu pas', [b(90000, { A: 60000, B: 30000 }, 'ABC')], [30000, 30000, 30000, 0, 0], { 'C>A': 30000 }],
  ['7 dua penalang tidak ikut', [b(90000, { A: 60000, B: 30000 }, 'CDE')], [0, 0, 30000, 30000, 30000], { 'C>A': 30000, 'D>A': 30000, 'E>B': 30000 }],
  ['8 penalang masih kurang bayar', [b(90000, { A: 80000, B: 10000 }, 'ABC')], [30000, 30000, 30000, 0, 0], { 'B>A': 20000, 'C>A': 30000 }],
  ['9 satu orang mengganti dua penalang', [b(100000, { A: 50000, B: 50000 }, 'CDE')], [0, 0, 33334, 33333, 33333], { 'C>A': 33334, 'D>A': 16666, 'D>B': 16667, 'E>B': 33333 }],
  ['10 penalang berbeda', [b(90000, { A: 90000 }, 'ABC'), b(60000, { B: 60000 }, 'AB')], [60000, 60000, 30000, 0, 0], { 'C>A': 30000 }],
  ['11 utang dua arah dipotong', [b(100000, { A: 100000 }, 'AB'), b(30000, { B: 30000 }, 'AB')], [65000, 65000, 0, 0, 0], { 'B>A': 35000 }],
  ['12 utang tidak dialihkan', [b(40000, { A: 40000 }, 'AB'), b(60000, { B: 60000 }, 'BC')], [20000, 50000, 30000, 0, 0], { 'B>A': 20000, 'C>B': 30000 }],
  ['13 utang melingkar', [b(20000, { A: 20000 }, 'AB'), b(20000, { B: 20000 }, 'BC'), b(20000, { C: 20000 }, 'CA')], [20000, 20000, 20000, 0, 0], { 'A>C': 10000, 'B>A': 10000, 'C>B': 10000 }],
  ['14 harga lebih kecil dari peserta', [b(2, { A: 2 }, 'ABC')], [1, 1, 0, 0, 0], { 'B>A': 1 }],
  ['15a sisa digilir dua kali', Array(2).fill(b(100, { A: 100 }, 'ABC')), [67, 67, 66, 0, 0], { 'B>A': 67, 'C>A': 66 }],
  ['15b sisa digilir tiga kali', Array(3).fill(b(100, { A: 100 }, 'ABC')), [100, 100, 100, 0, 0], { 'B>A': 100, 'C>A': 100 }],
  ['16 campur bayar masing-masing', [b(90000, { A: 90000 }, 'ABC'), b(30000, {}, 'ABC')], [40000, 40000, 40000, 0, 0], { 'B>A': 30000, 'C>A': 30000 }, [10000, 10000, 10000, 0, 0]],
  ['17 harga terbesar', [b(999999999999, { A: 999999999999 }, 'ABC')], [333333333333, 333333333333, 333333333333, 0, 0], { 'B>A': 333333333333, 'C>A': 333333333333 }],
  ['19 harga beda', [b(64000, { C: 64000 }, 'ABC', beda)], [10000, 20000, 34000, 0, 0], { 'A>C': 10000, 'B>C': 20000 }],
  ['20 harga beda, dua penalang', [b(64000, { A: 20000, C: 44000 }, 'ABC', beda)], [10000, 20000, 34000, 0, 0], { 'B>A': 10000, 'B>C': 10000 }],
  ['21 harga beda tanpa penalang', [b(64000, {}, 'ABC', beda)], [10000, 20000, 34000, 0, 0], {}, [10000, 20000, 34000, 0, 0]],
  ['22 harga beda, penalang tidak ikut', [b(30000, { C: 30000 }, 'AB', { A: 10000, B: 20000 })], [10000, 20000, 0, 0, 0], { 'A>C': 10000, 'B>C': 20000 }],
  ['23 harga beda tidak mengubah giliran sisa', [b(100, { A: 100 }, 'ABC'), b(64, { C: 64 }, 'ABC', { A: 10, B: 20, C: 34 }), b(100, { A: 100 }, 'ABC')], [77, 87, 100, 0, 0], { 'B>A': 67, 'C>A': 56, 'B>C': 20 }],
];

for (const [nama, belanja, bagian, transfer, bayarSendiri = [0, 0, 0, 0, 0]] of skenario) {
  test(`skenario ${nama}`, () => {
    const h = hitung({ orang: buatOrang([...'ABCDE']), belanja });
    assert.equal(h.total, jumlahkan(belanja.map((x) => x.harga)));
    assert.deepEqual(h.perOrang.map((o) => o.bagian), bagian);
    assert.deepEqual(h.perOrang.map((o) => o.bayarSendiri), bayarSendiri);
    assert.deepEqual(ringkas(h.transfer), transfer);
  });
}

test('harga beda sama dengan belanja terpisah per orang', () => {
  const orang = buatOrang([...'ABC']);
  const satu = hitung({ orang, belanja: [b(64000, { C: 64000 }, 'ABC', beda)] });
  const terpisah = Object.entries(beda).map(([id, harga]) => b(harga, { C: harga }, id));
  assert.equal(satu.perOrang[2].saldo, 30000);
  assert.deepEqual(satu, hitung({ orang, belanja: terpisah }));
});

test('skenario 18 data nyata, 11 orang (nama disamarkan)', () => {
  const ids = [...'ABCDEFGHIJK'];
  const h = hitung({
    orang: buatOrang(ids),
    belanja: [b(400000, { C: 400000 }, ids), b(68400, { C: 68400 }, ids), b(105000, { B: 105000 }, 'BCDH')],
  });
  assert.equal(h.total, 573400);
  assert.deepEqual(ringkas(h.transfer), {
    'A>C': 42582, 'E>C': 42582, 'F>C': 42582, 'G>C': 42582, 'I>C': 42582,
    'J>C': 42581, 'K>C': 42581,
    'D>C': 42582, 'D>B': 26250, 'H>C': 42582, 'H>B': 26250,
    'B>C': 16332,
  });
  const kelompok = perPenerima(h.transfer, h.perOrang);
  assert.deepEqual(kelompok.map((k) => [k.ke, k.total, k.pembayar.map((t) => t.dari).join('')]), [
    ['B', 52500, 'DH'],
    ['C', 399568, 'ABDEFGHIJK'],
  ]);
  assert.deepEqual(perPenerima([], h.perOrang), []);
  assert.equal(h.perOrang[2].saldo, 399568);
  assert.equal(h.perOrang[1].saldo, 36168);
});

// Acak tetapi tetap: seed yang sama selalu menghasilkan data yang sama (mulberry32).
function pengacak(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dataAcak(seed) {
  const acak = pengacak(seed);
  const bulat = (min, maks) => min + Math.floor(acak() * (maks - min + 1));
  const kocok = (daftar) => daftar.map((x) => [acak(), x]).sort((x, y) => x[0] - y[0]).map(([, x]) => x);
  const ids = [...'ABCDEFGHIJKL'].slice(0, bulat(1, 12));
  const belanja = Array.from({ length: bulat(1, 8) }, () => {
    const harga = bulat(1, [20, 1000, 1000000, 999999999999][bulat(0, 3)]);
    const penalang = kocok(ids).slice(0, Math.min(harga, bulat(0, 3))).map((id) => ({ id, jumlah: 1 }));
    let sisa = harga - penalang.length;
    penalang.forEach((p, i) => {
      const tambah = i === penalang.length - 1 ? sisa : bulat(0, sisa);
      p.jumlah += tambah;
      sisa -= tambah;
    });
    return { harga, penalang, peserta: kocok(ids).slice(0, bulat(1, ids.length)) };
  });
  return { orang: buatOrang(ids), belanja };
}

test('sepuluh sifat selalu benar pada 2.000 data acak', () => {
  for (let seed = 1; seed <= 2000; seed++) {
    const data = dataAcak(seed);
    const { orang, belanja } = data;
    const asli = structuredClone(data);
    const { total, perOrang, transfer } = hitung(data);
    const sah = (syarat, sifat) => assert.ok(syarat, `sifat ${sifat}, seed ${seed}: ${JSON.stringify(asli)}`);

    sah(total === jumlahkan(belanja.map((x) => x.harga)) && jumlahkan(perOrang.map((o) => o.bagian)) === total, 1);
    sah(jumlahkan(perOrang.map((o) => o.saldo)) === 0, 2);
    for (const o of perOrang) {
      sah(o.saldo === o.nombokin + o.bayarSendiri - o.bagian, 3);
      const diterima = jumlahkan(transfer.filter((t) => t.ke === o.id).map((t) => t.jumlah));
      const dibayar = jumlahkan(transfer.filter((t) => t.dari === o.id).map((t) => t.jumlah));
      sah(o.saldo === diterima - dibayar, 4);
    }
    for (const t of transfer) {
      sah(belanja.some((x) => x.peserta.includes(t.dari) && x.penalang.some((p) => p.id === t.ke)), 5);
      sah(t.dari !== t.ke && !transfer.some((u) => u.dari === t.ke && u.ke === t.dari), 6);
      sah(Number.isInteger(t.jumlah) && t.jumlah > 0, 7);
    }

    // Bagian per belanja tidak dikembalikan hitung(), jadi diambil dari selisih sebelum dan sesudah belanja itu.
    let sebelum = orang.map(() => 0);
    belanja.forEach((x, i) => {
      const sesudah = hitung({ orang, belanja: belanja.slice(0, i + 1) }).perOrang.map((o) => o.bagian);
      orang.forEach((o, k) => {
        const bagian = sesudah[k] - sebelum[k];
        const tepat = x.harga / x.peserta.length;
        sah(x.peserta.includes(o.id) ? bagian === Math.floor(tepat) || bagian === Math.ceil(tepat) : bagian === 0, 8);
      });
      sebelum = sesudah;
    });

    const ikut = (id) => belanja.map((x) => x.peserta.includes(id)).join();
    for (const x of perOrang) {
      for (const y of perOrang) if (ikut(x.id) === ikut(y.id)) sah(Math.abs(x.bagian - y.bagian) <= 1, 9);
    }
    assert.deepEqual(data, asli, `sifat 10, seed ${seed}`);
  }
});
