import test from 'node:test';
import assert from 'node:assert/strict';

const KUNCI = 'bagi-rata:v1';
const kosong = { orang: [], belanja: [] };
const sah = { orang: [{ id: 'a', nama: 'A' }], belanja: [] };

// Seperti localStorage asli: isinya terlihat lewat Object.keys(), fungsinya tidak.
class Tiruan {
  constructor(isi = {}) {
    Object.assign(this, isi);
  }
  getItem(k) {
    return Object.hasOwn(this, k) ? this[k] : null;
  }
  setItem(k, v) {
    this[k] = String(v);
  }
  removeItem(k) {
    delete this[k];
  }
}
class Penuh extends Tiruan {
  setItem() {
    throw new Error('QuotaExceededError');
  }
}

// Modul dimuat ulang tiap kali, sama seperti halaman yang baru dibuka.
let ke = 0;
function buka(penyimpanan) {
  Object.defineProperty(globalThis, 'localStorage', { value: penyimpanan, configurable: true });
  return import(`../js/penyimpanan.js?${ke++}`);
}
const isi = (penyimpanan) => ({ ...penyimpanan });

test('data sah tersimpan dan terbaca lagi', async () => {
  const ls = new Tiruan();
  let p = await buka(ls);
  assert.deepEqual(await p.muat(), kosong);
  await p.simpan(sah);
  p = await buka(ls);
  assert.deepEqual(await p.muat(), sah);
  assert.deepEqual(Object.keys(ls), [KUNCI]);
});

test('kerusakan berturut-turut pada milidetik yang sama tidak saling menimpa', async (t) => {
  t.mock.method(Date, 'now', () => 1000);
  const ls = new Tiruan({ [KUNCI]: '{x', [`${KUNCI}:rusak`]: 'cadangan lama' });
  let p = await buka(ls);
  await assert.rejects(p.muat(), { disisihkan: true });
  assert.deepEqual(isi(ls), { [`${KUNCI}:rusak`]: 'cadangan lama', [`${KUNCI}:rusak:1000`]: '{x' });

  await p.simpan(sah);
  ls.setItem(KUNCI, ' null ');
  p = await buka(ls);
  await assert.rejects(p.muat(), { disisihkan: true });
  const dua = { [`${KUNCI}:rusak`]: 'cadangan lama', [`${KUNCI}:rusak:1000`]: '{x', [`${KUNCI}:rusak:1001`]: ' null ' };
  assert.deepEqual(isi(ls), dua);

  p = await buka(ls);
  assert.deepEqual(await p.muat(), kosong);
  assert.deepEqual(isi(ls), dua);
});

test('cadangan gagal: data asli tetap ada dan simpan() menolak sampai hapusSemua()', async () => {
  const ls = new Penuh({ [KUNCI]: '{x', lain: '1' });
  const p = await buka(ls);
  await assert.rejects(p.muat(), (e) => !e.disisihkan);
  // Ruang sudah lega, tetapi data asli tetap belum punya cadangan.
  Object.setPrototypeOf(ls, Tiruan.prototype);
  await assert.rejects(p.simpan(sah));
  assert.deepEqual(isi(ls), { [KUNCI]: '{x', lain: '1' });

  await p.hapusSemua();
  await p.simpan(sah);
  assert.deepEqual(isi(ls), { [KUNCI]: JSON.stringify(sah), lain: '1' });
});

test('hapusSemua() menghapus data dan semua cadangan, bukan milik aplikasi lain', async () => {
  const lain = { lain: '1', 'bagi-rata:v10': '2', 'bagi-rata': '3', 'x:bagi-rata:v1:rusak': '4' };
  const ls = new Tiruan({ ...lain, [KUNCI]: '{}', [`${KUNCI}:rusak`]: 'a', [`${KUNCI}:rusak:1`]: 'b', [`${KUNCI}:rusak:2`]: 'c' });
  const p = await buka(ls);
  await p.hapusSemua();
  assert.deepEqual(isi(ls), lain);
});
