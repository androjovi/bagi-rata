import { hitung, periksaBelanja, perPenerima } from './hitung.js';
import { hapusSemua, muat, saatDiubahTabLain, simpan } from './penyimpanan.js';
import { bukaLagi, mulaiBaru } from './riwayat.js';
import { angka, keAngka, rupiah, susunTitik, teksHasil } from './teks.js';

const $ = (id) => document.getElementById(id);
const form = $('form-belanja');
let data = { orang: [], belanja: [], riwayat: [] };
let idEdit = null;

// Teks selalu masuk lewat append(), tidak pernah innerHTML, jadi nama dari pengguna aman.
function el(tag, props = {}, ...isi) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...isi);
  return e;
}
const nama = (id) => data.orang.find((o) => o.id === id).nama;
const baris = (kiri, kanan) =>
  el('li', { className: 'baris' }, el('span', {}, kiri), kanan);

// Yang baru atau berubah sejak tampilan terakhir disorot sebentar.
let nilaiLama = null;
let nilaiBaru;
// Saat halaman dibuka atau catatan diganti, semua isinya baru, jadi tidak ada yang perlu disorot.
let gantiIsi = true;
function sorot(e, kunci, nilai, boleh = !gantiIsi) {
  if (boleh && nilaiLama && nilaiLama.get(kunci) !== nilai) e.classList.add('sorot');
  nilaiBaru.set(kunci, nilai);
  return e;
}
const uang = (kunci, n) => sorot(el('strong', {}, rupiah(n)), kunci, n);

async function perbarui() {
  render();
  try {
    await simpan(data);
    $('galat').textContent = '';
  } catch {
    $('galat').textContent = 'Perubahan belum tersimpan di browser ini. Salin hasilnya sebelum menutup halaman.';
  }
}

function render() {
  nilaiBaru = new Map();
  renderOrang();
  renderBelanja();
  renderHasil();
  renderRiwayat();
  nilaiLama = nilaiBaru;
  gantiIsi = false;
}

function renderOrang() {
  $('daftar-orang').replaceChildren(
    ...data.orang.map((o) => {
      const hapus = el('button', { type: 'button', className: 'teks', ariaLabel: `Hapus ${o.nama}` }, '×');
      hapus.onclick = () => {
        const dipakai = data.belanja.find(
          (b) => b.peserta.includes(o.id) || b.penalang.some((p) => p.id === o.id),
        );
        if (dipakai) {
          $('pesan-orang').textContent = `${o.nama} masih tercatat di "${dipakai.nama}". Ubah atau hapus belanja itu dulu.`;
          return;
        }
        const pilihan = bacaPilihan();
        data.orang = data.orang.filter((x) => x !== o);
        $('pesan-orang').textContent = '';
        renderPilihan(pilihan);
        perbarui();
        $('nama-orang').focus();
      };
      return el('li', { className: 'chip' }, o.nama, hapus);
    }),
  );
  $('kosong-orang').hidden = data.orang.length > 0;
  form.hidden = !data.orang.length;
  $('kosong-form').hidden = data.orang.length > 0;
}

function renderBelanja() {
  $('daftar-belanja').replaceChildren(
    ...data.belanja.map((b) => {
      const ubah = el('button', { type: 'button', className: 'teks', ariaLabel: `Ubah ${b.nama}` }, 'Ubah');
      ubah.onclick = () => isiForm(b);
      const hapus = el('button', { type: 'button', className: 'teks', ariaLabel: `Hapus ${b.nama}` }, 'Hapus');
      hapus.onclick = () => {
        data.belanja = data.belanja.filter((x) => x !== b);
        if (idEdit === b.id) isiForm();
        perbarui();
        $('judul-belanja').focus();
      };
      const penalang = b.penalang.length
        ? `Ditombokin ${b.penalang.map((p) => (b.penalang.length > 1 ? `${nama(p.id)} ${rupiah(p.jumlah)}` : nama(p.id))).join(', ')}`
        : 'Bayar masing-masing';
      const dibagi = b.bagian
        ? `Harga beda: ${b.bagian.map((p) => `${nama(p.id)} ${rupiah(p.jumlah)}`).join(', ')}`
        : `Dibagi ${b.peserta.length} orang: ${b.peserta.map(nama).join(', ')}`;
      const li = el(
        'li',
        {},
        el('div', { className: 'baris' }, el('span', {}, b.nama), el('strong', {}, rupiah(b.harga))),
        el(
          'div',
          { className: 'rincian' },
          el('p', { className: 'redup' }, `${penalang}. ${dibagi}.`),
          ubah,
          hapus,
        ),
      );
      return sorot(li, `belanja:${b.id}`, JSON.stringify(b));
    }),
  );
  $('kosong-belanja').hidden = data.belanja.length > 0;
}

