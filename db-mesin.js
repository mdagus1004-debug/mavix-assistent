// db-mesin.js - v8 - 1 DB, 6 Kotak Pisah
// Kotak lama 3: lemari + obrolan + jadwal
// Kotak baru 3: ringkasan + tugas + profil
// HAPUS v8: vektor_cache dihapus, vecDari hitung langsung
// BUDGET 500 TOKEN: konteks maks 350, sisa 150 untuk jawab Qwen
// lemari sekarang 6 laci: preferensi, hubungan, peristiwa, pengetahuan, instruksi, koreksi
// identitas + orang pindah ke profil, supaya tidak duplikat
// UPDATE OTAK DEPAN: tambah ambilRingkasan + ambilRingkasanFakta + ambilSemuaObrolan + ambilEnamTerakhir

const DB_NAMA = "OtakKecilCS";
let db = null;
let fnEmbedding = null;

export function setEmbedding(fn) { fnEmbedding = fn; }

export function bukaDB() {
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

// ============ MESIN 1X - DIPAKE BARENG ============
export function teksBersih(teks) {
  return String(teks || "").toLowerCase().replace(/[.,!?;:"]/g, " ").replace(/\s+/g, " ").trim();
}

// BARU v8: vecDari tanpa cache, hitung langsung, 0 token ke Qwen
export async function vecDari(teks) {
  if (!fnEmbedding) return null;
  const bersih = teksBersih(teks);
  if (!bersih) return null;
  try {
    const v = await fnEmbedding(bersih);
    const vec = Array.isArray(v) ? v : (v && v.data ? Array.from(v.data) : null);
    return vec;
  } catch (e) { return null; }
}

export function cosine(a, b) {
  if (!a || !b || !a.length || !b.length) return 0;
  let dot = 0, na = 0, nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  if (!na || !nb) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

// ============ KOTAK 1 - LEMARI - 6 LACI SAJA ============
export async function simpanLaci(laci, isi) {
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

export async function ambilCatatan(laci) {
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

export async function ambilSemuaLaci() {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("lemari", "readonly");
    const req = tx.objectStore("lemari").getAll();
    req.onsuccess = () => res(req.result || []);
    req.onerror = () => res([]);
  });
}

// ============ KOTAK 2 - JADWAL - PISAH TOTAL ============
export async function simpanJadwal(data) {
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

export async function ambilSemuaJadwal() {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("jadwal", "readonly");
    const req = tx.objectStore("jadwal").getAll();
    req.onsuccess = () => res(req.result || []);
    req.onerror = () => res([]);
  });
}

export async function hapusJadwal(id) {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("jadwal", "readwrite");
    tx.objectStore("jadwal").delete(Number(id));
    tx.oncomplete = () => res(true);
    tx.onerror = () => res(false);
  });
}

// ============ KOTAK 3 - OBROLAN - FIFO 20 ============
export async function simpanChat(teks, siapa) {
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

// ============ KOTAK 4 - RINGKASAN - 70 TOKEN ============
export async function simpanRingkasan(teksRingkasan) {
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

export async function ambilSemuaRingkasan() {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("ringkasan", "readonly");
    const req = tx.objectStore("ringkasan").getAll();
    req.onsuccess = () => res(req.result || []);
    req.onerror = () => res([]);
  });
}

export async function ambilRingkasanTerakhir() {
  const semua = await ambilSemuaRingkasan();
  if (!semua.length) return "";
  semua.sort((a, b) => b.waktu - a.waktu);
  return semua[0].teks || "";
}

// ============ KOTAK 5 - TUGAS - 20 TOKEN ============
export async function simpanTugas(data) {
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

export async function ambilSemuaTugas() {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("tugas", "readonly");
    const req = tx.objectStore("tugas").getAll();
    req.onsuccess = () => res(req.result || []);
    req.onerror = () => res([]);
  });
}

export async function hapusTugas(id) {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("tugas", "readwrite");
    tx.objectStore("tugas").delete(Number(id));
    tx.oncomplete = () => res(true);
    tx.onerror = () => res(false);
  });
}

// ============ KOTAK 6 - PROFIL - 20 TOKEN ============
export async function simpanProfil(laci, isi) {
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

export async function ambilProfil(laci) {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("profil", "readonly");
    const req = tx.objectStore("profil").get(laci);
    req.onsuccess = () => res(req.result && Array.isArray(req.result.isi) ? req.result.isi : []);
    req.onerror = () => res([]);
  });
}

export async function ambilSemuaProfil() {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("profil", "readonly");
    const req = tx.objectStore("profil").getAll();
    req.onsuccess = () => res(req.result || []);
    req.onerror = () => res([]);
  });
}

// ============ TAMBAHAN UNTUK OTAK DEPAN BARU - JANGAN UBAH YANG LAMA ============
// 1. Alias ringkasan ngobrol, biar otak depan lama tetap jalan
export async function ambilRingkasan() {
  return await ambilRingkasanTerakhir();
}

// 2. Ringkasan FAKTA PENTING - dari profil + lemari yang tidak boleh lupa
// Isi: identitas + orang + preferensi + instruksi
// Ini yang dikirim sebagai ringkasanFakta ke Groq
export async function ambilRingkasanFakta() {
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

// 3. Obrolan untuk otak depan - ambil 6 terakhir, bukan 5 lagi
export async function ambilSemuaObrolan() {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("obrolan", "readonly");
    const req = tx.objectStore("obrolan").getAll();
    req.onsuccess = () => res(req.result || []);
    req.onerror = () => res([]);
  });
}

export async function ambilEnamTerakhir() {
  const semua = await ambilSemuaObrolan();
  return semua.slice(-6);
}

// Alias lama biar tidak error, isinya sekarang 6 juga
export async function ambilLimaTerakhir() {
  return await ambilEnamTerakhir();
}
