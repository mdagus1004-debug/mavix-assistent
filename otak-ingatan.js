// OTAK INGATAN - MAVIX V3.7 - GUDANG DOANG, MANAJER DI DEPAN
// 1. Urutan bebas | 2. Bisa 2 jadwal sekaligus | 3. Jam pakai kata | 4. WAJIB tanggal+jam, kalau gak ada = BUKAN kalender
// GUDANG: cuma simpan / ambil / hapus / edit / tampil. Gak ngurus mic, gak ngurus tahan.
// MANAJER: otak-depan.js yang atur tahan, mic, dan mutusin hapus/edit.
// Kolom: perintah, tanggal, bulan, tahun, hari (otomatis), jam, menit, detik, kegiatan
const DB_NAMA = "OtakKecilCS";
let db = null;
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
async function simpanChat(teks, siapa) {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("obrolan", "readwrite");
    tx.objectStore("obrolan").add({ teks, siapa, waktu: Date.now() });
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
  return new Promise((res) => {
    const tx = db.transaction("lemari", "readwrite");
    tx.objectStore("lemari").put({ laci, isi });
    tx.oncomplete = () => res(true);
    tx.onerror = () => res(false);
  });
}

// === KALENDER V3.6 ===
const DAFTAR_BULAN_NAMA = ["","januari","februari","maret","april","mei","juni","juli","agustus","september","oktober","november","desember"];
const DAFTAR_HARI = ["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
const MAP_BULAN = {januari:1, jan:1, februari:2, feb:2, maret:3, mar:3, april:4, apr:4, mei:5, juni:6, jun:6, juli:7, jul:7, agustus:8, agu:8, september:9, sep:9, oktober:10, okt:10, november:11, nov:11, desember:12, des:12};

function hitungHariOtomatis(tanggal, bulan, tahun){
  try{
    let d = new Date(Number(tahun), Number(bulan)-1, Number(tanggal));
    if(isNaN(d.getTime())) return "";
    return DAFTAR_HARI[d.getDay()];
  }catch(e){ return ""; }
}
async function simpanJadwal(data) {
  if (!db) await bukaDB();
  return new Promise((res) => {
    try {
      if (typeof data === "string") data = { kegiatan: data, tanggalTeks: arguments[1] || "besok", jam: arguments[2] || "09:00" };
      let now = new Date();
      let tanggal = Number(data.tanggal) || now.getDate();
      let bulan = Number(data.bulan) || (now.getMonth()+1);
      let tahun = Number(data.tahun) || now.getFullYear();
      if (!data.tanggal && data.tanggalTeks) {
        let p = pecahTanggalDariTeks(String(data.tanggalTeks));
        if (p) { tanggal = p.tanggal; bulan = p.bulan; tahun = p.tahun; }
      }
      let jam = String(data.jam || "09").padStart(2,"0");
      let menit = String(data.menit || "00").padStart(2,"0");
      let detik = String(data.detik || "00").padStart(2,"0");
      let kegiatan = data.kegiatan || data.judul || "jadwal tanpa judul";
      let bulanNama = DAFTAR_BULAN_NAMA[bulan] || "";
      let hari = hitungHariOtomatis(tanggal, bulan, tahun);
      const item = { perintah: data.perintah || "catat", tanggal, bulan, bulanNama, tahun, hari, jam, menit, detik, kegiatan, tanggalTeks: tanggal + " " + bulanNama, judul: kegiatan, waktu: Date.now() };
      const tx = db.transaction("jadwal", "readwrite");
      tx.objectStore("jadwal").add(item);
      tx.oncomplete = async () => { await tampilkanJadwalKeLayar(); res(true); };
      tx.onerror = () => res(false);
    } catch(e) { console.log("simpanJadwal error:", e); res(false); }
  });
}
async function ambilSemuaJadwal() {
  if (!db) await bukaDB();
  return new Promise((res) => {
    try {
      const tx = db.transaction("jadwal", "readonly");
      const req = tx.objectStore("jadwal").getAll();
      req.onsuccess = () => res(req.result || []);
      req.onerror = () => res([]);
    } catch(e) { res([]); }
  });
}
async function hapusJadwal(id) {
  if (!db) await bukaDB();
  return new Promise((res) => {
    const tx = db.transaction("jadwal", "readwrite");
    tx.objectStore("jadwal").delete(Number(id));
    tx.oncomplete = async () => { await tampilkanJadwalKeLayar(); res(true); };
    tx.onerror = () => res(false);
  });
}
async function hapusJadwalByJudul(judulCari) {
  const semua = await ambilSemuaJadwal();
  const ketemu = semua.filter(j => (j.kegiatan || j.judul || "").toLowerCase().includes(judulCari.toLowerCase()));
  for (let j of ketemu) { await hapusJadwal(j.id); }
  return ketemu.length;
}
// === EDIT DARI OMONGAN - GUDANG, DIPANGGIL MANAJER DI DEPAN ===
// Contoh teks: "edit jadi jam 10" / "edit jadi 24 desember" / "edit jadi pergi ke mall" / "edit jadi 24 desember jam 10 pergi ke mall"
async function editJadwalDariOmongan(id, teksAsli){
  let semua = await ambilSemuaJadwal();
  let lama = semua.find(j => j.id === Number(id));
  if(!lama) return null;
  let t = String(teksAsli || "").toLowerCase();
  t = t.replace(/.*edit\s+(jadi|ke)?\s*/, "");
  let tanggalBaru = lama.tanggal, bulanBaru = lama.bulan, tahunBaru = lama.tahun;
  let jamBaru = lama.jam, menitBaru = lama.menit;
  let kegiatanBaru = lama.kegiatan || lama.judul;
  let pTgl = pecahTanggalDariTeks(t);
  if(pTgl){ tanggalBaru = pTgl.tanggal; bulanBaru = pTgl.bulan; tahunBaru = pTgl.tahun; t = t.replace(pTgl.teksAsli, " "); }
  let pJam = pecahJamDariTeks(t);
  if(pJam){ jamBaru = pJam.jam; menitBaru = pJam.menit; t = t.replace(pJam.teksAsli, " "); }
  let sisa = t.replace(/\b(jamnya|tanggalnya|kegiatannya)\b/g, " ").replace(/\s+/g," ").trim();
  sisa = bersihNilai(sisa);
  if(sisa && sisa.length >= 2 && sisa !== "jam" && sisa !== "tanggal"){ kegiatanBaru = sisa; }
  await hapusJadwal(id);
  await simpanJadwal({ perintah:"catat", tanggal: tanggalBaru, bulan: bulanBaru, tahun: tahunBaru, jam: jamBaru, menit: menitBaru, detik:"00", kegiatan: kegiatanBaru });
  return { tanggal: tanggalBaru, bulan: bulanBaru, bulanNama: DAFTAR_BULAN_NAMA[bulanBaru], tahun: tahunBaru, jam: jamBaru, menit: menitBaru, kegiatan: kegiatanBaru };
}
function ubahJadiTeks(arr) { if (!arr || !arr.length) return null; return arr.join(", "); }
function bersihNilai(v) {
  if (!v) return "";
  let s = String(v).trim();
  s = s.split(/, saya |, aku | dan saya | dan aku | saya suka | aku suka/)[0];
  return s.trim().replace(/\?+$/g, "").replace(/\.+$/g, "").replace(/,$/g, "").trim();
}
function samaNilai(a, b) { return String(a).toLowerCase().trim() === String(b).toLowerCase().trim(); }
async function bedahPerintah(teks) {
  const t = teks.toLowerCase().trim();
  let m = null;
  m = t.match(/nama saya (adalah )?(.+)/); if (m) { await simpanLaci("nama", [bersihNilai(m[2])]); return; }
  m = t.match(/namaku (.+)/); if (m) { await simpanLaci("nama", [bersihNilai(m[1])]); return; }
  m = t.match(/nama aku (.+)/); if (m) { await simpanLaci("nama", [bersihNilai(m[1])]); return; }
  m = t.match(/saya suka (.+)/); if (m) { let lama = await ambilCatatan("suka"); const baru = bersihNilai(m[1]); if (baru && !lama.some(x => samaNilai(x, baru))) lama.push(baru); await simpanLaci("suka", lama); return; }
  m = t.match(/aku suka (.+)/); if (m) { let lama = await ambilCatatan("suka"); const baru = bersihNilai(m[1]); if (baru && !lama.some(x => samaNilai(x, baru))) lama.push(baru); await simpanLaci("suka", lama); return; }
  m = t.match(/hobi saya (adalah )?(.+)/); if (m) { let lama = await ambilCatatan("hobi"); const baru = bersihNilai(m[2]); if (baru && !lama.some(x => samaNilai(x, baru))) lama.push(baru); await simpanLaci("hobi", lama); return; }
  m = t.match(/hobiku (.+)/); if (m) { let lama = await ambilCatatan("hobi"); const baru = bersihNilai(m[1]); if (baru && !lama.some(x => samaNilai(x, baru))) lama.push(baru); await simpanLaci("hobi", lama); return; }
  m = t.match(/saya tinggal di (.+)/); if (m) { await simpanLaci("kota", [bersihNilai(m[1])]); return; }
  m = t.match(/aku tinggal di (.+)/); if (m) { await simpanLaci("kota", [bersihNilai(m[1])]); return; }
  m = t.match(/kerja saya (adalah )?(.+)/); if (m) { await simpanLaci("pekerjaan", [bersihNilai(m[2])]); return; }
  m = t.match(/pekerjaan saya (adalah )?(.+)/); if (m) { await simpanLaci("pekerjaan", [bersihNilai(m[2])]); return; }
  m = t.match(/saya kerja di (.+)/); if (m) { await simpanLaci("pekerjaan", [bersihNilai(m[1])]); return; }
  m = t.match(/aku kerja di (.+)/); if (m) { await simpanLaci("pekerjaan", [bersihNilai(m[1])]); return; }
  m = t.match(/saya sedang (.+)/); if (m) { await simpanLaci("perasaan", [bersihNilai(m[1])]); return; }
  m = t.match(/saya merasa (.+)/); if (m) { await simpanLaci("perasaan", [bersihNilai(m[1])]); return; }
  m = t.match(/saya lagi (.+)/); if (m) { await simpanLaci("perasaan", [bersihNilai(m[1])]); return; }
  m = t.match(/aku lagi (.+)/); if (m) { await simpanLaci("perasaan", [bersihNilai(m[1])]); return; }
  m = t.match(/aku sedang (.+)/); if (m) { await simpanLaci("perasaan", [bersihNilai(m[1])]); return; }
  m = t.match(/aku merasa (.+)/); if (m) { await simpanLaci("perasaan", [bersihNilai(m[1])]); return; }
  m = t.match(/panggil (aku|saya|gue) (.+)/); if (m) { await simpanLaci("nama", [bersihNilai(m[2])]); return; }
  m = t.match(/gue suka (.+)/); if (m) { let lama = await ambilCatatan("suka"); const baru = bersihNilai(m[1]); if (baru && !lama.some(x => samaNilai(x, baru))) lama.push(baru); await simpanLaci("suka", lama); return; }
  m = t.match(/(gue demen|aku demen|gue doyan|aku doyan) (.+)/); if (m) { let lama = await ambilCatatan("suka"); const baru = bersihNilai(m[2]); if (baru && !lama.some(x => samaNilai(x, baru))) lama.push(baru); await simpanLaci("suka", lama); return; }
  m = t.match(/gue tinggal di (.+)/); if (m) { await simpanLaci("kota", [bersihNilai(m[1])]); return; }
  m = t.match(/(kerjaan gue|kerjaan aku|kerjaan saya) (.+)/); if (m) { await simpanLaci("pekerjaan", [bersihNilai(m[2])]); return; }
  m = t.match(/gue lagi (.+)/); if (m) { await simpanLaci("perasaan", [bersihNilai(m[1])]); return; }
  if (t.length > 5 && !t.includes("tadi saya bilang") && !t.includes("tadi aku bilang")) {
    let lama = await ambilCatatan("catatan_mentah");
    const sudahAda = lama.some(x => samaNilai(x, teks));
    if (!sudahAda) { lama.push(teks); if (lama.length > 20) lama = lama.slice(-20); await simpanLaci("catatan_mentah", lama); }
  }
}
async function perintahLemariViaChat(teks) {
  const t = teks.toLowerCase().trim();
  let m = t.match(/ubah (.+) di (suka|hobi) jadi (.+)/);
  if (m) { let lama = await ambilCatatan(m[2]); lama = lama.map(x => samaNilai(x, m[1]) ? bersihNilai(m[3]) : x); await simpanLaci(m[2], lama); return "Siap Bos, sudah diubah jadi " + bersihNilai(m[3]) + "."; }
  m = t.match(/hapus (.+) dari (suka|hobi)/);
  if (m) { let lama = await ambilCatatan(m[2]); lama = lama.filter(x => !samaNilai(x, m[1])); await simpanLaci(m[2], lama); return "Siap Bos, " + bersihNilai(m[1]) + " sudah dihapus."; }
  m = t.match(/lupakan (.+)/);
  if (m) { for (let laci of ["suka","hobi","nama","kota","pekerjaan","perasaan"]) { let lama = await ambilCatatan(laci); lama = lama.filter(x => !samaNilai(x, m[1])); await simpanLaci(laci, lama); } return "Siap Bos, sudah dilupakan."; }
  m = t.match(/tambah (.+) ke (suka|hobi)/);
  if (m) { let lama = await ambilCatatan(m[2]); const baru = bersihNilai(m[1]); if (!lama.some(x => samaNilai(x, baru))) lama.push(baru); await simpanLaci(m[2], lama); return "Siap Bos, " + baru + " ditambah ke " + m[2] + "."; }
  return null;
}

// === PARSER V3.6 - URUTAN BEBAS + JAM KATA + WAJIB TANGGAL+JAM ===
function pecahTanggalDariTeks(t){
  let now = new Date();
  let m = t.match(/(?:tanggal\s*)?(\d{1,2})\s*(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|jan|feb|mar|apr|jun|jul|agu|sep|okt|nov|des)\s*(\d{4})?/);
  if (m) return { tanggal: Number(m[1]), bulan: MAP_BULAN[m[2]], tahun: m[3] ? Number(m[3]) : now.getFullYear(), teksAsli: m[0] };
  m = t.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
  if (m) return { tanggal: Number(m[1]), bulan: Number(m[2]), tahun: m[3] ? Number(m[3].length===2 ? "20"+m[3] : m[3]) : now.getFullYear(), teksAsli: m[0] };
  if (t.includes("lusa")) { let d=new Date(); d.setDate(d.getDate()+2); return { tanggal:d.getDate(), bulan:d.getMonth()+1, tahun:d.getFullYear(), teksAsli:"lusa" }; }
  if (t.includes("besok")) { let d=new Date(); d.setDate(d.getDate()+1); return { tanggal:d.getDate(), bulan:d.getMonth()+1, tahun:d.getFullYear(), teksAsli:"besok" }; }
  if (t.includes("hari ini")) return { tanggal: now.getDate(), bulan: now.getMonth()+1, tahun: now.getFullYear(), teksAsli:"hari ini" };
  return null;
}
function ambilTanggalDariTeks(t){ let p = pecahTanggalDariTeks(t); if (!p) return null; return p.tanggal + " " + DAFTAR_BULAN_NAMA[p.bulan]; }

// JAM KATA: pagi, siang, sore, malem/malam, setengah, kurang, lewat, seperempat
function pecahJamDariTeks(t){
  let s = t.toLowerCase();
  let m = s.match(/jam\s+setengah\s+(\d{1,2})\s*(pagi|siang|sore|malam|malem)?/);
  if (m) {
    let jamAngka = Number(m[1]); let menit = 30;
    let jamFinal = jamAngka - 1; if (jamFinal < 0) jamFinal = 23;
    let hasil = ubahJamSesuaiWaktu(jamFinal, m[2]);
    return { jam: hasil.jam, menit: menit, detik: "00", teksAsli: m[0] };
  }
  m = s.match(/jam\s+(\d{1,2})\s+kurang\s+(\d{1,2}|seperempat|setengah)/);
  if (m) {
    let jamAngka = Number(m[1]); let kurang = m[2]==="seperempat" ? 15 : m[2]==="setengah" ? 30 : Number(m[2]);
    let total = jamAngka*60 - kurang; if (total < 0) total += 1440;
    let jamFinal = Math.floor(total/60); let menit = total%60;
    return { jam: String(jamFinal).padStart(2,"0"), menit: String(menit).padStart(2,"0"), detik: "00", teksAsli: m[0] };
  }
  m = s.match(/jam\s+(\d{1,2})\s*(?:lewat|lebih)\s+(\d{1,2}|seperempat|setengah)/);
  if (m) {
    let jamAngka = Number(m[1]); let tambah = m[2]==="seperempat" ? 15 : m[2]==="setengah" ? 30 : Number(m[2]);
    let total = jamAngka*60 + tambah; let jamFinal = Math.floor(total/60)%24; let menit = total%60;
    return { jam: String(jamFinal).padStart(2,"0"), menit: String(menit).padStart(2,"0"), detik: "00", teksAsli: m[0] };
  }
  m = s.match(/jam\s+(\d{1,2})\s+seperempat/);
  if (m) return { jam: String(Number(m[1])).padStart(2,"0"), menit: "15", detik: "00", teksAsli: m[0] };
  m = s.match(/jam\s+(\d{1,2})(?:[:.\s](\d{2}))?(?:[:.\s](\d{2}))?\s*(pagi|siang|sore|malam|malem)?/);
  if (m) {
    let jamAngka = Number(m[1]); let menit = m[2] || "00"; let detik = m[3] || "00";
    let hasil = ubahJamSesuaiWaktu(jamAngka, m[4]);
    return { jam: hasil.jam, menit: String(menit).padStart(2,"0"), detik: String(detik).padStart(2,"0"), teksAsli: m[0] };
  }
  return null;
}
function ubahJamSesuaiWaktu(jamAngka, kataWaktu){
  if (!kataWaktu) return { jam: String(jamAngka).padStart(2,"0") };
  kataWaktu = kataWaktu.toLowerCase();
  if (kataWaktu === "pagi") {
    if (jamAngka === 12) return { jam: "00" };
    return { jam: String(jamAngka).padStart(2,"0") };
  }
  if (kataWaktu === "siang") {
    if (jamAngka === 12) return { jam: "12" };
    if (jamAngka >= 1 && jamAngka <= 5) return { jam: String(jamAngka+12).padStart(2,"0") };
    return { jam: String(jamAngka).padStart(2,"0") };
  }
  if (kataWaktu === "sore") {
    if (jamAngka >= 1 && jamAngka <= 6) return { jam: String(jamAngka+12).padStart(2,"0") };
    return { jam: String(jamAngka).padStart(2,"0") };
  }
  if (kataWaktu === "malam" || kataWaktu === "malem") {
    if (jamAngka === 12) return { jam: "00" };
    if (jamAngka >= 1 && jamAngka <= 11) return { jam: String(jamAngka+12).padStart(2,"0") };
    return { jam: String(jamAngka).padStart(2,"0") };
  }
  return { jam: String(jamAngka).padStart(2,"0") };
}

// PECAH SATU JADWAL - URUTAN BEBAS, WAJIB TANGGAL + JAM
function pecahSatuJadwal(potongan){
  let s = " " + potongan.toLowerCase().trim() + " ";
  s = s.replace(/\b(tolong|catat|tambah|buatkan|jadwalkan|ingatkan|ingetin|ingetkan|jadwal|bikin|masukin|tulis)\b/g, " ");
  s = s.replace(/\b(aku|saya|gue)\b/g, " ");
  let pTgl = pecahTanggalDariTeks(s);
  if (!pTgl) return null;
  s = s.replace(pTgl.teksAsli, " ");
  let pJam = pecahJamDariTeks(s);
  if (!pJam) return null;
  s = s.replace(pJam.teksAsli, " ");
  let kegiatan = s.replace(/\b(dan|terus|lalu|sama)\b/g, " ").replace(/\s+/g," ").trim();
  kegiatan = bersihNilai(kegiatan);
  if (!kegiatan || kegiatan.length < 2) return null;
  return { perintah:"catat", tanggal: pTgl.tanggal, bulan: pTgl.bulan, tahun: pTgl.tahun, jam: pJam.jam, menit: pJam.menit, detik: pJam.detik, kegiatan };
}

async function perintahKalenderViaChat(teks) {
  const t = teks.toLowerCase().trim();
  let m = null;
  m = t.match(/(?:ubah|ganti|pindah|edit)\s+jadwal\s+(.+?)\s+(?:jadi|ke)\s+(.+)/);
  if (m) {
    const cari = bersihNilai(m[1]);
    const tujuan = m[2];
    const semuaJadwal = await ambilSemuaJadwal();
    const ketemu = semuaJadwal.filter(j => (j.kegiatan || j.judul || "").toLowerCase().includes(cari.toLowerCase()));
    if (!ketemu.length) return "Tidak ketemu jadwal " + cari + " Bos, jadi gak bisa diubah.";
    let p = pecahTanggalDariTeks(tujuan) || pecahTanggalDariTeks(t);
    let tanggalBaru = p ? p.tanggal : ketemu[0].tanggal;
    let bulanBaru = p ? p.bulan : ketemu[0].bulan;
    let tahunBaru = p ? p.tahun : ketemu[0].tahun;
    let jamBaru = ketemu[0].jam || "09", menitBaru = ketemu[0].menit || "00";
    let pJam = pecahJamDariTeks(tujuan);
    if (pJam) { jamBaru = pJam.jam; menitBaru = pJam.menit; }
    for (let j of ketemu) { await hapusJadwal(j.id); }
    await simpanJadwal({ perintah:"catat", tanggal: tanggalBaru, bulan: bulanBaru, tahun: tahunBaru, jam: jamBaru, menit: menitBaru, detik: "00", kegiatan: ketemu[0].kegiatan || ketemu[0].judul });
    return "Siap Bos, jadwal " + cari + " sudah diubah jadi " + tanggalBaru + " " + DAFTAR_BULAN_NAMA[bulanBaru] + " " + tahunBaru + " jam " + jamBaru + ":" + menitBaru + ".";
  }
  let kataSimpan = t.includes("catat") || t.includes("jadwalkan") || t.includes("ingatkan") || t.includes("ingetin") || t.includes("ingetkan") || t.includes("buatkan") || t.includes("tambah jadwal") || t.includes("bikin jadwal") || t.includes("masukin jadwal") || t.includes("tulis jadwal") || t.startsWith("jadwal ");
  if (kataSimpan && !(t.includes(" apa") || t.includes(" ada jadwal") || t.includes(" punya jadwal"))) {
    let potonganList = [t];
    let pecahKasat = t.split(/,| dan | terus | lalu | sama /);
    if (pecahKasat.length > 1) {
      let adaTanggalDiKedua = pecahKasat.slice(1).some(p => pecahTanggalDariTeks(p) && pecahJamDariTeks(p));
      if (adaTanggalDiKedua) potonganList = pecahKasat;
    }
    let berhasil = [];
    let gagalKarenaTanggalJam = false;
    for (let pot of potonganList) {
      let hasil = pecahSatuJadwal(pot);
      if (hasil) { await simpanJadwal(hasil); berhasil.push(hasil); }
      else { if (potonganList.length === 1) gagalKarenaTanggalJam = true; }
    }
    if (berhasil.length > 0) {
      let teksHasil = berhasil.map(h => hitungHariOtomatis(h.tanggal, h.bulan, h.tahun) + " " + h.tanggal + " " + DAFTAR_BULAN_NAMA[h.bulan] + " " + h.tahun + " jam " + h.jam + ":" + h.menit + " " + h.kegiatan).join(", ");
      return "Siap Bos, sudah saya simpan " + berhasil.length + " jadwal. " + teksHasil + ".";
    }
    if (gagalKarenaTanggalJam) {
      return "Tanggal sama jamnya berapa Bos? Saya gak bisa simpan kalau gak ada tanggal sama jamnya. Contoh: catat jadwal 23 desember jam 9 pergi pasar.";
    }
  }
  if (t.includes("jadwal") && (t.includes("apa") || t.includes("ada") || t.includes("punya"))) {
    const semua = await ambilSemuaJadwal();
    const tanggalCari = ambilTanggalDariTeks(t);
    let cocok = []; let label = "besok";
    if (tanggalCari) {
      label = tanggalCari;
      cocok = semua.filter(j => (j.tanggalTeks || "").toLowerCase().includes(tanggalCari));
      if (!cocok.length) cocok = semua.filter(j => (j.tanggalTeks || "").toLowerCase().includes(tanggalCari.split(" ")[0]));
    } else if (t.includes("desember")) {
      label = "bulan desember";
      cocok = semua.filter(j => (j.tanggalTeks || "").toLowerCase().includes("des"));
    } else {
      if (t.includes("hari ini")) label = "hari ini";
      if (t.includes("lusa")) label = "lusa";
      if (t.includes("besok")) label = "besok";
      cocok = semua.filter(j => j.tanggalTeks === label);
    }
    await tampilkanJadwalKeLayar();
    if (!cocok.length) return "Tidak ada jadwal " + label + " Bos, kosong.";
    const list = cocok.map(j => "jam " + (j.jam||"?") + ":" + (j.menit||"00") + " " + (j.kegiatan||j.judul)).join(", ");
    return label + " kamu ada " + cocok.length + " jadwal Bos, " + list + ".";
  }
  m = t.match(/hapus jadwal (.+)/);
  if (m) {
    const jumlah = await hapusJadwalByJudul(bersihNilai(m[1]));
    if (jumlah > 0) return "Siap Bos, jadwal " + bersihNilai(m[1]) + " sudah dihapus.";
    return "Tidak ketemu jadwal " + bersihNilai(m[1]) + " Bos.";
  }
  if (t.includes("lihat jadwal") || t.includes("tampilkan jadwal") || t.includes("buka jadwal")) {
    const semua = await ambilSemuaJadwal();
    if (!semua.length) return "Belum ada jadwal Bos.";
    await tampilkanJadwalKeLayar();
    return "Ini jadwal kamu Bos, sudah saya tampilkan di layar.";
  }
  return null;
}

// === TAMPIL FULL LAYAR 20 DETIK - GUDANG CUMA NAMPILIN, TOMBOLNYA LAPOR KE MANAJER ===
let timerJadwal = null;
// Fungsi ini cuma jembatan ke manajer di depan, biar namanya gak tabrakan sama lepasTahan() mic di HTML
function mulaiTahanJadwal(id, tipe, el){
  if(window.MAVIX && window.MAVIX.laporTahanJadwal) window.MAVIX.laporTahanJadwal(id, tipe, el);
}
function lepasTahanJadwal(id, tipe, el){
  if(window.MAVIX && window.MAVIX.laporLepasJadwal) window.MAVIX.laporLepasJadwal(id, tipe, el);
}
async function tampilkanJadwalKeLayar() {
  const layar = document.getElementById("layarJadwal");
  if (!layar) return;
  const semua = await ambilSemuaJadwal();
  if (!semua.length) {
    layar.innerHTML = "<div style='text-align:center; margin-top:40vh; font-size:20px; color:#0A1220; opacity:0.7;'>Belum ada jadwal</div>";
  } else {
    layar.innerHTML = `
      <div id="bannerTahan" style="display:none; text-align:center; padding:12px; border-radius:12px; margin-bottom:12px; font-weight:bold; color:#0A1220;"></div>
      <div style='font-size:24px; font-weight:bold; margin-bottom:6px; text-align:center; color:#0A1220;'>📅 JADWAL KAMU</div>
      <div style='text-align:center; font-size:12px; color:#0A1220; opacity:0.6; margin-bottom:12px;'>Jangan diklik. DITAHAN 1 detik, ngomong, baru lepas.</div>
      <div style='overflow-x:auto;'>
      <table style='width:100%; background:#fff; border-collapse:collapse; font-size:14px; color:#0A1220;'>
        <tr style='background:#E8ECEF;'><th style='border:1px solid #C0C8D0; padding:8px;'>Tgl</th><th style='border:1px solid #C0C8D0; padding:8px;'>Bulan</th><th style='border:1px solid #C0C8D0; padding:8px;'>Tahun</th><th style='border:1px solid #C0C8D0; padding:8px;'>Hari</th><th style='border:1px solid #C0C8D0; padding:8px;'>Jam</th><th style='border:1px solid #C0C8D0; padding:8px;'>Kegiatan</th><th style='border:1px solid #C0C8D0; padding:8px;'>Aksi</th></tr>
        ` + semua.map(j => {
          let tgl = j.tanggal || "?"; let bln = j.bulanNama || j.tanggalTeks || "?"; let thn = j.tahun || "";
          let hari = j.hari || hitungHariOtomatis(j.tanggal, j.bulan, j.tahun) || "";
          let jamFull = (j.jam || "?") + ":" + (j.menit || "00") + ":" + (j.detik || "00");
          let keg = j.kegiatan || j.judul || "?";
          return `<tr><td style='border:1px solid #C0C8D0; padding:8px; text-align:center;'>${tgl}</td><td style='border:1px solid #C0C8D0; padding:8px; text-align:center;'>${bln}</td><td style='border:1px solid #C0C8D0; padding:8px; text-align:center;'>${thn}</td><td style='border:1px solid #C0C8D0; padding:8px; text-align:center; font-weight:bold;'>${hari}</td><td style='border:1px solid #C0C8D0; padding:8px; text-align:center;'>${jamFull}</td><td style='border:1px solid #C0C8D0; padding:8px;'>${keg}</td><td style='border:1px solid #C0C8D0; padding:8px; white-space:nowrap;'>
          <button onmousedown="mulaiTahanJadwal(${j.id}, 'edit', this)" onmouseup="lepasTahanJadwal(${j.id}, 'edit', this)" ontouchstart="mulaiTahanJadwal(${j.id}, 'edit', this)" ontouchend="lepasTahanJadwal(${j.id}, 'edit', this)" oncontextmenu="return false" style="background:#0066ff; border:none; color:#fff; border-radius:8px; padding:8px 10px; margin-right:4px;">✏️ TAHAN</button>
          <button onmousedown="mulaiTahanJadwal(${j.id}, 'hapus', this)" onmouseup="lepasTahanJadwal(${j.id}, 'hapus', this)" ontouchstart="mulaiTahanJadwal(${j.id}, 'hapus', this)" ontouchend="lepasTahanJadwal(${j.id}, 'hapus', this)" oncontextmenu="return false" style="background:#ff4444; border:none; color:#fff; border-radius:8px; padding:8px 10px;">❌ TAHAN</button>
          </td></tr>`;
        }).join("") + `</table></div><div style='text-align:center; color:#0A1220; opacity:0.5; margin-top:12px; font-size:13px;'>Hilang sendiri dalam 20 detik</div>`;
  }
  layar.classList.add('muncul');
  clearTimeout(timerJadwal);
  timerJadwal = setTimeout(()=>{ layar.classList.remove('muncul'); }, 20000);
}
async function ambilRingkasan() {
  const nama = await ambilCatatan("nama"); const suka = await ambilCatatan("suka"); const hobi = await ambilCatatan("hobi"); const kota = await ambilCatatan("kota"); const pekerjaan = await ambilCatatan("pekerjaan"); const perasaan = await ambilCatatan("perasaan");
  const ambilSatu = (arr) => (arr && arr.length ? arr[0] : "-"); const gabung = (arr) => (arr && arr.length ? arr.join(", ") : "-");
  return `Nama: ${ambilSatu(nama)}, Suka: ${gabung(suka)}, Hobi: ${gabung(hobi)}, Kota: ${ambilSatu(kota)}, Pekerjaan: ${ambilSatu(pekerjaan)}, Perasaan terakhir: ${ambilSatu(perasaan)}`;
}
window.bukaDB = bukaDB; window.simpanChat = simpanChat; window.ambilObrolanTerakhirUser = ambilObrolanTerakhirUser; window.ambilSemuaObrolan = ambilSemuaObrolan; window.ambilLimaTerakhir = ambilLimaTerakhir; window.ambilCatatan = ambilCatatan; window.simpanLaci = simpanLaci; window.ubahJadiTeks = ubahJadiTeks; window.bedahPerintah = bedahPerintah; window.perintahLemariViaChat = perintahLemariViaChat; window.ambilRingkasan = ambilRingkasan; window.simpanJadwal = simpanJadwal; window.ambilSemuaJadwal = ambilSemuaJadwal; window.hapusJadwal = hapusJadwal; window.perintahKalenderViaChat = perintahKalenderViaChat; window.tampilkanJadwalKeLayar = tampilkanJadwalKeLayar;
window.mulaiTahanJadwal = mulaiTahanJadwal; window.lepasTahanJadwal = lepasTahanJadwal; window.editJadwalDariOmongan = editJadwalDariOmongan;
