// ingatan-fungsi.js - Cuma bedah ingatan, gak ada DB - v9 - PILIH B - VERSI WINDOW
// DB-nya pake db-mesin.js, lewat Otak Kecil
// PATOKAN: otak-kecil.js Manajer - panggil perintahLemari(teks, vec) dan bedahPerintah(teks, vec)
// LACI BARU 6: preferensi, hubungan, peristiwa, pengetahuan, instruksi, koreksi
// PROFIL PISAH: identitas + orang -> kotak profil, bukan lemari lagi
// PERBAIKAN v9: contoh laci di-cache, tidak panggil /catat 8x tiap ngomong

window.MAVIX = window.MAVIX || {};
const DB_INGATAN = window.MAVIX.DB || window.DB || {};

const DAFTAR_LACI = ["preferensi", "hubungan", "peristiwa", "pengetahuan", "instruksi", "koreksi"];
const DAFTAR_PROFIL = ["identitas", "orang"];
const PETA_LAMA_KE_BARU = {
  "nama": "identitas",
  "kota": "identitas",
  "pekerjaan": "identitas",
  "suka": "preferensi",
  "hobi": "preferensi",
  "perasaan": "peristiwa",
  "catatan_mentah": "pengetahuan"
};

function normalisasiLaci(laci) {
  if (!laci) return "pengetahuan";
  if (DAFTAR_LACI.includes(laci)) return laci;
  if (DAFTAR_PROFIL.includes(laci)) return laci;
  if (PETA_LAMA_KE_BARU[laci]) return PETA_LAMA_KE_BARU[laci];
  return "pengetahuan";
}

function bersihNilai(v) {
  if (!v) return "";
  let s = String(v).trim();
  s = s.split(/, saya |, aku | dan saya | dan aku | saya suka | aku suka/)[0];
  return s.trim().replace(/\?+$/g, "").replace(/\.+$/g, "").replace(/,$/g, "").trim();
}

function samaNilai(a, b) { return String(a).toLowerCase().trim() === String(b).toLowerCase().trim(); }

function ambilTarget(teks) {
  if (!teks) return "";
  let t = String(teks).toLowerCase().trim();
  t = t.replace(/^(tolong\s+|coba\s+|mavix\s+|bos\s+)/, "");
  t = t.replace(/^(lupakan|lupa|hapus|ubah|ganti|tambah)\s+/, "");
  t = t.replace(/^(saya\s+suka|aku\s+suka|saya\s+|aku\s+)/, "");
  t = t.replace(/\s+dari\s+\w+$/, "");
  t = t.replace(/\s+di\s+\w+$/, "");
  t = t.replace(/\s+ke\s+\w+$/, "");
  t = t.replace(/[.,!?]+/g, " ").replace(/\s+/g, " ").trim();
  if (!t) return "";
  const kata = t.split(" ");
  if (kata.length > 2) return kata.slice(-2).join(" ").trim();
  if (kata.length === 2) {
    if (kata[0] === "suka" || kata[0] === "hobi") return kata[1];
    return t;
  }
  return t;
}

// BARU v9 - cache vec contoh, biar tidak panggil /catat 8x tiap kali
let cacheVecContoh = null;
async function getVecContoh() {
  if (cacheVecContoh) return cacheVecContoh;
  const contohLaci = {
    identitas: "nama saya budi saya tinggal di johor kerja saya programmer",
    orang: "ibu saya namanya siti kawan saya namanya ali bos saya namanya sarah",
    preferensi: "saya suka kopi saya tidak suka pedas hobi saya mancing jawab singkat saja",
    hubungan: "sarah itu bos saya ali itu kawan saya siti itu ibu saya",
    peristiwa: "kemarin saya sedih kemarin saya rapat besok saya ketemu ali",
    pengetahuan: "harga kopi naik kabel usb itu di laci meja",
    instruksi: "kalau catat jadwal selalu tanya jam kalau jawab jangan dipotong jangan ngarang",
    koreksi: "bukan kopi tapi teh tadi salah jangan ulangi lagi yang benar itu teh"
  };
  cacheVecContoh = {};
  for (let k of Object.keys(contohLaci)) {
    try { cacheVecContoh[k] = await DB_INGATAN.vecDari(contohLaci[k]); } catch (e) { cacheVecContoh[k] = null; }
  }
  return cacheVecContoh;
}

