import test from 'node:test';
import assert from 'node:assert/strict';
import { bagi, dataSah, hitung, periksaBelanja } from '../js/hitung.js';

const orang = ['andi', 'budi', 'citra'].map((id) => ({ id, nama: id }));
const semua = ['andi', 'budi', 'citra'];
const saldo = (h) => h.perOrang.map((o) => o.saldo);

test('sisa pembulatan tidak hilang', () => {
  assert.deepEqual(bagi(100000, semua).map((b) => b.jumlah), [33334, 33333, 33333]);
});

test('1: tanpa penalang, hanya dibagi rata', () => {
  const h = hitung({ orang, belanja: [{ harga: 90000, penalang: [], peserta: semua }] });
  assert.deepEqual(h.perOrang.map((o) => o.bayarSendiri), [30000, 30000, 30000]);
  assert.deepEqual(h.transfer, []);
});

test('2: beberapa penalang untuk satu belanja', () => {
  const penalang = [{ id: 'andi', jumlah: 60000 }, { id: 'budi', jumlah: 30000 }];
  const h = hitung({ orang, belanja: [{ harga: 90000, penalang, peserta: semua }] });
  assert.deepEqual(h.transfer, [{ dari: 'citra', ke: 'andi', jumlah: 30000 }]);
});

test('3: penalang berbeda per belanja, dicampur yang bayar masing-masing', () => {
  const h = hitung({
    orang,
    belanja: [
      { harga: 90000, penalang: [{ id: 'andi', jumlah: 90000 }], peserta: semua },
      { harga: 60000, penalang: [{ id: 'budi', jumlah: 60000 }], peserta: ['andi', 'budi'] },
      { harga: 30000, penalang: [], peserta: semua },
    ],
  });
  assert.equal(h.total, 180000);
  assert.deepEqual(saldo(h), [30000, 0, -30000]);
  assert.deepEqual(h.transfer, [{ dari: 'citra', ke: 'andi', jumlah: 30000 }]);
});

test('penalang yang tidak ikut patungan diganti penuh', () => {
  const h = hitung({ orang, belanja: [{ harga: 10001, penalang: [{ id: 'andi', jumlah: 10001 }], peserta: ['budi', 'citra'] }] });
  assert.deepEqual(saldo(h), [10001, -5001, -5000]);
  assert.equal(h.transfer.reduce((t, x) => t + x.jumlah, 0), 10001);
});

test('belanja tidak valid ditolak', () => {
  const b = { nama: 'Bensin', harga: 100, penalang: [{ id: 'andi', jumlah: 100 }], peserta: semua };
  assert.equal(periksaBelanja(b), '');
  for (const salah of [{ nama: '' }, { harga: 0 }, { peserta: [] }, { penalang: [{ id: 'andi', jumlah: 99 }] }, { penalang: [{ id: 'andi', jumlah: 100 }, { id: 'budi', jumlah: 0 }] }]) {
    assert.notEqual(periksaBelanja({ ...b, ...salah }), '');
  }
});

test('sisa pembulatan digilir, bagian yang sama selisihnya maksimal Rp1', () => {
  const ids = [...'abcdefghijk'];
  const h = hitung({
    orang: ids.map((id) => ({ id, nama: id })),
    belanja: [
      { harga: 400000, penalang: [{ id: 'c', jumlah: 400000 }], peserta: ids },
      { harga: 68400, penalang: [{ id: 'c', jumlah: 68400 }], peserta: ids },
      { harga: 105000, penalang: [{ id: 'b', jumlah: 105000 }], peserta: ['b', 'c', 'd', 'h'] },
    ],
  });
  const bagian = h.perOrang.map((o) => o.bagian);
  assert.equal(bagian.reduce((t, n) => t + n), 573400);
  h.perOrang.forEach((o) => {
    const tepat = 468400 / 11 + ('bcdh'.includes(o.id) ? 26250 : 0);
    assert.ok(Math.abs(o.bagian - tepat) < 1, `${o.id}: ${o.bagian}`);
  });
  // Hanya peserta belanja ketiga yang boleh membayar ke b; utang b dan c saling dipotong.
  assert.deepEqual(h.transfer.filter((t) => t.ke === 'b').map((t) => t.dari), ['d', 'h']);
  assert.ok(h.transfer.some((t) => t.dari === 'b' && t.ke === 'c'));
  for (const o of h.perOrang) {
    const bersih = h.transfer.reduce((t, x) => t + (x.ke === o.id ? x.jumlah : 0) - (x.dari === o.id ? x.jumlah : 0), 0);
    assert.equal(bersih, o.saldo);
  }
});

