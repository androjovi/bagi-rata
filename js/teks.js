import { hitung, perPenerima } from './hitung.js';

export const angka = (n) => n.toLocaleString('id-ID');
export const rupiah = (n) => `Rp${angka(n)}`;

// Hanya bentuk yang jelas yang dibaca. NaN berarti teksnya meragukan dan harus ditolak, bukan ditebak.
export function keAngka(teks) {
  const t = teks.trim().replace(/^rp\.?\s*/i, '');
  if (/^(\d+|\d{1,3}(\.\d{3})+)(,00|,-)?$/.test(t)) return Number(t.split(',')[0].replaceAll('.', ''));
  if (/^\d{1,3}(,\d{3})+$/.test(t)) return Number(t.replaceAll(',', ''));
  return t ? NaN : 0;
}

// Menyusun ulang titik ribuan setelah satu ketikan. Isi kolom sebelum dan sesudahnya berupa { teks, kursor }.
// Hasilnya null kalau teks harus dibiarkan: user mengetik selain digit, atau isi sebelumnya belum sah.
export function susunTitik(lama, baru) {
  // Waktu regex di bawah kuadratik, jadi tempelan yang sangat panjang bisa membuat halaman macet.
  if (baru.teks.length > 30) return null;
  const digit = (teks) => teks.replace(/\D/g, '');
  if (keAngka(lama.teks) !== Number(digit(lama.teks))) return null;
  if (/\D/.test(baru.teks.slice(lama.kursor, baru.kursor))) return null;
  if (!/^(rp\.?\s*)?[\d.,]*$/i.test(baru.teks)) return null;
  // Nol di depan dipertahankan: `10.500` tanpa angka 1 harus bisa menjadi `20.500`.
  const teks = digit(baru.teks).replace(/\B(?=(\d{3})+$)/g, '.');
  let kursor = 0;
  for (let sisa = digit(baru.teks.slice(0, baru.kursor)).length; sisa > 0; kursor++) if (teks[kursor] !== '.') sisa--;
  return { teks, kursor };
}

export function teksHasil(data) {
  const { total, perOrang, transfer } = hitung(data);
  const nama = new Map(data.orang.map((o) => [o.id, o.nama]));
  const baris = ['*Bagi Rata*', `Total belanja: ${rupiah(total)}`, '', '*Belanja*'];
  for (const b of data.belanja) {
    const penalang = b.penalang.length
      ? `ditombokin ${b.penalang.map((p) => nama.get(p.id)).join(', ')}`
      : 'bayar masing-masing';
    const untuk = b.bagian
      ? b.bagian.map((p) => `${nama.get(p.id)} ${rupiah(p.jumlah)}`)
      : b.peserta.map((id) => nama.get(id));
    baris.push(`- ${b.nama}: ${rupiah(b.harga)}, ${penalang}, untuk ${untuk.join(', ')}`);
  }
  baris.push('', '*Bagian tiap orang*');
  for (const o of perOrang) baris.push(`- ${o.nama}: ${rupiah(o.bagian)}`);
  const langsung = perOrang.filter((o) => o.bayarSendiri);
  if (langsung.length) {
    baris.push('', '*Bayar sendiri ke penjual*');
    for (const o of langsung) baris.push(`- ${o.nama}: ${rupiah(o.bayarSendiri)}`);
  }
  if (transfer.length) {
    baris.push('', '*Yang harus diganti*');
    perPenerima(transfer, data.orang).forEach((k, i) => {
      if (i) baris.push('');
      baris.push(`Bayar ke ${nama.get(k.ke)} (${rupiah(k.total)})`);
      for (const t of k.pembayar) baris.push(`- ${nama.get(t.dari)}: ${rupiah(t.jumlah)}`);
    });
  }
  return baris.join('\n');
}