async function cariLaciPalingMirip(teks, vec) {
  if (!vec) return { laci: "pengetahuan", skor: 0 };
  let terbaik = { laci: "pengetahuan", skor: 0 };
  const semuaLaci = await DB_INGATAN.ambilSemuaLaci();
  for (let l of semuaLaci) {
    if (!l.vec) continue;
    const s = DB_INGATAN.cosine(vec, l.vec);
    const namaLaci = normalisasiLaci(l.topik || l.laci || "pengetahuan");
    if (s > terbaik.skor) terbaik = { laci: namaLaci, skor: s };
  }
  try {
    if (DB_INGATAN.ambilSemuaProfil) {
      const semuaProfil = await DB_INGATAN.ambilSemuaProfil();
      for (let p of semuaProfil || []) {
        if (!p.vec) continue;
        const s = DB_INGATAN.cosine(vec, p.vec);
        const namaLaci = normalisasiLaci(p.topik || p.laci || "identitas");
        if (s > terbaik.skor) terbaik = { laci: namaLaci, skor: s };
      }
    }
  } catch (e) {}
  const vecContoh = await getVecContoh();
  for (let k of Object.keys(vecContoh)) {
    const v = vecContoh[k];
    if (!v) continue;
    const s = DB_INGATAN.cosine(vec, v);
    if (s > terbaik.skor) terbaik = { laci: k, skor: s };
  }
  if (terbaik.skor < 0.6) return { laci: "pengetahuan", skor: terbaik.skor };
  return terbaik;
}

async function bedahPerintah(teks, vec) {
  const bersih = bersihNilai(teks);
  if (!bersih || bersih.length < 3) return null;
  const { laci } = await cariLaciPalingMirip(teks, vec);
  const laciBaru = normalisasiLaci(laci);
  if (DAFTAR_PROFIL.includes(laciBaru)) {
    let lama = [];
    try {
      if (DB_INGATAN.ambilProfil) lama = await DB_INGATAN.ambilProfil(laciBaru);
      else lama = await DB_INGATAN.ambilCatatan(laciBaru);
    } catch (e) { lama = []; }
    if (!Array.isArray(lama)) lama = [];
    if (lama.some(x => samaNilai(x, bersih))) return null;
    lama.push(bersih);
    if (laciBaru === "identitas" && lama.length > 1) lama = lama.slice(-1);
    if (laciBaru === "orang" && lama.length > 20) lama = lama.slice(-20);
    if (DB_INGATAN.simpanProfil) await DB_INGATAN.simpanProfil(laciBaru, lama);
    else await DB_INGATAN.simpanLaci(laciBaru, lama);
    return "Siap Bos, sudah disimpan di " + laciBaru + ".";
  }
  let lama = await DB_INGATAN.ambilCatatan(laciBaru);
  if (!Array.isArray(lama)) lama = [];
  if (!lama.some(x => samaNilai(x, bersih))) {
    lama.push(bersih);
    if (laciBaru === "pengetahuan" && lama.length > 20) lama = lama.slice(-20);
    if (laciBaru === "hubungan" && lama.length > 20) lama = lama.slice(-20);
    await DB_INGATAN.simpanLaci(laciBaru, lama);
    return "Siap Bos, sudah disimpan.";
  }
  return null;
}