test('periksaBelanja: batas harga dan angka tidak bulat', () => {
  const periksa = (harga, penalang = []) => periksaBelanja({ nama: 'Bensin', harga, penalang, peserta: semua });
  const bulat = 'Isi harga dengan angka bulat, contoh 15.000.';
  for (const harga of [NaN, 0, -5000, 1.5, '1000', Infinity, undefined]) assert.equal(periksa(harga), bulat, String(harga));
  assert.equal(periksa(1), '');
  assert.equal(periksa(999999999999), '');
  assert.equal(periksa(1000000000000), 'Harga terlalu besar.');
  assert.equal(periksa(1e30), 'Harga terlalu besar.');
  for (const jumlah of [NaN, 0, -1, 0.5, '50']) {
    assert.equal(
      periksa(100, [{ id: 'andi', jumlah: 100 }, { id: 'budi', jumlah }]),
      'Isi jumlah yang ditombokin tiap orang dengan angka bulat, contoh 15.000.',
      String(jumlah),
    );
  }
});

test('dataSah menerima data aplikasi dan menolak bentuk lain tanpa error', () => {
  const b = { id: 'b1', nama: 'Bensin', harga: 100, penalang: [{ id: 'andi', jumlah: 100 }], peserta: semua };
  assert.equal(dataSah({ orang: [], belanja: [] }), true);
  assert.equal(dataSah({ orang, belanja: [b, { ...b, id: 'b2', penalang: [] }] }), true);

  for (const x of [null, undefined, 0, 'x', true, [], {}, { orang }, { belanja: [] }, { orang: {}, belanja: [] }, { orang: [], belanja: null }]) {
    assert.equal(dataSah(x), false, JSON.stringify(x));
  }
  for (const o of [null, 1, {}, { id: 'x' }, { id: '', nama: 'X' }, { id: 'x', nama: '' }, { id: 1, nama: 'X' }, { id: 'andi', nama: 'X' }]) {
    assert.equal(dataSah({ orang: [...orang, o], belanja: [] }), false, JSON.stringify(o));
  }
  for (const salah of [
    { id: undefined }, { nama: 1 }, { nama: '' }, { harga: '1000' }, { harga: null },
    { peserta: [] }, { peserta: null }, { peserta: 'andi' }, { peserta: ['hantu'] }, { peserta: ['andi', 'andi'] },
    { penalang: null }, { penalang: [null] }, { penalang: [{ id: 'hantu', jumlah: 100 }] }, { penalang: [{ id: 'andi', jumlah: 99 }] },
    { penalang: [{ id: 'andi', jumlah: 50 }, { id: 'andi', jumlah: 50 }] },
  ]) {
    assert.equal(dataSah({ orang, belanja: [b, { ...b, ...salah }] }), false, JSON.stringify(salah));
  }
  for (const x of [null, 1, 'x', []]) assert.equal(dataSah({ orang, belanja: [x] }), false, JSON.stringify(x));
});

test('periksaBelanja: harga tiap orang', () => {
  const periksa = (jumlah, harga = jumlah.reduce((t, n) => t + n, 0), penalang = []) =>
    periksaBelanja({ nama: 'Makan', harga, penalang, peserta: semua, bagian: semua.map((id, i) => ({ id, jumlah: jumlah[i] })) });
  const isi = 'Isi harga tiap orang yang dicentang dengan angka bulat, contoh 15.000.';
  assert.equal(periksa([10000, 20000, 34000]), '');
  for (const n of [NaN, 0, -1, 0.5, '50', undefined]) assert.equal(periksa([10000, 20000, n]), isi, String(n));
  assert.equal(periksa([10000, 20000, 34000], 60000), 'Jumlah harga tiap orang harus sama dengan total.');
  assert.equal(periksa([999999999997, 1, 1]), '');
  assert.equal(periksa([999999999998, 1, 1]), 'Harga terlalu besar.');
  assert.equal(
    periksa([10000, 20000, 34000], 64000, [{ id: 'andi', jumlah: 20000 }, { id: 'citra', jumlah: 40000 }]),
    'Total yang ditombokin harus sama dengan harga.',
  );
});

test('dataSah: bagian boleh tidak ada, bentuk rusak ditolak tanpa error', () => {
  const p = (id, jumlah) => ({ id, jumlah });
  const b = { id: 'b1', nama: 'Makan', harga: 60, penalang: [], peserta: ['andi', 'budi'] };
  const sah = (belanja) => {
    const aktif = dataSah({ orang, belanja: [belanja] });
    assert.equal(dataSah({ orang: [], belanja: [], riwayat: [{ id: 'r', waktu: 1, orang, belanja: [belanja] }] }), aktif);
    return aktif;
  };
  assert.equal(sah(b), true);
  assert.equal(sah({ ...b, bagian: [p('budi', 20), p('andi', 40)] }), true);
  for (const bagian of [
    null, 0, '', 'x', {}, [], [null], [null, null], [p('andi', 60)], [p('andi', 20), p('hantu', 40)], [p('andi', 20), p('citra', 40)],
    [p('andi', 20), p('andi', 40)], [p('andi', 20), p('budi', 20), p('citra', 20)], [p('andi', 20), p('budi', 39)], [p('andi', 20), p('budi', '40')],
  ]) assert.equal(sah({ ...b, bagian }), false, JSON.stringify(bagian));
});
