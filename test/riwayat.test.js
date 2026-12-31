import test from 'node:test';
import assert from 'node:assert/strict';
import { dataSah } from '../js/hitung.js';
import { bukaLagi, mulaiBaru } from '../js/riwayat.js';

const catatan = (nama) => ({
  orang: [{ id: 'a', nama: 'A' }],
  belanja: [{ id: nama, nama, harga: 1000, penalang: [], peserta: ['a'] }],
});
const kosong = { orang: [], belanja: [] };
const barang = (data) => data.riwayat.map((r) => r.belanja[0].nama);

test('mulai baru memindahkan catatan ke urutan teratas riwayat', () => {
  let data = mulaiBaru({ ...catatan('satu'), riwayat: [] });
  data = mulaiBaru({ ...data, ...catatan('dua') });
  assert.deepEqual([data.orang, data.belanja, barang(data)], [[], [], ['dua', 'satu']]);
  assert.ok(dataSah(data));
});

test('catatan kosong tidak masuk riwayat', () => {
  assert.deepEqual(mulaiBaru({ ...kosong, riwayat: [] }).riwayat, []);
});

test('membuka riwayat menukar catatan, tanpa ada yang hilang atau kembar', () => {
  const awal = mulaiBaru({ ...catatan('satu'), riwayat: [] });
  const [{ id, waktu }] = awal.riwayat;
  const dibuka = bukaLagi({ ...awal, ...catatan('dua') }, id);
  assert.equal(dibuka.belanja[0].nama, 'satu');
  assert.deepEqual(barang(dibuka), ['dua']);
  assert.ok(dataSah(dibuka));
  const [lagi] = mulaiBaru(dibuka).riwayat;
  assert.deepEqual([lagi.id, lagi.waktu], [id, waktu]);
});

test('dataSah: data lama tanpa riwayat diterima, riwayat rusak ditolak', () => {
  assert.ok(dataSah(kosong));
  const r = { id: 'x', waktu: 1, ...catatan('satu') };
  assert.ok(dataSah({ ...kosong, riwayat: [r] }));
  for (const riwayat of [null, 'x', {}, [null], [{ ...r, id: 1 }], [{ ...r, waktu: '1' }], [{ ...r, orang: [] }]]) {
    assert.equal(dataSah({ ...kosong, riwayat }), false);
  }
});
