// Satu-satunya file yang tahu data disimpan di mana. Untuk pindah ke database,
// ganti isi muat(), simpan(), dan hapusSemua() dengan fetch ke API; semuanya sudah async.
import { dataSah } from './hitung.js';

const KUNCI = 'bagi-rata:v1';
const CADANGAN = `${KUNCI}:rusak`;
// Tetap false kalau data lama belum terbaca dan belum disisihkan, supaya simpan() tidak menimpanya.
let bolehSimpan = false;

// Error-nya membawa `disisihkan: true` kalau data rusak sudah aman di kunci cadangan.
export async function muat() {
  const isi = localStorage.getItem(KUNCI);
  let data = { orang: [], belanja: [] };
  try {
    if (isi) data = JSON.parse(isi);
    if (!dataSah(data)) throw new Error('Bentuk data tidak sah');
  } catch (e) {
    let waktu = Date.now();
    while (localStorage.getItem(`${CADANGAN}:${waktu}`) !== null) waktu++;
    localStorage.setItem(`${CADANGAN}:${waktu}`, isi);
    localStorage.removeItem(KUNCI);
    bolehSimpan = true;
    throw Object.assign(e, { disisihkan: true });
  }
  bolehSimpan = true;
  return data;
}

export async function simpan(data) {
  if (!bolehSimpan) throw new Error('Data lama belum disisihkan');
  localStorage.setItem(KUNCI, JSON.stringify(data));
}

// Dipanggil saat tab lain mengubah data, supaya tab ini tidak menimpanya dengan data lama.
export function saatDiubahTabLain(panggil) {
  addEventListener('storage', (e) => {
    if (e.key === KUNCI) panggil();
  });
}

export async function hapusSemua() {
  // Di GitHub Pages, localStorage dipakai bersama aplikasi lain, jadi jangan pakai clear().
  for (const k of Object.keys(localStorage)) {
    if (k === KUNCI || k.startsWith(CADANGAN)) localStorage.removeItem(k);
  }
  bolehSimpan = true;
}
