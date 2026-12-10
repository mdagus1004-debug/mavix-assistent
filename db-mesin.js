// db-mesin.js - v9 - PILIH B - 1 DB, 6 Kotak Pisah - VERSI WINDOW
// Kotak: lemari + obrolan + jadwal + ringkasan + tugas + profil
// PERBAIKAN v9: vecDari TIDAK tunggu fnEmbedding lokal lagi, panggil /catat di Render
// Catatan: File ini PAKAI WINDOW, TIDAK pakai export

window.MAVIX = window.MAVIX || {};

const DB_NAMA = "OtakKecilCS";
let db = null;
let fnEmbedding = null;

function setEmbedding(fn) { fnEmbedding = fn; }

function bukaDB() {
  return new Promise((res, rej) => {
    if (db) { res(db); return; }
    const req = indexedDB.open(DB_NAMA, 8);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains("lemari")) d.createObjectStore("lemari", { keyPath: "laci" });
      if (!d.objectStoreNames.contains("obrolan")) d.createObjectStore("obrolan", { keyPath: "id", autoIncrement: true });
      if (!d.objectStoreNames.contains("jadwal")) d.createObjectStore("jadwal", { keyPath: "id", autoIncrement: true });
      if (!d.objectStoreNames.contains("ringkasan")) d.createObjectStore("ringkasan", { keyPath: "id", autoIncrement: true });
      if (!d.objectStoreNames.contains("tugas")) d.createObjectStore("tugas", { keyPath: "id", autoIncrement: true });
      if (!d.objectStoreNames.contains("profil")) d.createObjectStore("profil", { keyPath: "laci" });
      if (d.objectStoreNames.contains("vektor_cache")) d.deleteObjectStore("vektor_cache");
    };
    req.onsuccess = () => { db = req.result; res(db); };
    req.onerror = () => rej(req.error);
  });
}

function teksBersih(teks) {
  return String(teks || "").toLowerCase().replace(/[.,!?;:"]/g, " ").replace(/\s+/g, " ").trim();
}

// BARU v9 - Mesin pencari nomor 1: /catat di Render, bukan mesin lokal
async function vecDari(teks) {
  const bersih = teksBersih(teks);
  if (!bersih) return null;
  // 1. Coba panggil Render dulu - ini yang utama Pilih B
  try {
    const r = await fetch("/catat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teks: bersih })
    });
    const d = await r.json();
    if (d && d.angka) return d.angka;
  } catch (e) { console.log("db-mesin: /catat gagal:", e.message); }
  // 2. Fallback kalau masih ada fnEmbedding lama
  if (!fnEmbedding) return null;
  try {
    const v = await fnEmbedding(bersih);
    const vec = Array.isArray(v) ? v : (v && v.data ? Array.from(v.data) : null);
    return vec;
  } catch (e) { return null; }
}

function cosine(a, b) {
  if (!a || !b || !a.length || !b.length) return 0;
  let dot = 0, na = 0, nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  if (!na || !nb) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

async function simpanLaci(laci, isi) {
  if (laci === "identitas" || laci === "orang") {
    return await simpanProfil(laci, isi);
  }
  if (!db) await bukaDB();
  const arr = Array.isArray(isi) ? isi : [isi];
  const gabung = arr.join(", ");
  const vec = await vecDari(gabung);
  return new Promise((res) => {
    const tx = db.transaction("lemari", "readwrite");
    tx.objectStore("lemari").put({
      laci, isi: arr, teksBersih: teksBersih(gabung), vec,
      skor: 0, terakhirDipakai: 0, sumber: "lemari",
      ringkasan: gabung.slice(0, 120), topik: laci, waktu: Date.now()
    });
    tx.oncomplete = () => res(true);
    tx.onerror = () => res(false);
  });
}

async function ambilCatatan(laci) {
  if (laci === "identitas" || laci === "orang") {
    return await ambilProfil(laci);
  }
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("lemari", "readonly");
    const req = tx.objectStore("lemari").get(laci);
    req.onsuccess = () => res(req.result && Array.isArray(req.result.isi) ? req.result.isi : []);
    req.onerror = () => res([]);
  });
}

async function ambilSemuaLaci() {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("lemari", "readonly");
    const req = tx.objectStore("lemari").getAll();
    req.onsuccess = () => res(req.result || []);
    req.onerror = () => res([]);
  });
}

async function simpanJadwal(data) {
  if (!db) await bukaDB();
  return new Promise(async (res) => {
    try {
      const now = new Date();
      const tanggal = Number(data.tanggal) || now.getDate();
      const bulan = Number(data.bulan) || (now.getMonth() + 1);
      const tahun = Number(data.tahun) || now.getFullYear();
      const jam = String(data.jam || "09").padStart(2, "0");
      const menit = String(data.menit || "00").padStart(2, "0");
      const kegiatan = data.kegiatan || "jadwal tanpa judul";
      const isiGabung = kegiatan + " " + tanggal + " " + bulan + " " + tahun + " jam " + jam + ":" + menit;
      const vec = await vecDari(isiGabung);
      const item = {
        perintah: data.perintah || "catat", tanggal, bulan, tahun, jam, menit,
        kegiatan, judul: kegiatan, waktu: Date.now(),
        teksBersih: teksBersih(isiGabung), vec, skor: 0,
        sumber: "jadwal", ringkasan: isiGabung.slice(0, 120), topik: "jadwal"
      };
      const tx = db.transaction("jadwal", "readwrite");
      tx.objectStore("jadwal").add(item);
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    } catch (e) { res(false); }
  });
}

