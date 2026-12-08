// ingatan-fungsi.js - Cuma bedah ingatan, gak ada DB
// DB-nya pake db-mesin.js, lewat Otak Kecil
// PATOKAN: otak-kecil.js Manajer - panggil perintahLemari(teks, vec) dan bedahPerintah(teks, vec)

import * as DB from './db-mesin.js';

const DAFTAR_LACI = ["nama", "suka", "hobi", "kota", "pekerjaan", "perasaan", "catatan_mentah"];

function bersihNilai(v) {
  if (!v) return "";
  let s = String(v).trim();
  s = s.split(/, saya |, aku | dan saya | dan aku | saya suka | aku suka/)[0];
  return s.trim().replace(/\?+$/g, "").replace(/\.+$/g, "").replace(/,$/g, "").trim();
}

function samaNilai(a, b) { return String(a).toLowerCase().trim() === String(b).toLowerCase().trim(); }

// BARU: ambil kata target dari perintah hapus / lupakan / ubah / tambah
// Contoh: "lupakan kopi" -> "kopi", "hapus kopi dari suka" -> "kopi", "lupakan saya suka kopi" -> "kopi"
function ambilTarget(teks) {
  if (!teks) return "";
  let t = String(teks).toLowerCase().trim();
  // Buang kata perintah di depan
  t = t.replace(/^(tolong\s+|coba\s+|mavix\s+|bos\s+)/, "");
  t = t.replace(/^(lupakan|lupa|hapus|ubah|ganti|tambah)\s+/, "");
  // Buang kata penghubung
  t = t.replace(/^(saya\s+suka|aku\s+suka|saya\s+|aku\s+)/, "");
  t = t.replace(/\s+dari\s+\w+$/, "");
  t = t.replace(/\s+di\s+\w+$/, "");
  t = t.replace(/\s+ke\s+\w+$/, "");
  // Ambil kata terakhir yang penting, kalau masih panjang ambil 2 kata terakhir
  t = t.replace(/[.,!?]+/g, " ").replace(/\s+/g, " ").trim();
  if (!t) return "";
  const kata = t.split(" ");
  // Kalau "saya suka kopi" -> ambil "kopi", kalau "kopi" -> "kopi"
  if (kata.length > 2) return kata.slice(-2).join(" ").trim();
  if (kata.length === 2) {
    // "suka kopi" -> "kopi", "kopi panas" -> "kopi panas"
    if (kata[0] === "suka" || kata[0] === "hobi") return kata[1];
    return t;
  }
  return t;
}

// Cari laci paling mirip pake Embedding, bukan if
export async function cariLaciPalingMirip(teks, vec) {
  if (!vec) return { laci: "catatan_mentah", skor: 0 };
  let terbaik = { laci: "catatan_mentah", skor: 0 };
  const semuaLaci = await DB.ambilSemuaLaci();
  for (let l of semuaLaci) {
    if (!l.vec) continue;
    const s = DB.cosine(vec, l.vec);
    // DIPERBAIKI: Manajer simpan topik, bukan cuma laci. Baca dua-duanya.
    const namaLaci = l.topik || l.laci || "catatan_mentah";
    if (s > terbaik.skor) terbaik = { laci: namaLaci, skor: s };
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
  if (!bersih || bersih.length < 3) return null;
  const { laci } = await cariLaciPalingMirip(teks, vec);
  let lama = await DB.ambilCatatan(laci);
  if (!Array.isArray(lama)) lama = [];
  // Laci yang cuma 1 isi: nama, kota, pekerjaan, perasaan - timpa aja, jangan numpuk
  if (laci === "nama" || laci === "kota" || laci === "pekerjaan" || laci === "perasaan") {
    await DB.simpanLaci(laci, [bersih]);
    return "Siap Bos, sudah disimpan di " + laci + ".";
  }
  // Laci yang banyak isi: suka, hobi, catatan_mentah - tambah kalau belum ada
  // DIPERBAIKI: simpan bersih, bukan teks mentah, supaya Embedding tidak kotor
  if (!lama.some(x => samaNilai(x, bersih))) {
    lama.push(bersih);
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

  const target = ambilTarget(teks);
  const targetBersih = DB.teksBersih ? DB.teksBersih(target) : target.toLowerCase().trim();
  const { laci } = await cariLaciPalingMirip(teks, vec);
  let lama = await DB.ambilCatatan(laci);
  if (!Array.isArray(lama)) lama = [];

  if (adaLupakan) {
    // DIPERBAIKI: hapus pakai target "kopi", bukan bandingkan kalimat utuh "lupakan kopi"
    if (!targetBersih) return "Siap Bos, mau lupakan apa Bos?";
    for (let l of DAFTAR_LACI) {
      let isi = await DB.ambilCatatan(l);
      if (!Array.isArray(isi)) continue;
      isi = isi.filter(x => {
        const xb = DB.teksBersih ? DB.teksBersih(x) : String(x).toLowerCase();
        return !xb.includes(targetBersih) && !targetBersih.includes(xb);
      });
      await DB.simpanLaci(l, isi);
    }
    return "Siap Bos, sudah dilupakan.";
  }
  if (adaHapus) {
    // DIPERBAIKI: sama, hapus pakai target, bukan kalimat utuh
    if (!targetBersih) return "Siap Bos, mau hapus apa Bos?";
    lama = lama.filter(x => {
      const xb = DB.teksBersih ? DB.teksBersih(x) : String(x).toLowerCase();
      return !xb.includes(targetBersih);
    });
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