function renderRiwayat() {
  $('daftar-riwayat').replaceChildren(
    ...data.riwayat.map((r) => {
      const barang = r.belanja.map((b) => b.nama);
      const judul = barang.slice(0, 3).join(', ') + (barang.length > 3 ? ` +${barang.length - 3} lagi` : '') || 'Belum ada belanja';
      const tanggal = new Date(r.waktu).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
      const buka = el('button', { type: 'button', className: 'teks', ariaLabel: `Buka ${judul}, ${tanggal}` }, 'Buka');
      buka.onclick = () => {
        const adaCatatan = data.orang.length > 0;
        gantiCatatan(bukaLagi(data, r.id), adaCatatan ? 'Catatan sebelumnya disimpan di riwayat.' : '');
        $('judul-hasil').focus();
      };
      const hapus = el('button', { type: 'button', className: 'teks', ariaLabel: `Hapus ${judul}, ${tanggal}` }, 'Hapus');
      hapus.onclick = () => {
        if (!confirm(`Hapus "${judul}" dari riwayat? Tidak bisa dikembalikan.`)) return;
        data.riwayat = data.riwayat.filter((x) => x !== r);
        $('pesan-riwayat').textContent = '';
        perbarui();
        $('judul-riwayat').focus();
      };
      const li = el(
        'li',
        {},
        el('div', { className: 'baris' }, el('span', {}, judul), el('strong', {}, rupiah(r.belanja.reduce((t, b) => t + b.harga, 0)))),
        el('div', { className: 'rincian' }, el('p', { className: 'redup' }, `${tanggal}, ${r.orang.length} orang`), buka, hapus),
      );
      return sorot(li, `riwayat:${r.id}`, r.id, true);
    }),
  );
  $('kosong-riwayat').hidden = data.riwayat.length > 0;
}

function renderHasil() {
  const { total, perOrang, transfer } = hitung(data);
  const ada = data.belanja.length > 0;
  $('kosong-hasil').hidden = ada;
  $('hasil').hidden = !ada;
  $('teks-manual').hidden = true;
  $('pesan-salin').textContent = '';
  $('total').replaceChildren(uang('total', total));
  $('transfer').replaceChildren(
    ...(transfer.length
      ? perPenerima(transfer, data.orang).map((k) =>
          el(
            'div',
            {},
            el('h4', { className: 'baris' }, el('span', {}, `Bayar ke ${nama(k.ke)}`), uang(`ke:${k.ke}`, k.total)),
            el('ul', {}, ...k.pembayar.map((t) => baris(nama(t.dari), uang(`transfer:${t.dari}:${t.ke}`, t.jumlah)))),
          ),
        )
      : [el('p', {}, 'Tidak ada yang perlu saling ganti.')]),
  );
  $('per-orang').replaceChildren(
    ...perOrang.map((o) => {
      const rinci = [];
      if (o.nombokin) rinci.push(`nombokin ${rupiah(o.nombokin)}`);
      if (o.bayarSendiri) rinci.push(`bayar sendiri ke penjual ${rupiah(o.bayarSendiri)}`);
      if (o.saldo > 0) rinci.push(`terima bersih ${rupiah(o.saldo)}`);
      if (o.saldo < 0) rinci.push(`bayar bersih ${rupiah(-o.saldo)}`);
      const li = baris(o.nama, uang(`bagian:${o.id}`, o.bagian));
      if (rinci.length) li.append(el('p', { className: 'redup' }, rinci.join(', ')));
      return li;
    }),
  );
}

const dicentang = (grup) => [...$(grup).querySelectorAll(':checked')].map((c) => c.value);
const bacaBagian = () => dicentang('pilih-peserta').map((id) => ({ id, jumlah: keAngka($(`bagian-${id}`).value) }));
const totalBagian = () => bacaBagian().reduce((t, p) => t + p.jumlah, 0);

// Pilihan di form: siapa yang ikut, siapa yang nombokin (id -> jumlah), harga tiap orang kalau beda,
// dan teks asli semua kolom jumlahnya.
function bacaPilihan() {
  return {
    peserta: dicentang('pilih-peserta'),
    penalang: dicentang('pilih-penalang').map((id) => ({ id, jumlah: keAngka($(`jumlah-${id}`).value) })),
    bagian: $('harga-beda').checked ? bacaBagian() : undefined,
    teks: Object.fromEntries([...form.querySelectorAll('fieldset .uang')].map((i) => [i.id, i.value])),
  };
}

