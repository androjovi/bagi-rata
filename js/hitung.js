// Logika murni: tidak menyentuh DOM maupun penyimpanan, jadi bisa dipakai ulang di server.
//
// data = {
//   orang:   [{ id, nama }],
//   belanja: [{ id, nama, harga, penalang: [{ id, jumlah }], peserta: [idOrang],
//              bagian: [{ id, jumlah }] }],  opsional, harga tiap peserta; tanpa ini harga dibagi rata
//   riwayat: catatan lama, lihat riwayat.js
// }
// Semua uang berupa rupiah bulat. Penalang kosong = tiap peserta bayar bagiannya sendiri ke penjual.

const HARGA_MAKS = 999_999_999_999;

export function bagi(total, ids) {
  const dasar = Math.floor(total / ids.length);
  const sisa = total % ids.length;
  // Sisa pembulatan dibebankan Rp1 ke urutan pertama dst. supaya jumlahnya tetap pas.
  return ids.map((id, i) => ({ id, jumlah: dasar + (i < sisa ? 1 : 0) }));
}

export function periksaBelanja({ nama, harga, penalang, peserta, bagian }) {
  if (!nama) return 'Isi dulu nama barangnya.';
  if (!peserta.length) return 'Pilih minimal satu orang yang ikut patungan.';
  if (bagian) {
    if (bagian.some((p) => !Number.isInteger(p.jumlah) || p.jumlah <= 0)) {
      return 'Isi harga tiap orang yang dicentang dengan angka bulat, contoh 15.000.';
    }
    if (bagian.reduce((t, p) => t + p.jumlah, 0) !== harga) return 'Jumlah harga tiap orang harus sama dengan total.';
  }
  if (!Number.isInteger(harga) || harga <= 0) return 'Isi harga dengan angka bulat, contoh 15.000.';
  if (harga > HARGA_MAKS) return 'Harga terlalu besar.';
  if (penalang.some((p) => !Number.isInteger(p.jumlah) || p.jumlah <= 0)) {
    return 'Isi jumlah yang ditombokin tiap orang dengan angka bulat, contoh 15.000.';
  }
  const ditombokin = penalang.reduce((t, p) => t + p.jumlah, 0);
  if (penalang.length && ditombokin !== harga) return 'Total yang ditombokin harus sama dengan harga.';
  return '';
}

// Untuk data dari luar (penyimpanan, nanti API): bentuk apa pun boleh masuk, tidak pernah melempar error.
export function dataSah(data) {
  // Data dari sebelum ada riwayat tetap sah.
  const { riwayat = [] } = data ?? {};
  return (
    catatanSah(data) && Array.isArray(riwayat) &&
    riwayat.every((r) => catatanSah(r) && typeof r.id === 'string' && Number.isFinite(r.waktu))
  );
}

function catatanSah(data) {
  if (!Array.isArray(data?.orang) || !Array.isArray(data.belanja)) return false;
  const teks = (x) => typeof x === 'string' && x !== '';
  if (!data.orang.every((o) => teks(o?.id) && teks(o.nama))) return false;
  const dikenal = new Set(data.orang.map((o) => o.id));
  if (dikenal.size !== data.orang.length) return false;
  const idSah = (ids) => new Set(ids).size === ids.length && ids.every((id) => dikenal.has(id));
  const bagianSah = ({ bagian, peserta }) =>
    bagian === undefined ||
    (Array.isArray(bagian) && bagian.length === peserta.length &&
      idSah(bagian.map((p) => p?.id)) && bagian.every((p) => peserta.includes(p.id)));
  return data.belanja.every(
    (b) =>
      teks(b?.id) && teks(b.nama) && Array.isArray(b.peserta) && Array.isArray(b.penalang) &&
      idSah(b.peserta) && idSah(b.penalang.map((p) => p?.id)) && bagianSah(b) && !periksaBelanja(b),
  );
}

export function hitung({ orang, belanja }) {
  const perOrang = new Map(
    orang.map((o) => [o.id, { ...o, bagian: 0, nombokin: 0, bayarSendiri: 0, saldo: 0 }]),
  );
  // Kelebihan bayar tiap orang akibat pembulatan; yang paling sedikit dapat giliran sisa berikutnya.
  const lebih = new Map(orang.map((o) => [o.id, 0]));
  const utang = [];
  for (const b of belanja) {
    const saldo = new Map(orang.map((o) => [o.id, 0]));
    const giliran = [...b.peserta].sort((x, y) => lebih.get(x) - lebih.get(y));
    for (const { id, jumlah } of b.bagian ?? bagi(b.harga, giliran)) {
      const o = perOrang.get(id);
      if (!b.bagian) lebih.set(id, lebih.get(id) + jumlah - b.harga / b.peserta.length);
      o.bagian += jumlah;
      if (b.penalang.length) saldo.set(id, -jumlah);
      else o.bayarSendiri += jumlah;
    }
    for (const { id, jumlah } of b.penalang) {
      const o = perOrang.get(id);
      o.nombokin += jumlah;
      saldo.set(id, saldo.get(id) + jumlah);
    }
    for (const [id, n] of saldo) perOrang.get(id).saldo += n;
    utang.push(...pasangkan(saldo));
  }
  const hasil = [...perOrang.values()];
  return {
    total: belanja.reduce((t, b) => t + b.harga, 0),
    perOrang: hasil,
    transfer: gabungkan(utang, orang),
  };
}

// Memasangkan yang kurang bayar dengan yang nombokin, dalam satu belanja.
function pasangkan(saldo) {
  const urut = (tanda) =>
    [...saldo].filter(([, n]) => n * tanda > 0).map(([id, n]) => ({ id, sisa: n * tanda }));
  const bayar = urut(-1);
  const terima = urut(1);
  const utang = [];
  while (bayar.length && terima.length) {
    const jumlah = Math.min(bayar[0].sisa, terima[0].sisa);
    utang.push({ dari: bayar[0].id, ke: terima[0].id, jumlah });
    if (!(bayar[0].sisa -= jumlah)) bayar.shift();
    if (!(terima[0].sisa -= jumlah)) terima.shift();
  }
  return utang;
}

// Utang ke orang yang sama dijumlah dan utang dua arah dipotong, tapi tidak pernah dialihkan ke
// orang ketiga: tiap orang hanya membayar penalang dari belanja yang ia ikuti.
function gabungkan(utang, orang) {
  const jumlah = (dari, ke) =>
    utang.reduce((t, u) => (u.dari === dari && u.ke === ke ? t + u.jumlah : t), 0);
  return orang.flatMap(({ id: dari }) =>
    orang
      .map(({ id: ke }) => ({ dari, ke, jumlah: jumlah(dari, ke) - jumlah(ke, dari) }))
      .filter((t) => t.jumlah > 0),
  );
}

// Untuk ditampilkan: transfer dikumpulkan per penerima, mengikuti urutan orang.
export function perPenerima(transfer, orang) {
  return orang
    .map(({ id: ke }) => {
      const pembayar = transfer.filter((t) => t.ke === ke);
      return { ke, total: pembayar.reduce((t, x) => t + x.jumlah, 0), pembayar };
    })
    .filter((k) => k.pembayar.length);
}
