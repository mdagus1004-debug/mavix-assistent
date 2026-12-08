const DB_NAMA = "OtakKecilCS";
let db = null;
let fnEmbedding = null;
function setEmbedding(fn) { fnEmbedding = fn; }
function bukaDB() {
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
function teksBersihDari(teks) {
  return String(teks || "").toLowerCase().replace(/[.,!?;:"]/g, " ").replace(/\s+/g, " ").trim();
}
function topikDari(teks, laci) {
  if (laci) return laci;
  return "catatan_mentah";
}
function ringkasanDari(teks) {
  let s = teksBersihDari(teks);
  if (s.length <= 120) return s;
  return s.slice(0, 120).trim();
}
async function vecDari(teks) {
  if (!fnEmbedding) return null;
  try {
    const v = await fnEmbedding(teksBersihDari(teks));
    return Array.isArray(v) ? v : (v && v.data ? Array.from(v.data) : null);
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
function bersihNilai(v) {
  if (!v) return "";
  let s = String(v).trim();
  s = s.split(/, saya |, aku | dan saya | dan aku | saya suka | aku suka/)[0];
  return s.trim().replace(/\?+$/g, "").replace(/\.+$/g, "").replace(/,$/g, "").trim();
}
function samaNilai(a, b) { return String(a).toLowerCase().trim() === String(b).toLowerCase().trim(); }
async function simpanChat(teks, siapa) {
  if (!db) await bukaDB();
  const vec = await vecDari(teks);
  return new Promise((res) => {
    const tx = db.transaction("obrolan", "readwrite");
    tx.objectStore("obrolan").add({ teks, teksBersih: teksBersihDari(teks), siapa, waktu: Date.now(), vec, skor: 0, terakhirDipakai: 0, sumber: "obrolan", ringkasan: ringkasanDari(teks), topik: topikDari(teks) });
    tx.oncomplete = () => res(true);
    tx.onerror = () => res(false);
  });
}
async function ambilObrolanTerakhirUser() {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("obrolan", "readonly");
    const req = tx.objectStore("obrolan").getAll();
    req.onsuccess = () => {
      const list = req.result.filter(x => x.siapa === "user");
      res(list.length ? list[list.length - 1].teks : null);
    };
    req.onerror = () => res(null);
  });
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
async function ambilLimaTerakhir() {
  const semua = await ambilSemuaObrolan();
  return semua.slice(-5);
}
async function ambilCatatan(laci) {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("lemari", "readonly");
    const req = tx.objectStore("lemari").get(laci);
    req.onsuccess = () => res(req.result && Array.isArray(req.result.isi) ? req.result.isi : []);
    req.onerror = () => res([]);
  });
}
async function simpanLaci(laci, isi) {
  if (!db) await bukaDB();
  const arr = Array.isArray(isi) ? isi : [isi];
  const gabung = arr.join(", ");
  const vec = await vecDari(gabung);
  return new Promise((res) => {
    const tx = db.transaction("lemari", "readwrite");
    tx.objectStore("lemari").put({ laci, isi: arr, teksBersih: teksBersihDari(gabung), vec, skor: 0, terakhirDipakai: 0, sumber: "lemari", ringkasan: ringkasanDari(gabung), topik: laci, waktu: Date.now() });
    tx.oncomplete = () => res(true);
    tx.onerror = () => res(false);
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
async function tandaiDipakai(sumber, idAtauLaci) {
  if (!db) await bukaDB();
  return new Promise((res) => {
    try {
      const storeName = sumber === "lemari" ? "lemari" : "obrolan";
      const tx = db.transaction(storeName, "readwrite");
      const store = tx.objectStore(storeName);
      const req = store.get(sumber === "lemari" ? idAtauLaci : Number(idAtauLaci));
      req.onsuccess = () => {
        const item = req.result;
        if (!item) { res(false); return; }
        item.skor = (item.skor || 0) + 1;
        item.terakhirDipakai = Date.now();
        store.put(item);
        tx.oncomplete = () => res(true);
      };
      req.onerror = () => res(false);
    } catch (e) { res(false); }
  });
}
async function ambilSemuaBuatOtakKecil() {
  const [lemari, obrolan] = await Promise.all([ambilSemuaLaci(), ambilSemuaObrolan()]);
  const hasil = [];
  for (let l of lemari) {
    const isi = Array.isArray(l.isi) ? l.isi.join(", ") : String(l.isi || "");
    if (!isi) continue;
    hasil.push({ isi, teksBersih: l.teksBersih || teksBersihDari(isi), waktu: l.waktu || 0, vec: l.vec || null, skor: l.skor || 0, terakhirDipakai: l.terakhirDipakai || 0, sumber: "lemari", ringkasan: l.ringkasan || ringkasanDari(isi), topik: l.topik || l.laci, kunci: l.laci });
  }
  for (let o of obrolan) {
    if (!o.teks) continue;
    hasil.push({ isi: o.teks, teksBersih: o.teksBersih || teksBersihDari(o.teks), waktu: o.waktu || 0, vec: o.vec || null, skor: o.skor || 0, terakhirDipakai: o.terakhirDipakai || 0, sumber: "obrolan", ringkasan: o.ringkasan || ringkasanDari(o.teks), topik: o.topik || "catatan_mentah", kunci: o.id });
  }
  return hasil.sort((a, b) => b.waktu - a.waktu);
}
function ubahJadiTeks(arr) { if (!arr || !arr.length) return null; return arr.join(", "); }
const DAFTAR_LACI = ["nama", "suka", "hobi", "kota", "pekerjaan", "perasaan", "catatan_mentah"];
async function cariLaciPalingMirip(teks) {
  if (!fnEmbedding) return { laci: "catatan_mentah", skor: 0 };
  const vecTeks = await vecDari(teks);
  if (!vecTeks) return { laci: "catatan_mentah", skor: 0 };
  let terbaik = { laci: "catatan_mentah", skor: 0 };
  const semuaLaci = await ambilSemuaLaci();
  for (let l of semuaLaci) {
    if (!l.vec) continue;
    const s = cosine(vecTeks, l.vec);
    if (s > terbaik.skor) terbaik = { laci: l.laci, skor: s };
  }
  const contohLaci = { nama: "nama saya budi", suka: "saya suka kopi", hobi: "hobi saya mancing", kota: "saya tinggal di johor", pekerjaan: "kerja saya programmer", perasaan: "saya sedang sedih" };
  for (let k of Object.keys(contohLaci)) {
    const v = await vecDari(contohLaci[k]);
    const s = cosine(vecTeks, v);
    if (s > terbaik.skor) terbaik = { laci: k, skor: s };
  }
  if (terbaik.skor < 0.6) return { laci: "catatan_mentah", skor: terbaik.skor };
  return terbaik;
}
async function bedahPerintah(teks) {
  const bersih = bersihNilai(teks);
  if (!bersih || bersih.length < 3) return;
  const { laci } = await cariLaciPalingMirip(teks);
  let lama = await ambilCatatan(laci);
  if (laci === "nama" || laci === "kota" || laci === "pekerjaan" || laci === "perasaan") {
    await simpanLaci(laci, [bersih]);
    return;
  }
  if (!lama.some(x => samaNilai(x, teks))) {
    lama.push(teks);
    if (laci === "catatan_mentah" && lama.length > 20) lama = lama.slice(-20);
    await simpanLaci(laci, lama);
  }
}
async function cariMaksudLemari(teks) {
  if (!fnEmbedding) return null;
  const vecTeks = await vecDari(teks);
  if (!vecTeks) return null;
  const contoh = { ubah: "ubah kopi jadi teh", hapus: "hapus kopi dari suka", lupakan: "lupakan kopi", tambah: "tambah kopi ke suka" };
  let terbaik = { maksud: null, skor: 0 };
  for (let k of Object.keys(contoh)) {
    const v = await vecDari(contoh[k]);
    const s = cosine(vecTeks, v);
    if (s > terbaik.skor) terbaik = { maksud: k, skor: s };
  }
  if (terbaik.skor < 0.6) return null;
  return terbaik.maksud;
}
async function perintahLemariViaChat(teks) {
  const maksud = await cariMaksudLemari(teks);
  if (!maksud) return null;
  const { laci } = await cariLaciPalingMirip(teks);
  let lama = await ambilCatatan(laci);
  if (maksud === "lupakan") {
    for (let l of DAFTAR_LACI) {
      let isi = await ambilCatatan(l);
      isi = isi.filter(x => !teksBersihDari(teks).includes(teksBersihDari(x)) && !teksBersihDari(x).includes(teksBersihDari(teks)));
      await simpanLaci(l, isi);
    }
    return "Siap Bos, sudah dilupakan.";
  }
  if (maksud === "hapus") {
    lama = lama.filter(x => !teksBersihDari(teks).includes(teksBersihDari(x)));
    await simpanLaci(laci, lama);
    return "Siap Bos, sudah dihapus dari " + laci + ".";
  }
  if (maksud === "tambah") {
    const baru = bersihNilai(teks);
    if (baru && !lama.some(x => samaNilai(x, baru))) lama.push(baru);
    await simpanLaci(laci, lama);
    return "Siap Bos, sudah ditambah ke " + laci + ".";
  }
  if (maksud === "ubah") {
    if (lama.length) lama[0] = bersihNilai(teks);
    await simpanLaci(laci, lama);
    return "Siap Bos, sudah diubah di " + laci + ".";
  }
  return null;
}
