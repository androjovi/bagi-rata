// Logika murni riwayat. Satu catatan hanya ada di satu tempat: sedang aktif, atau di data.riwayat.
// data = { orang, belanja, id?, waktu?, riwayat: [{ id, waktu, orang, belanja }] }

export function mulaiBaru({ riwayat, ...catatan }) {
  if (catatan.orang.length) {
    // id dan waktu lama dipertahankan kalau catatan ini pernah masuk riwayat.
    riwayat = [{ id: crypto.randomUUID(), waktu: Date.now(), ...catatan }, ...riwayat];
  }
  return { orang: [], belanja: [], riwayat };
}

export function bukaLagi(data, id) {
  const { riwayat } = mulaiBaru(data);
  return { ...riwayat.find((r) => r.id === id), riwayat: riwayat.filter((r) => r.id !== id) };
}
