const DB_NAMA_KAL = "OtakKecilCS";
let dbKal = null;
let fnEmbeddingKal = null;
function setEmbeddingKal(fn) { fnEmbeddingKal = fn; }
function bukaDBKal() {
  return new Promise((res, rej) => {
    if (dbKal) { res(dbKal); return; }
    const req = indexedDB.open(DB_NAMA_KAL, 6);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains("lemari")) d.createObjectStore("lemari", { keyPath: "laci" });
      if (!d.objectStoreNames.contains("obrolan")) d.createObjectStore("obrolan", { keyPath: "id", autoIncrement: true });
      if (!d.objectStoreNames.contains("jadwal")) d.createObjectStore("jadwal", { keyPath: "id", autoIncrement: true });
    };
    req.onsuccess = () => { dbKal = req.result; res(dbKal); };
    req.onerror = () => rej(req.error);
  });
}
function teksBersihKal(teks) {
  return String(teks || "").toLowerCase().replace(/[.,!?;:"]/g, " ").replace(/\s+/g, " ").trim();
}
async function vecKal(teks) {
  if (!fnEmbeddingKal) return null;
  try {
    const v = await fnEmbeddingKal(teksBersihKal(teks));
    return Array.isArray(v) ? v : (v && v.data ? Array.from(v.data) : null);
  } catch (e) { return null; }
}
function cosineKal(a, b) {
  if (!a || !b || !a.length || !b.length) return 0;
  let dot = 0, na = 0, nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  if (!na || !nb) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}
function normalisasiTeks(t) {
  let s = " " + String(t || "").toLowerCase() + " ";
  s = s.replace(/\b(sekitar|kira-kira|kurang lebih|sekitaran)\b/g, " ");
  s = s.replace(/\b(sore-sore|malem-malem|pagi-pagi|siang-siang)\b/g, (m) => m.split("-")[0]);
  s = s.replace(/jam\s+(\d+)\s*-an/g, "jam $1");
  s = s.replace(/\b(tolong|mohon)\b/g, " ");
  s = s.replace(/\s+/g, " ").trim();
  return s;
}
function bersihNilaiKal(v) {
  if (!v) return "";
  let s = String(v).trim();
  return s.trim().replace(/\?+$/g, "").replace(/\.+$/g, "").replace(/,$/g, "").trim();
}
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
async function cariMaksudKalender(teks) {
  if (!fnEmbeddingKal) return null;
  const vecTeks = await vecKal(teks);
  if (!vecTeks) return null;
  const contoh = { catat: "catat besok jam 3 pergi ke mall", ubah: "ubah jadwal ke mall jadi jam 5", hapus: "hapus jadwal ke mall", tanya: "ada jadwal apa besok" };
  let terbaik = { maksud: null, skor: 0 };
  for (let k of Object.keys(contoh)) {
    const v = await vecKal(contoh[k]);
    const s = cosineKal(vecTeks, v);
    if (s > terbaik.skor) terbaik = { maksud: k, skor: s };
  }
  if (terbaik.skor < 0.6) return null;
  return terbaik.maksud;
}
function pecahSatuJadwal(potongan){
  let s = " " + normalisasiTeks(potongan) + " ";
  let pTgl = pecahTanggalDariTeks(s);
  if (!pTgl) return null;
  s = s.replace(pTgl.teksAsli, " ");
  let pJam = pecahJamDariTeks(s);
  if (!pJam) return null;
  s = s.replace(pJam.teksAsli, " ");
  let kegiatan = s.replace(/\b(dan|terus|lalu|sama|catat|tambah|buatkan|jadwalkan|ingatkan|ingetin|ingetkan|jadwal|bikin|masukin|tulis|aku|saya|gue)\b/g, " ").replace(/\s+/g," ").trim();
  kegiatan = bersihNilaiKal(kegiatan);
  if (!kegiatan || kegiatan.length < 2) return null;
  return { perintah:"catat", tanggal: pTgl.tanggal, bulan: pTgl.bulan, tahun: pTgl.tahun, jam: pJam.jam, menit: pJam.menit, detik: pJam.detik, kegiatan };
}
async function simpanJadwal(data) {
  if (!dbKal) await bukaDBKal();
  return new Promise(async (res) => {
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
      const isiGabung = kegiatan + " " + tanggal + " " + bulanNama + " " + tahun + " jam " + jam + ":" + menit;
      const vec = await vecKal(isiGabung);
      const item = { perintah: data.perintah || "catat", tanggal, bulan, bulanNama, tahun, hari, jam, menit, detik, kegiatan, tanggalTeks: tanggal + " " + bulanNama, judul: kegiatan, waktu: Date.now(), teksBersih: teksBersihKal(isiGabung), vec, skor: 0, terakhirDipakai: 0, sumber: "jadwal", ringkasan: isiGabung.slice(0,120), topik: "jadwal" };
      const tx = dbKal.transaction("jadwal", "readwrite");
      tx.objectStore("jadwal").add(item);
      tx.oncomplete = async () => { await tampilkanJadwalKeLayar(); res(true); };
      tx.onerror = () => res(false);
    } catch(e) { console.log("simpanJadwal error:", e); res(false); }
  });
}
async function ambilSemuaJadwal() {
  if (!dbKal) await bukaDBKal();
  return new Promise((res) => {
    try {
      const tx = dbKal.transaction("jadwal", "readonly");
      const req = tx.objectStore("jadwal").getAll();
      req.onsuccess = () => res(req.result || []);
      req.onerror = () => res([]);
    } catch(e) { res([]); }
  });
}
async function ambilSemuaJadwalBuatOtakKecil() {
  const semua = await ambilSemuaJadwal();
  return semua.map(j => {
    const isi = (j.kegiatan || j.judul || "") + " " + (j.tanggal || "") + " " + (j.bulanNama || "") + " " + (j.tahun || "") + " jam " + (j.jam || "") + ":" + (j.menit || "");
    return { isi: isi.trim(), teksBersih: j.teksBersih || teksBersihKal(isi), waktu: j.waktu || 0, vec: j.vec || null, skor: j.skor || 0, terakhirDipakai: j.terakhirDipakai || 0, sumber: "jadwal", ringkasan: j.ringkasan || isi.slice(0,120), topik: "jadwal", kunci: j.id };
  });
}
async function hapusJadwal(id) {
  if (!dbKal) await bukaDBKal();
  return new Promise((res) => {
    const tx = dbKal.transaction("jadwal", "readwrite");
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
async function editJadwalDariOmongan(id, teksAsli){
  let semua = await ambilSemuaJadwal();
  let lama = semua.find(j => j.id === Number(id));
  if(!lama) return null;
  let t = normalisasiTeks(teksAsli);
  t = t.replace(/.*edit\s+(jadi|ke)?\s*/, "");
  let tanggalBaru = lama.tanggal, bulanBaru = lama.bulan, tahunBaru = lama.tahun;
  let jamBaru = lama.jam, menitBaru = lama.menit;
  let kegiatanBaru = lama.kegiatan || lama.judul;
  let pTgl = pecahTanggalDariTeks(t);
  if(pTgl){ tanggalBaru = pTgl.tanggal; bulanBaru = pTgl.bulan; tahunBaru = pTgl.tahun; t = t.replace(pTgl.teksAsli, " "); }
  let pJam = pecahJamDariTeks(t);
  if(pJam){ jamBaru = pJam.jam; menitBaru = pJam.menit; t = t.replace(pJam.teksAsli, " "); }
  let sisa = t.replace(/\b(jamnya|tanggalnya|kegiatannya)\b/g, " ").replace(/\s+/g," ").trim();
  sisa = bersihNilaiKal(sisa);
  if(sisa && sisa.length >= 2 && sisa !== "jam" && sisa !== "tanggal"){ kegiatanBaru = sisa; }
  await hapusJadwal(id);
  await simpanJadwal({ perintah:"catat", tanggal: tanggalBaru, bulan: bulanBaru, tahun: tahunBaru, jam: jamBaru, menit: menitBaru, detik:"00", kegiatan: kegiatanBaru });
  return { tanggal: tanggalBaru, bulan: bulanBaru, bulanNama: DAFTAR_BULAN_NAMA[bulanBaru], tahun: tahunBaru, jam: jamBaru, menit: menitBaru, kegiatan: kegiatanBaru };
}
async function perintahKalenderViaChat(teks) {
  const maksud = await cariMaksudKalender(teks);
  const t = normalisasiTeks(teks);
  if (maksud === "ubah") {
    const semuaJadwal = await ambilSemuaJadwal();
    let vecTeks = await vecKal(teks);
    let terbaik = null, skorTerbaik = 0;
    for (let j of semuaJadwal) {
      if (!j.vec || !vecTeks) continue;
      const s = cosineKal(vecTeks, j.vec);
      if (s > skorTerbaik) { skorTerbaik = s; terbaik = j; }
    }
    if (!terbaik) return "Tidak ketemu jadwalnya Bos.";
    let p = pecahTanggalDariTeks(t);
    let tanggalBaru = p ? p.tanggal : terbaik.tanggal;
    let bulanBaru = p ? p.bulan : terbaik.bulan;
    let tahunBaru = p ? p.tahun : terbaik.tahun;
    let jamBaru = terbaik.jam || "09", menitBaru = terbaik.menit || "00";
    let pJam = pecahJamDariTeks(t);
    if (pJam) { jamBaru = pJam.jam; menitBaru = pJam.menit; }
    await hapusJadwal(terbaik.id);
    await simpanJadwal({ perintah:"catat", tanggal: tanggalBaru, bulan: bulanBaru, tahun: tahunBaru, jam: jamBaru, menit: menitBaru, detik: "00", kegiatan: terbaik.kegiatan || terbaik.judul });
    return "Siap Bos, jadwal sudah diubah jadi " + tanggalBaru + " " + DAFTAR_BULAN_NAMA[bulanBaru] + " " + tahunBaru + " jam " + jamBaru + ":" + menitBaru + ".";
  }
  if (maksud === "hapus") {
    const semuaJadwal = await ambilSemuaJadwal();
    let vecTeks = await vecKal(teks);
    let hapusCount = 0;
    for (let j of semuaJadwal) {
      if (!j.vec || !vecTeks) continue;
      const s = cosineKal(vecTeks, j.vec);
      if (s > 0.7) { await hapusJadwal(j.id); hapusCount++; }
    }
    if (hapusCount) return "Siap Bos, " + hapusCount + " jadwal sudah dihapus.";
    return "Tidak ketemu jadwalnya Bos.";
  }
  if (maksud === "catat" || maksud === null) {
    let potonganList = [t];
    let pecahKasat = t.split(/,| dan | terus | lalu | sama /);
    if (pecahKasat.length > 1) {
      let adaTanggalDiKedua = pecahKasat.slice(1).some(p => pecahTanggalDariTeks(p) && pecahJamDariTeks(p));
      if (adaTanggalDiKedua) potonganList = pecahKasat;
    }
    let hasil = [];
    for (let pot of potonganList) {
      let satu = pecahSatuJadwal(pot);
      if (satu) { await simpanJadwal(satu); hasil.push(satu); }
    }
    if (hasil.length) return "Siap Bos, sudah dicatat " + hasil.length + " jadwal.";
  }
  return null;
}