async function ambilSemuaJadwal() {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("jadwal", "readonly");
    const req = tx.objectStore("jadwal").getAll();
    req.onsuccess = () => res(req.result || []);
    req.onerror = () => res([]);
  });
}

async function hapusJadwal(id) {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("jadwal", "readwrite");
    tx.objectStore("jadwal").delete(Number(id));
    tx.oncomplete = () => res(true);
    tx.onerror = () => res(false);
  });
}

async function simpanChat(teks, siapa) {
  if (!db) await bukaDB();
  const vec = await vecDari(teks);
  const simpanOk = await new Promise((res) => {
    const tx = db.transaction("obrolan", "readwrite");
    tx.objectStore("obrolan").add({ teks, teksBersih: teksBersih(teks), siapa, waktu: Date.now(), vec, skor: 0, sumber: "obrolan", ringkasan: teks.slice(0, 120), topik: "catatan_mentah" });
    tx.oncomplete = () => res(true);
    tx.onerror = () => res(false);
  });
  if (!simpanOk) return false;
  try {
    const semua = await new Promise((res) => {
      const tx = db.transaction("obrolan", "readonly");
      const req = tx.objectStore("obrolan").getAll();
      req.onsuccess = () => res(req.result || []);
      req.onerror = () => res([]);
    });
    if (semua.length > 20) {
      const urutLama = [...semua].sort((a, b) => (a.waktu || a.id || 0) - (b.waktu || b.id || 0));
      const hapus = urutLama.slice(0, semua.length - 20);
      await new Promise((res) => {
        const tx = db.transaction("obrolan", "readwrite");
        const store = tx.objectStore("obrolan");
        for (const h of hapus) {
          if (h.id !== undefined) store.delete(h.id);
        }
        tx.oncomplete = () => res(true);
        tx.onerror = () => res(true);
      });
    }
  } catch (e) { }
  return true;
}

async function simpanRingkasan(teksRingkasan) {
  if (!db) await bukaDB();
  const potong = String(teksRingkasan || "").slice(0, 430);
  const vec = await vecDari(potong);
  const ok = await new Promise((res) => {
    const tx = db.transaction("ringkasan", "readwrite");
    tx.objectStore("ringkasan").add({ teks: potong, teksBersih: teksBersih(potong), waktu: Date.now(), vec, sumber: "ringkasan", ringkasan: potong, topik: "ringkasan" });
    tx.oncomplete = () => res(true);
    tx.onerror = () => res(false);
  });
  if (!ok) return false;
  try {
    const semua = await ambilSemuaRingkasan();
    if (semua.length > 30) {
      const urut = [...semua].sort((a, b) => a.waktu - b.waktu);
      const hapus = urut.slice(0, semua.length - 30);
      await new Promise((res) => {
        const tx = db.transaction("ringkasan", "readwrite");
        const store = tx.objectStore("ringkasan");
        for (const h of hapus) store.delete(h.id);
        tx.oncomplete = () => res(true);
        tx.onerror = () => res(true);
      });
    }
  } catch (e) {}
  return true;
}

async function ambilSemuaRingkasan() {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("ringkasan", "readonly");
    const req = tx.objectStore("ringkasan").getAll();
    req.onsuccess = () => res(req.result || []);
    req.onerror = () => res([]);
  });
}

async function ambilRingkasanTerakhir() {
  const semua = await ambilSemuaRingkasan();
  if (!semua.length) return "";
  semua.sort((a, b) => b.waktu - a.waktu);
  return semua[0].teks || "";
}

async function simpanTugas(data) {
  if (!db) await bukaDB();
  const kegiatan = data.kegiatan || data.teks || "tugas tanpa judul";
  const vec = await vecDari(kegiatan);
  return new Promise((res) => {
    const tx = db.transaction("tugas", "readwrite");
    tx.objectStore("tugas").add({ kegiatan, judul: kegiatan, status: data.status || "belum", waktu: Date.now(), teksBersih: teksBersih(kegiatan), vec, sumber: "tugas", ringkasan: kegiatan.slice(0, 120), topik: "tugas" });
    tx.oncomplete = () => res(true);
    tx.onerror = () => res(false);
  });
}

async function ambilSemuaTugas() {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("tugas", "readonly");
    const req = tx.objectStore("tugas").getAll();
    req.onsuccess = () => res(req.result || []);
    req.onerror = () => res([]);
  });
}