async function perintahLemari(teks, vec) {
  const t = teks.toLowerCase();
  const adaUbah = t.includes("ubah") || t.includes("ganti");
  const adaHapus = t.includes("hapus");
  const adaLupakan = t.includes("lupakan") || t.includes("lupa");
  const adaTambah = t.includes("tambah");
  if (!adaUbah && !adaHapus && !adaLupakan && !adaTambah) return null;
  const target = ambilTarget(teks);
  const targetBersih = DB_INGATAN.teksBersih ? DB_INGATAN.teksBersih(target) : target.toLowerCase().trim();
  const { laci } = await cariLaciPalingMirip(teks, vec);
  const laciBaru = normalisasiLaci(laci);
  const ambilIsi = async (l) => {
    if (DAFTAR_PROFIL.includes(l)) {
      if (DB_INGATAN.ambilProfil) return await DB_INGATAN.ambilProfil(l);
      return await DB_INGATAN.ambilCatatan(l);
    }
    return await DB_INGATAN.ambilCatatan(l);
  };
  const simpanIsi = async (l, isi) => {
    if (DAFTAR_PROFIL.includes(l)) {
      if (DB_INGATAN.simpanProfil) return await DB_INGATAN.simpanProfil(l, isi);
      return await DB_INGATAN.simpanLaci(l, isi);
    }
    return await DB_INGATAN.simpanLaci(l, isi);
  };
  let lama = await ambilIsi(laciBaru);
  if (!Array.isArray(lama)) lama = [];
  if (adaLupakan) {
    if (!targetBersih) return "Siap Bos, mau lupakan apa Bos?";
    for (let l of [...DAFTAR_LACI, ...DAFTAR_PROFIL]) {
      let isi = await ambilIsi(l);
      if (!Array.isArray(isi)) continue;
      isi = isi.filter(x => {
        const xb = DB_INGATAN.teksBersih ? DB_INGATAN.teksBersih(x) : String(x).toLowerCase();
        return !xb.includes(targetBersih) && !targetBersih.includes(xb);
      });
      await simpanIsi(l, isi);
    }
    for (let lLama of Object.keys(PETA_LAMA_KE_BARU)) {
      let isiLama = await DB_INGATAN.ambilCatatan(lLama);
      if (Array.isArray(isiLama) && isiLama.length) {
        isiLama = isiLama.filter(x => {
          const xb = DB_INGATAN.teksBersih ? DB_INGATAN.teksBersih(x) : String(x).toLowerCase();
          return !xb.includes(targetBersih);
        });
        await DB_INGATAN.simpanLaci(lLama, isiLama);
      }
    }
    return "Siap Bos, sudah dilupakan.";
  }
  if (adaHapus) {
    if (!targetBersih) return "Siap Bos, mau hapus apa Bos?";
    lama = lama.filter(x => {
      const xb = DB_INGATAN.teksBersih ? DB_INGATAN.teksBersih(x) : String(x).toLowerCase();
      return !xb.includes(targetBersih);
    });
    await simpanIsi(laciBaru, lama);
    return "Siap Bos, sudah dihapus dari " + laciBaru + ".";
  }
  if (adaTambah) {
    const baru = bersihNilai(teks);
    if (baru && !lama.some(x => samaNilai(x, baru))) lama.push(baru);
    await simpanIsi(laciBaru, lama);
    return "Siap Bos, sudah ditambah ke " + laciBaru + ".";
  }
  if (adaUbah) {
    if (laciBaru === "identitas") {
      await simpanIsi(laciBaru, [bersihNilai(teks)]);
    } else {
      if (lama.length) lama[0] = bersihNilai(teks);
      await simpanIsi(laciBaru, lama);
    }
    return "Siap Bos, sudah diubah di " + laciBaru + ".";
  }
  return null;
}

window.cariLaciPalingMirip = cariLaciPalingMirip;
window.bedahPerintah = bedahPerintah;
window.perintahLemari = perintahLemari;
window.MAVIX.cariLaciPalingMirip = cariLaciPalingMirip;
window.MAVIX.bedahPerintah = bedahPerintah;
window.MAVIX.perintahLemari = perintahLemari;
window.MAVIX.ingatan = { cariLaciPalingMirip, bedahPerintah, perintahLemari };
