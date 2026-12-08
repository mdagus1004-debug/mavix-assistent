// db-mesin.js - 1 DB, 2 Laci Pisah
// Laci 1: lemari + obrolan = Ingatan
// Laci 2: jadwal = Kalender
// Mesinnya 1, isinya pisah
// BUDGET 300 TOKEN: obrolan mentah maks 20, masuk 1 keluar 1, supaya Qwen tidak baca 1000 obrolan

const DB_NAMA = "OtakKecilCS";
let db = null;
let fnEmbedding = null;

export function setEmbedding(fn) { fnEmbedding = fn; }

export function bukaDB() {
  return new Promise((res, rej) => {
    if (db) { res(db); return; }
    const req = indexedDB.open(DB_NAMA, 6);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains("lemari")) d.createObjectStore("lemari", { keyPath: "laci" });
      if (!d.objectStoreNames.contains("obrolan")) d.createObjectStore("obrolan", { keyPath: "id", autoIncrement: true });
      if (!d.objectStoreNames.contains("jadwal")) d.createObjectStore("jadwal", { keyPath: "id", autoIncrement: true });
    };
    req.onsuccess = () => { db = req.result; res(db); };
    req.onerror = () => rej(req.error);
  });
}

// ============ MESIN 1X - DIPAKE BARENG ============
export function teksBersih(teks) {
  return String(teks || "").toLowerCase().replace(/[.,!?;:"]/g, " ").replace(/\s+/g, " ").trim();
}

export async function vecDari(teks) {
  if (!fnEmbedding) return null;
  try {
    const v = await fnEmbedding(teksBersih(teks));
    return Array.isArray(v) ? v : (v && v.data ? Array.from(v.data) : null);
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

// ============ LACI 1 - INGATAN ============
export async function simpanLaci(laci, isi) {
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

// ============ LACI 2 - KALENDER - PISAH TOTAL ============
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

// ============ OBROLAN - tetap pisah - FIFO 20 ============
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
  // DIPERBAIKI: FIFO 20 - masuk 1, keluar 1 yang paling lama, supaya tidak jadi 1000
  // Supaya Qwen tidak baca 1000 obrolan, dan HP tidak penuh
  try {
    const semua = await new Promise((res) => {
      const tx = db.transaction("obrolan", "readonly");
      const req = tx.objectStore("obrolan").getAll();
      req.onsuccess = () => res(req.result || []);
      req.onerror = () => res([]);
    });
    if (semua.length > 20) {
      // Urut dari yang paling lama dulu, hapus kelebihannya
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