async function hapusTugas(id) {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("tugas", "readwrite");
    tx.objectStore("tugas").delete(Number(id));
    tx.oncomplete = () => res(true);
    tx.onerror = () => res(false);
  });
}

async function simpanProfil(laci, isi) {
  if (!db) await bukaDB();
  const arr = Array.isArray(isi) ? isi : [isi];
  let simpanArr = arr;
  if (laci === "orang" && arr.length > 20) simpanArr = arr.slice(-20);
  if (laci === "identitas" && arr.length > 1) simpanArr = arr.slice(-1);
  const gabung = simpanArr.join(", ");
  const vec = await vecDari(gabung);
  return new Promise((res) => {
    const tx = db.transaction("profil", "readwrite");
    tx.objectStore("profil").put({ laci, isi: simpanArr, teksBersih: teksBersih(gabung), vec, waktu: Date.now(), sumber: "profil", ringkasan: gabung.slice(0, 120), topik: laci });
    tx.oncomplete = () => res(true);
    tx.onerror = () => res(false);
  });
}

async function ambilProfil(laci) {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("profil", "readonly");
    const req = tx.objectStore("profil").get(laci);
    req.onsuccess = () => res(req.result && Array.isArray(req.result.isi) ? req.result.isi : []);
    req.onerror = () => res([]);
  });
}

async function ambilSemuaProfil() {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("profil", "readonly");
    const req = tx.objectStore("profil").getAll();
    req.onsuccess = () => res(req.result || []);
    req.onerror = () => res([]);
  });
}

async function ambilRingkasan() {
  return await ambilRingkasanTerakhir();
}

async function ambilRingkasanFakta() {
  try {
    const parts = [];
    const identitas = await ambilProfil("identitas");
    if (identitas && identitas.length) parts.push("identitas: " + identitas.join(", "));
    const orang = await ambilProfil("orang");
    if (orang && orang.length) parts.push("orang: " + orang.slice(-5).join(", "));
    const semuaLaci = await ambilSemuaLaci();
    for (const l of semuaLaci) {
      const namaLaci = l.laci || l.topik || "";
      if (namaLaci === "preferensi" || namaLaci === "instruksi") {
        const isi = l.ringkasan || (Array.isArray(l.isi) ? l.isi.join(", ") : l.isi);
        if (isi) parts.push(namaLaci + ": " + isi);
      }
    }
    return parts.join(" | ").slice(0, 430);
  } catch(e) { return ""; }
}

async function ambilSemuaObrolan() {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("obrolan", "readonly");
    const req = tx.objectStore("obrolan").getAll();
    req.onsuccess = () => res(req.result || []);
    req.onerror = () => res([]);
  });
}

async function ambilEnamTerakhir() {
  const semua = await ambilSemuaObrolan();
  return semua.slice(-6);
}

async function ambilLimaTerakhir() {
  return await ambilEnamTerakhir();
}

// Tempel semua ke window, biar router + otak-kecil + otak-depan bisa pakai
const DB = {
  setEmbedding, bukaDB, teksBersih, vecDari, cosine,
  simpanLaci, ambilCatatan, ambilSemuaLaci,
  simpanJadwal, ambilSemuaJadwal, hapusJadwal,
  simpanChat, simpanRingkasan, ambilSemuaRingkasan, ambilRingkasanTerakhir,
  simpanTugas, ambilSemuaTugas, hapusTugas,
  simpanProfil, ambilProfil, ambilSemuaProfil,
  ambilRingkasan, ambilRingkasanFakta,
  ambilSemuaObrolan, ambilEnamTerakhir, ambilLimaTerakhir
};
window.MAVIX.DB = DB;
window.DB = DB;
window.setEmbedding = setEmbedding;
window.bukaDB = bukaDB;
window.teksBersih = teksBersih;
window.vecDari = vecDari;
window.cosine = cosine;
window.simpanLaci = simpanLaci;
window.ambilCatatan = ambilCatatan;
window.ambilSemuaLaci = ambilSemuaLaci;
window.simpanJadwal = simpanJadwal;
window.ambilSemuaJadwal = ambilSemuaJadwal;
window.hapusJadwal = hapusJadwal;
window.simpanChat = simpanChat;
window.simpanRingkasan = simpanRingkasan;
window.ambilSemuaRingkasan = ambilSemuaRingkasan;
window.ambilRingkasanTerakhir = ambilRingkasanTerakhir;
window.simpanTugas = simpanTugas;
window.ambilSemuaTugas = ambilSemuaTugas;
window.hapusTugas = hapusTugas;
window.simpanProfil = simpanProfil;
window.ambilProfil = ambilProfil;
window.ambilSemuaProfil = ambilSemuaProfil;
window.ambilRingkasan = ambilRingkasan;
window.ambilRingkasanFakta = ambilRingkasanFakta;
window.ambilSemuaObrolan = ambilSemuaObrolan;
window.ambilEnamTerakhir = ambilEnamTerakhir;
window.ambilLimaTerakhir = ambilLimaTerakhir;
