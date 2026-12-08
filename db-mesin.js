// db-mesin.js - v7 - 1 DB, 7 Kotak Pisah
// Kotak lama 3: lemari + obrolan + jadwal
// Kotak baru 4: ringkasan + tugas + profil + vektor_cache
// BUDGET 300 TOKEN: konteks maks 200, sisa 100 untuk jawab Qwen
// lemari sekarang 6 laci: preferensi, hubungan, peristiwa, pengetahuan, instruksi, koreksi
// identitas + orang pindah ke profil, supaya tidak duplikat

const DB_NAMA = "OtakKecilCS";
let db = null;
let fnEmbedding = null;

export function setEmbedding(fn) { fnEmbedding = fn; }

export function bukaDB() {
  return new Promise((res, rej) => {
    if (db) { res(db); return; }
    const req = indexedDB.open(DB_NAMA, 7);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains("lemari")) d.createObjectStore("lemari", { keyPath: "laci" });
      if (!d.objectStoreNames.contains("obrolan")) d.createObjectStore("obrolan", { keyPath: "id", autoIncrement: true });
      if (!d.objectStoreNames.contains("jadwal")) d.createObjectStore("jadwal", { keyPath: "id", autoIncrement: true });
      // BARU v7: 4 kotak baru, tidak hapus yang lama
      if (!d.objectStoreNames.contains("ringkasan")) d.createObjectStore("ringkasan", { keyPath: "id", autoIncrement: true });
      if (!d.objectStoreNames.contains("tugas")) d.createObjectStore("tugas", { keyPath: "id", autoIncrement: true });
      if (!d.objectStoreNames.contains("profil")) d.createObjectStore("profil", { keyPath: "laci" });
      if (!d.objectStoreNames.contains("vektor_cache")) d.createObjectStore("vektor_cache", { keyPath: "teksBersih" });
    };
    req.onsuccess = () => { db = req.result; res(db); };
    req.onerror = () => rej(req.error);
  });
}

// ============ MESIN 1X - DIPAKE BARENG ============
export function teksBersih(teks) {
  return String(teks || "").toLowerCase().replace(/[.,!?;:"]/g, " ").replace(/\s+/g, " ").trim();
}

// BARU v7: vecDari pakai cache, 0 token ke Qwen, bikin HP lebih cepat
export async function vecDari(teks) {
  if (!fnEmbedding) return null;
  const bersih = teksBersih(teks);
  if (!bersih) return null;
  try {
    if (!db) await bukaDB();
    // 1. Cek cache dulu
    const dariCache = await new Promise((res) => {
      try {
        const tx = db.transaction("vektor_cache", "readonly");
        const req = tx.objectStore("vektor_cache").get(bersih);
        req.onsuccess = () => res(req.result || null);
        req.onerror = () => res(null);
      } catch (e) { res(null); }
    });
    // Kalau ada dan umur < 7 hari, pakai cache, tidak hitung lagi
    if (dariCache && dariCache.vec && (Date.now() - dariCache.waktu) < 7 * 24 * 60 * 60 * 1000) {
      return dariCache.vec;
    }
    // 2. Kalau tidak ada / sudah basi, hitung baru
    const v = await fnEmbedding(bersih);
    const vec = Array.isArray(v) ? v : (v && v.data ? Array.from(v.data) : null);
    if (!vec) return null;
    // 3. Simpan ke cache, maks 100, yang lama hapus otomatis
    try {
      const tx = db.transaction("vektor_cache", "readwrite");
      tx.objectStore("vektor_cache").put({ teksBersih: bersih, vec, waktu: Date.now() });
      tx.oncomplete = async () => {
        try {
          const semua = await new Promise((r) => {
            const t2 = db.transaction("vektor_cache", "readonly");
            const q = t2.objectStore("vektor_cache").getAll();
            q.onsuccess = () => r(q.result || []);
            q.onerror = () => r([]);
          });
          if (semua.length > 100) {
            const urut = [...semua].sort((a, b) => a.waktu - b.waktu);
            const hapus = urut.slice(0, semua.length - 100);
            const tx2 = db.transaction("vektor_cache", "readwrite");
            const store = tx2.objectStore("vektor_cache");
            for (const h of hapus) store.delete(h.teksBersih);
          }
        } catch (e) {}
      };
    } catch (e) {}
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
  // DIPERBAIKI v7: identitas + orang tidak simpan di lemari lagi, pindah ke profil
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
  // DIPERBAIKI v7: kalau cari identitas / orang, ambil dari profil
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

// ============ BARU v7 - KOTAK 4 - RINGKASAN - 70 TOKEN ============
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

// ============ BARU v7 - KOTAK 5 - TUGAS - 20 TOKEN ============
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

// ============ BARU v7 - KOTAK 6 - PROFIL - 20 TOKEN ============
export async function simpanProfil(laci, isi) {
  if (!db) await bukaDB();
  const arr = Array.isArray(isi) ? isi : [isi];
  // Profil maks 20 orang saja, yang lama hapus otomatis
  let simpanArr = arr;
  if (laci === "orang" && arr.length > 20) simpanArr = arr.slice(-20);
  // identitas maks 1 saja, sekarang saja, supaya 20 token, tidak usah dulu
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
