// ingatan-fungsi.js - Cuma bedah ingatan, gak ada DB
// DB-nya pake db-mesin.js, lewat Otak Kecil

import * as DB from './db-mesin.js';

const DAFTAR_LACI = ["nama", "suka", "hobi", "kota", "pekerjaan", "perasaan", "catatan_mentah"];

function bersihNilai(v) {
  if (!v) return "";
  let s = String(v).trim();
  s = s.split(/, saya |, aku | dan saya | dan aku | saya suka | aku suka/)[0];
  return s.trim().replace(/\?+$/g, "").replace(/\.+$/g, "").replace(/,$/g, "").trim();
}

function samaNilai(a, b) { return String(a).toLowerCase().trim() === String(b).toLowerCase().trim(); }

// Cari laci paling mirip pake Embedding, bukan if
export async function cariLaciPalingMirip(teks, vec) {
  if (!vec) return { laci: "catatan_mentah", skor: 0 };
  let terbaik = { laci: "catatan_mentah", skor: 0 };
  const semuaLaci = await DB.ambilSemuaLaci();
  for (let l of semuaLaci) {
    if (!l.vec) continue;
    const s = DB.cosine(vec, l.vec);
    if (s > terbaik.skor) terbaik = { laci: l.laci, skor: s };
  }
  // Contoh laci - buat patokan kalau lemari masih kosong
  const contohLaci = { nama: "nama saya budi", suka: "saya suka kopi", hobi: "hobi saya mancing", kota: "saya tinggal di johor", pekerjaan: "kerja saya programmer", perasaan: "saya sedang sedih" };
  for (let k of Object.keys(contohLaci)) {
    const v = await DB.vecDari(contohLaci[k]);
    const s = DB.cosine(vec, v);
    if (s > terbaik.skor) terbaik = { laci: k, skor: s };
  }
  if (terbaik.skor < 0.6) return { laci: "catatan_mentah", skor: terbaik.skor };
  return terbaik;
}

// Simpan ingatan baru - contoh: "aku suka kopi" -> laci "suka"
export async function bedahPerintah(teks, vec) {
  const bersih = bersihNilai(teks);
  if (!bersih || bersih.length < 3) return;
  const { laci } = await cariLaciPalingMirip(teks, vec);
  let lama = await DB.ambilCatatan(laci);
  // Laci yang cuma 1 isi: nama, kota, pekerjaan, perasaan - timpa aja, jangan numpuk
  if (laci === "nama" || laci === "kota" || laci === "pekerjaan" || laci === "perasaan") {
    await DB.simpanLaci(laci, [bersih]);
    return "Siap Bos, sudah disimpan di " + laci + ".";
  }
  // Laci yang banyak isi: suka, hobi, catatan_mentah - tambah kalau belum ada
  if (!lama.some(x => samaNilai(x, teks))) {
    lama.push(teks);
    if (laci === "catatan_mentah" && lama.length > 20) lama = lama.slice(-20);
    await DB.simpanLaci(laci, lama);
    return "Siap Bos, sudah disimpan.";
  }
  return null;
}

// Perintah ubah / hapus / lupakan - contoh: "lupakan kopi", "hapus kopi dari suka"
export async function perintahLemari(teks, vec) {
  const t = teks.toLowerCase();
  const adaUbah = t.includes("ubah") || t.includes("ganti");
  const adaHapus = t.includes("hapus");
  const adaLupakan = t.includes("lupakan") || t.includes("lupa");
  const adaTambah = t.includes("tambah");

  if (!adaUbah && !adaHapus && !adaLupakan && !adaTambah) return null;

  const { laci } = await cariLaciPalingMirip(teks, vec);
  let lama = await DB.ambilCatatan(laci);

  if (adaLupakan) {
    for (let l of DAFTAR_LACI) {
      let isi = await DB.ambilCatatan(l);
      isi = isi.filter(x => !DB.teksBersih(teks).includes(DB.teksBersih(x)) && !DB.teksBersih(x).includes(DB.teksBersih(teks)));
      await DB.simpanLaci(l, isi);
    }
    return "Siap Bos, sudah dilupakan.";
  }
  if (adaHapus) {
    lama = lama.filter(x => !DB.teksBersih(teks).includes(DB.teksBersih(x)));
    await DB.simpanLaci(laci, lama);
    return "Siap Bos, sudah dihapus dari " + laci + ".";
  }
  if (adaTambah) {
    const baru = bersihNilai(teks);
    if (baru && !lama.some(x => samaNilai(x, baru))) lama.push(baru);
    await DB.simpanLaci(laci, lama);
    return "Siap Bos, sudah ditambah ke " + laci + ".";
  }
  if (adaUbah) {
    if (lama.length) lama[0] = bersihNilai(teks);
    await DB.simpanLaci(laci, lama);
    return "Siap Bos, sudah diubah di " + laci + ".";
  }
  return null;
}