function renderPilihan({ peserta, penalang, bagian = [], teks = {} }) {
  const pilihan = (o, checked, id, jumlah, placeholder, ariaLabel) =>
    el(
      'div',
      { className: 'penalang' },
      el('label', { className: 'chip' }, el('input', { type: 'checkbox', value: o.id, checked }), o.nama),
      el('input', {
        id,
        className: 'uang',
        inputMode: 'numeric',
        autocomplete: 'off',
        placeholder,
        ariaLabel,
        value: teks[id] ?? (jumlah ? angka(jumlah) : ''),
      }),
    );
  $('pilih-peserta').replaceChildren(
    ...data.orang.map((o) => {
      const p = bagian.find((x) => x.id === o.id);
      return pilihan(o, peserta.includes(o.id), `bagian-${o.id}`, p?.jumlah, 'Harga (Rp)', `Harga untuk ${o.nama}`);
    }),
  );
  $('pilih-penalang').replaceChildren(
    ...data.orang.map((o) => {
      const p = penalang.find((x) => x.id === o.id);
      return pilihan(o, Boolean(p), `jumlah-${o.id}`, p?.jumlah, 'Jumlah (Rp)', `Jumlah yang ditombokin ${o.nama}`);
    }),
  );
  tampilkanJumlah();
  tampilkanSemua();
}

function tampilkanJumlah() {
  const beda = $('harga-beda').checked;
  const atur = (grup, perlu) => {
    for (const d of $(grup).children) {
      d.querySelector('.uang').hidden = !perlu || !d.querySelector('[type=checkbox]').checked;
    }
  };
  // Kolom jumlah hanya perlu kalau yang nombokin lebih dari satu; kalau satu, ia menanggung seluruh harga.
  atur('pilih-penalang', dicentang('pilih-penalang').length > 1);
  atur('pilih-peserta', beda);
  $('harga').hidden = $('harga').labels[0].hidden = beda;
  $('total-beda').hidden = !beda;
  tampilkanTotal();
}

function tampilkanTotal() {
  const total = totalBagian();
  $('total-beda').lastChild.textContent = Number.isSafeInteger(total) ? rupiah(total) : '-';
}

function tampilkanSemua() {
  const dipilih = $('pilih-peserta').querySelectorAll(':checked').length;
  $('semua').checked = dipilih > 0 && dipilih === data.orang.length;
  $('semua').indeterminate = dipilih > 0 && dipilih < data.orang.length;
  $('jumlah-dipilih').textContent = `${dipilih} dari ${data.orang.length} dipilih`;
}

function isiForm(b) {
  idEdit = b?.id ?? null;
  $('nama-barang').value = b?.nama ?? '';
  $('harga').value = b ? angka(b.harga) : '';
  $('harga-beda').checked = Boolean(b?.bagian);
  renderPilihan(b ?? { peserta: data.orang.map((o) => o.id), penalang: [] });
  $('judul-form').textContent = b ? `Ubah ${b.nama}` : 'Tambah belanja';
  $('simpan-belanja').textContent = b ? 'Simpan perubahan' : 'Tambah belanja';
  $('batal').hidden = !b;
  $('pesan-belanja').textContent = '';
  if (b) $('nama-barang').focus();
}

$('form-orang').onsubmit = (e) => {
  e.preventDefault();
  const pilihan = bacaPilihan();
  const kembar = [];
  let bertambah = false;
  for (const n of $('nama-orang').value.split(',').map((s) => s.trim()).filter(Boolean)) {
    if (data.orang.some((o) => o.nama.toLowerCase() === n.toLowerCase())) {
      kembar.push(n);
      continue;
    }
    const o = { id: crypto.randomUUID(), nama: n };
    data.orang.push(o);
    bertambah = true;
    // Saat mengubah belanja lama, orang baru tidak otomatis ikut patungan.
    if (!idEdit) pilihan.peserta.push(o.id);
  }
  $('pesan-orang').textContent = kembar.length
    ? `${kembar.join(', ')} sudah ada. Pakai nama lain.`
    : bertambah ? '' : 'Isi dulu namanya.';
  $('nama-orang').value = '';
  $('nama-orang').focus();
  if (!bertambah) return;
  renderPilihan(pilihan);
  perbarui();
};

