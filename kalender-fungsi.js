// kalender-fungsi.js - Cuma pecah tanggal + jam, gak ada DB - v7
// DB-nya pake db-mesin.js, lewat Otak Kecil
// PATOKAN: otak-kecil.js Manajer - panggil perintahKalender(teks, vec), return string / null
// PISAH v7: jadwal = ada waktu pasti, tugas = ada status selesai / belum
// BUDGET 300: jadwal + tugas 0 token ke Qwen, cuma dibaca Manajer 20 token saja

import * as DB from './db-mesin.js';

const DAFTAR_BULAN_NAMA = ["","januari","februari","maret","april","mei","juni","juli","agustus","september","oktober","november","desember"];
const DAFTAR_HARI = ["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
const MAP_BULAN = {januari:1, jan:1, februari:2, feb:2, maret:3, mar:3, april:4, apr:4, mei:5, juni:6, jun:6, juli:7, jul:7, agustus:8, agu:8, september:9, sep:9, oktober:10, okt:10, november:11, nov:11, desember:12, des:12};

function hitungHari(tanggal, bulan, tahun){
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

function pecahJamDariTeks(t){
  let s = t.toLowerCase();
  let m = s.match(/jam\s+setengah\s+(\d{1,2})\s*(pagi|siang|sore|malam|malem)?/);
  if (m) {
    let jamAngka = Number(m[1]); let menit = 30;
    let jamFinal = jamAngka - 1; if (jamFinal < 0) jamFinal = 23;
    let hasil = ubahJamSesuaiWaktu(jamFinal, m[2]);
    return { jam: hasil.jam, menit: menit, teksAsli: m[0] };
  }
  m = s.match(/jam\s+(\d{1,2})\s+kurang\s+(\d{1,2}|seperempat|setengah)/);
  if (m) {
    let jamAngka = Number(m[1]); let kurang = m[2]==="seperempat" ? 15 : m[2]==="setengah" ? 30 : Number(m[2]);
    let total = jamAngka*60 - kurang; if (total < 0) total += 1440;
    let jamFinal = Math.floor(total/60); let menit = total%60;
    return { jam: String(jamFinal).padStart(2,"0"), menit: String(menit).padStart(2,"0"), teksAsli: m[0] };
  }
  m = s.match(/jam\s+(\d{1,2})\s*(?:lewat|lebih)\s+(\d{1,2}|seperempat|setengah)/);
  if (m) {
    let jamAngka = Number(m[1]); let tambah = m[2]==="seperempat" ? 15 : m[2]==="setengah" ? 30 : Number(m[2]);
    let total = jamAngka*60 + tambah; let jamFinal = Math.floor(total/60)%24; let menit = total%60;
    return { jam: String(jamFinal).padStart(2,"0"), menit: String(menit).padStart(2,"0"), teksAsli: m[0] };
  }
  m = s.match(/jam\s+(\d{1,2})\s+seperempat/);
  if (m) return { jam: String(Number(m[1])).padStart(2,"0"), menit: "15", teksAsli: m[0] };
  m = s.match(/jam\s+(\d{1,2})(?:[:.\s](\d{2}))?\s*(pagi|siang|sore|malam|malem)?/);
  if (m) {
    let jamAngka = Number(m[1]); let menit = m[2] || "00";
    let hasil = ubahJamSesuaiWaktu(jamAngka, m[3]);
    return { jam: hasil.jam, menit: String(menit).padStart(2,"0"), teksAsli: m[0] };
  }
  return null;
}

function ambilKegiatanHapus(t){
  let s = " " + t.toLowerCase() + " ";
  s = s.replace(/\b(hapus|batal|batalkan|jadwal|catat|tambah|buatkan|jadwalkan|ingatkan|ingetin|ingetkan|bikin|masukin|tulis|aku|saya|gue|tolong|coba|mavix|bos)\b/g, " ");
  const pTgl = pecahTanggalDariTeks(s);
  if (pTgl) s = s.replace(pTgl.teksAsli, " ");
  const pJam = pecahJamDariTeks(s);
  if (pJam) s = s.replace(pJam.teksAsli, " ");
  s = s.replace(/\s+/g, " ").trim();
  return s;
}

function pecahSatuJadwal(potongan){
  let s = " " + potongan.toLowerCase() + " ";
  let pTgl = pecahTanggalDariTeks(s);
  if (!pTgl) return null;
  s = s.replace(pTgl.teksAsli, " ");
  let pJam = pecahJamDariTeks(s);
  if (!pJam) pJam = { jam: "00", menit: "00", teksAsli: "" };
  else s = s.replace(pJam.teksAsli, " ");
  let kegiatan = s.replace(/\b(dan|terus|lalu|sama|catat|tambah|buatkan|jadwalkan|ingatkan|ingetin|ingetkan|jadwal|bikin|masukin|tulis|aku|saya|gue)\b/g, " ").replace(/\s+/g," ").trim();
  if (!kegiatan || kegiatan.length < 2) return null;
  return { perintah:"catat", tanggal: pTgl.tanggal, bulan: pTgl.bulan, tahun: pTgl.tahun, jam: pJam.jam, menit: pJam.menit, kegiatan };
}

// BARU v7: ambil kegiatan tugas, contoh "ingatkan bayar listrik" -> "bayar listrik"
function ambilKegiatanTugas(t){
  let s = " " + t.toLowerCase() + " ";
  s = s.replace(/\b(tolong|coba|mavix|bos|ingatkan|ingetin|ingetkan|catat|tambah|buatkan|jadwalkan|jadwal|bikin|masukin|tulis|aku|saya|gue|sudah|udah)\b/g, " ");
  const pTgl = pecahTanggalDariTeks(s);
  if (pTgl) s = s.replace(pTgl.teksAsli, " ");
  const pJam = pecahJamDariTeks(s);
  if (pJam) s = s.replace(pJam.teksAsli, " ");
  s = s.replace(/\s+/g, " ").trim();
  return s;
}

// BARU v7: cek apakah ini tugas atau jadwal
function cekTipeTugasJadwal(t){
  const adaJam = pecahJamDariTeks(t) !== null;
  const adaTanggal = pecahTanggalDariTeks(t) !== null;
  const adaKataTugas = t.includes("bayar") || t.includes("beli") || t.includes("kerjakan") || t.includes("kerjain") || t.includes("kirim") || t.includes("telpon") || t.includes("telepon");
  // Aturan keras v7:
  // Ada jam / tanggal -> jadwal
  // Ada kata tugas tapi tidak ada jam / tanggal -> tugas
  // Ada 2-2nya -> 2-2nya
  if (adaJam || adaTanggal) {
    if (adaKataTugas) return "keduanya";
    return "jadwal";
  }
  if (adaKataTugas) return "tugas";
  return "jadwal";
}

export async function perintahKalender(teksAsli, vec) {
  const t = teksAsli.toLowerCase();

  // HAPUS TUGAS - "sudah bayar listrik", "hapus tugas bayar listrik"
  if (t.includes("sudah") || t.includes("udah") || t.includes("selesai")) {
    const target = ambilKegiatanTugas(t);
    let hapusTugas = 0;
    let hapusJadwal = 0;
    try {
      if (DB.ambilSemuaTugas) {
        const semuaTugas = await DB.ambilSemuaTugas();
        for (let tg of semuaTugas) {
          const keg = String(tg.kegiatan || "").toLowerCase();
          if (target && target.length >= 2 && (keg.includes(target) || target.includes(keg))) {
            await DB.hapusTugas(tg.id); hapusTugas++;
          }
        }
      }
    } catch (e) {}
    // Hapus juga di jadwal, supaya tidak duplikat, tidak diingatkan lagi
    try {
      const semuaJadwal = await DB.ambilSemuaJadwal();
      for (let j of semuaJadwal) {
        const kegJ = String(j.kegiatan || "").toLowerCase();
        if (target && target.length >= 2 && (kegJ.includes(target) || target.includes(kegJ))) {
          await DB.hapusJadwal(j.id); hapusJadwal++;
        }
      }
    } catch (e) {}
    if (hapusTugas || hapusJadwal) return "Siap Bos, sudah selesai, tidak diingatkan lagi.";
  }

  // HAPUS JADWAL / TUGAS
  if (t.includes("hapus") || t.includes("batal")) {
    const semua = await DB.ambilSemuaJadwal();
    const targetKegiatan = ambilKegiatanHapus(t);
    const targetTgl = pecahTanggalDariTeks(t);
    let hapusCount = 0;
    for (let j of semua) {
      const kegJ = String(j.kegiatan || "").toLowerCase();
      let cocokKegiatan = true;
      if (targetKegiatan && targetKegiatan.length >= 2) {
        cocokKegiatan = kegJ.includes(targetKegiatan) || targetKegiatan.includes(kegJ) || (vec && j.vec && DB.cosine(vec, j.vec) > 0.85);
      }
      let cocokTanggal = true;
      if (targetTgl) {
        cocokTanggal = (Number(j.tanggal) === targetTgl.tanggal && Number(j.bulan) === targetTgl.bulan && Number(j.tahun) === targetTgl.tahun);
      }
      if (cocokKegiatan && cocokTanggal) { await DB.hapusJadwal(j.id); hapusCount++; }
    }
    // Hapus juga di tugas, supaya tidak duplikat
    try {
      if (DB.ambilSemuaTugas) {
        const semuaTugas = await DB.ambilSemuaTugas();
        for (let tg of semuaTugas) {
          const keg = String(tg.kegiatan || "").toLowerCase();
          if (targetKegiatan && targetKegiatan.length >= 2 && (keg.includes(targetKegiatan) || targetKegiatan.includes(keg))) {
            await DB.hapusTugas(tg.id); hapusCount++;
          }
        }
      }
    } catch (e) {}
    if (hapusCount) return "Siap Bos, " + hapusCount + " jadwal / tugas sudah dihapus.";
    return "Tidak ketemu jadwalnya Bos.";
  }

  // TANYA TUGAS - "ada tugas apa?"
  if (t.includes("ada tugas") || t.includes("tugas apa") || t.includes("apa tugas")) {
    try {
      if (DB.ambilSemuaTugas) {
        const semuaTugas = await DB.ambilSemuaTugas();
        if (!semuaTugas.length) return "Gak ada tugas Bos.";
        const list = semuaTugas.slice(0, 3).map(tg => tg.kegiatan + " (" + (tg.status || "belum") + ")").join(", ");
        return "Ada Bos: " + list;
      }
    } catch (e) {}
    return "Gak ada tugas Bos.";
  }

  // TANYA JADWAL - "ada jadwal apa besok?"
  if (t.includes("ada jadwal") || t.includes("jadwal apa") || t.includes("apa jadwal")) {
    const semua = await DB.ambilSemuaJadwal();
    if (!semua.length) return "Gak ada jadwal Bos.";
    const targetTgl = pecahTanggalDariTeks(t);
    let listJadwal = semua;
    if (targetTgl) {
      listJadwal = semua.filter(j => Number(j.tanggal) === targetTgl.tanggal && Number(j.bulan) === targetTgl.bulan && Number(j.tahun) === targetTgl.tahun);
    }
    if (!listJadwal.length) return "Gak ada jadwal Bos.";
    const list = listJadwal.slice(0, 3).map(j => j.kegiatan + " tanggal " + j.tanggal + " jam " + j.jam + ":" + j.menit).join(", ");
    return "Ada Bos: " + list;
  }

  // CATAT - pisah jadwal / tugas v7
  const tipe = cekTipeTugasJadwal(t);
  // Kalau tugas saja, tidak perlu tanggal, simpan ke kotak tugas
  if (tipe === "tugas") {
    const kegiatan = ambilKegiatanTugas(t);
    if (kegiatan && kegiatan.length >= 2) {
      try {
        if (DB.simpanTugas) {
          await DB.simpanTugas({ kegiatan, status: "belum" });
          return "Siap Bos, tugas sudah dicatat: " + kegiatan + ".";
        }
      } catch (e) {}
    }
    return null;
  }
  // Kalau jadwal atau keduanya
  let potonganList = [t];
  let pecahKasat = t.split(/,| dan | terus | lalu | sama /);
  if (pecahKasat.length > 1) {
    let adaTanggalDiKedua = pecahKasat.slice(1).some(p => pecahTanggalDariTeks(p) && pecahJamDariTeks(p));
    if (adaTanggalDiKedua) potonganList = pecahKasat;
  }
  let hasil = [];
  for (let pot of potonganList) {
    let satu = pecahSatuJadwal(pot);
    if (satu) { await DB.simpanJadwal(satu); hasil.push(satu); }
  }
  if (hasil.length) {
    // Kalau keduanya, simpan juga ke tugas, supaya tidak hilang
    if (tipe === "keduanya") {
      try {
        if (DB.simpanTugas) {
          for (let h of hasil) await DB.simpanTugas({ kegiatan: h.kegiatan, status: "belum" });
        }
      } catch (e) {}
      return "Siap Bos, sudah dicatat " + hasil.length + " jadwal + tugas.";
    }
    return "Siap Bos, sudah dicatat " + hasil.length + " jadwal.";
  }
  // Kalau gagal pecah jadwal tapi ada kata tugas, coba simpan tugas
  if (tipe === "keduanya") {
    const kegiatan = ambilKegiatanTugas(t);
    if (kegiatan && kegiatan.length >= 2 && DB.simpanTugas) {
      await DB.simpanTugas({ kegiatan, status: "belum" });
      return "Siap Bos, tugas sudah dicatat: " + kegiatan + ".";
    }
  }
  return null;
}