form.onsubmit = (e) => {
  e.preventDefault();
  const { peserta, penalang, bagian } = bacaPilihan();
  const harga = bagian ? totalBagian() : keAngka($('harga').value);
  if (penalang.length === 1) penalang[0].jumlah = harga;
  const b = { id: idEdit ?? crypto.randomUUID(), nama: $('nama-barang').value.trim(), harga, penalang, peserta, ...(bagian && { bagian }) };
  const salah = periksaBelanja(b);
  $('pesan-belanja').textContent = salah;
  if (salah) return;
  if (idEdit) data.belanja = data.belanja.map((x) => (x.id === idEdit ? b : x));
  else data.belanja.push(b);
  isiForm();
  perbarui();
  $('nama-barang').focus();
};

let sebelumKetik;
function catatIsi({ target, isComposing }) {
  if (!isComposing) sebelumKetik = { teks: target.value, kursor: target.selectionStart };
}
function susunKolom({ target, inputType }) {
  if (!target.matches('.uang')) return;
  const hasil = susunTitik(sebelumKetik, { teks: target.value, kursor: target.selectionStart });
  if (!hasil) return;
  // Tombol Delete tepat di depan titik: kursor melewatinya, kalau tidak ia tertahan di situ.
  if (inputType === 'deleteContentForward' && hasil.teks[hasil.kursor] === '.') hasil.kursor++;
  target.value = hasil.teks;
  target.setSelectionRange(hasil.kursor, hasil.kursor);
}
form.addEventListener('beforeinput', catatIsi);
form.addEventListener('compositionstart', catatIsi);
form.addEventListener('input', (e) => {
  // Hanya ketikan dan hapusan; tempelan tidak disentuh.
  // Selama keyboard HP masih menyusun teks, isi kolom tidak boleh diganti: digitnya bisa masuk dua kali.
  if (!e.isComposing && /^(delete|insertText|insert(From)?Composition)/.test(e.inputType)) susunKolom(e);
  tampilkanTotal();
});
form.addEventListener('compositionend', (e) => {
  susunKolom(e);
  tampilkanTotal();
});
form.addEventListener('change', (e) => {
  if (e.target.matches('.uang')) rapikan(e.target);
  else {
    tampilkanJumlah();
    tampilkanSemua();
  }
});
function rapikan(input) {
  const n = keAngka(input.value);
  // Teks yang akan ditolak dibiarkan apa adanya supaya bisa dibetulkan.
  if (!Number.isSafeInteger(n)) return;
  input.value = n ? angka(n) : '';
}

$('harga-beda').onchange = (e) => {
  const total = totalBagian();
  if (!e.target.checked && Number.isSafeInteger(total) && total > 0) $('harga').value = angka(total);
};

$('semua').onchange = (e) => {
  for (const c of $('pilih-peserta').querySelectorAll('input[type=checkbox]')) c.checked = e.target.checked;
};

$('batal').onclick = () => {
  isiForm();
  $('judul-belanja').focus();
};

$('salin').onclick = async () => {
  const teks = teksHasil(data);
  try {
    await navigator.clipboard.writeText(teks);
    $('pesan-salin').textContent = 'Tersalin. Tinggal tempel di WhatsApp.';
  } catch {
    $('pesan-salin').textContent = 'Browser menolak menyalin otomatis. Salin teks di bawah ini.';
    $('teks-manual').value = teks;
    $('teks-manual').hidden = false;
    $('teks-manual').select();
  }
};

function gantiCatatan(baru, pesan) {
  data = baru;
  gantiIsi = true;
  $('pesan-orang').textContent = '';
  isiForm();
  perbarui();
  $('pesan-riwayat').textContent = pesan;
}

$('mulai-baru').onclick = () => {
  gantiCatatan(mulaiBaru(data), 'Catatan tadi disimpan di riwayat.');
  $('nama-orang').focus();
};

$('hapus-semua').onclick = async () => {
  if (!confirm('Hapus catatan ini, semua riwayat, dan salinan data lama yang tidak terbaca? Tidak bisa dikembalikan.')) return;
  try {
    await hapusSemua();
  } catch {
    $('galat').textContent = 'Data belum bisa dihapus dari browser ini. Coba lagi.';
    return;
  }
  gantiCatatan({ orang: [], belanja: [], riwayat: [] }, 'Semua data sudah dihapus.');
  $('nama-orang').focus();
};

saatDiubahTabLain(() => location.reload());
try {
  data = { riwayat: [], ...(await muat()) };
} catch (e) {
  $('galat').textContent = e.disisihkan
    ? 'Data lama tidak bisa dibaca. Salinannya disisihkan di browser ini, dan halaman dimulai dari kosong.'
    : 'Data lama tidak bisa dibaca dan belum bisa disisihkan. Perubahan di halaman ini tidak akan tersimpan.';
}
isiForm();
render();
$('memuat').hidden = true;
$('isi').hidden = false;
