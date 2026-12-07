// OTAK DEPAN - MAVIX V4.6 - MANAJER PINTAR
// FIX V4.6: LEMARI DULU, BARU KALENDER
// - Bug V4.5: "catat nama saya hafiz" dikira jadwal, soalnya kalender ngecek kata "catat" doang
// - Fix: bedahPerintah naik ke atas, kalau ketemu pola nama/suka/hobi, STOP, jangan ke kalender
// - Kalender cuma jalan kalau ada tanggal + jam beneran, atau kata jadwal yang jelas
// UPDATE: Kirim suaraAktif ke server, biar server tau lagi Verra / Mavix yang jawab

window.MAVIX = window.MAVIX || {};
window.MAVIX.sedangProses = false;
window.MAVIX.bicaraOlehDepan = false;

const URL_SERVER = "https://robot-py.onrender.com";
let idTanyaTerbaru = 0;
let controllerAktif = null;
let ringkasanKepala = "";

async function mulaiOtakDepan() {
  try {
    if (typeof ambilRingkasan === 'function') {
      ringkasanKepala = await ambilRingkasan();
      console.log("Ringkasan awal:", ringkasanKepala);
    }
  } catch(e) {}
}

async function ambilRiwayatUntukServer() {
  try {
    if (typeof ambilLimaTerakhir === 'function') {
      const lima = await ambilLimaTerakhir();
      return lima.map(c => ({ siapa: c.siapa, teks: c.teks }));
    }
    if (typeof ambilSemuaObrolan === 'function') {
      const semua = await ambilSemuaObrolan();
      return semua.slice(-5).map(c => ({ siapa: c.siapa, teks: c.teks }));
    }
  } catch(e) {}
  return [];
}

// === V4.6: PENJAGA - APAKAH INI OMONGAN LEMARI, BUKAN JADWAL? ===
function apakahOmonganLemari(t) {
  let s = t.toLowerCase();
  // Kalau ada pola ini, ini PASTI lemari, bukan jadwal. Jangan lempar ke kalender.
  if (s.includes("nama saya") || s.includes("namaku") || s.includes("nama aku") || s.includes("panggil aku") || s.includes("panggil saya")) return true;
  if (s.includes("saya suka") || s.includes("aku suka") || s.includes("gue suka") || s.includes("gue demen") || s.includes("aku demen") || s.includes("gue doyan") || s.includes("aku doyan")) return true;
  if (s.includes("hobi saya") || s.includes("hobiku") || s.includes("hobi aku")) return true;
  if (s.includes("tinggal di")) return true;
  if (s.includes("kerja saya") || s.includes("pekerjaan saya") || s.includes("saya kerja di") || s.includes("aku kerja di") || s.includes("gue kerja") || s.includes("kerjaan gue") || s.includes("kerjaan aku")) return true;
  if (s.includes("saya sedang") || s.includes("saya merasa") || s.includes("saya lagi") || s.includes("aku lagi") || s.includes("aku sedang") || s.includes("aku merasa") || s.includes("gue lagi")) return true;
  // "catat nama saya..." itu lemari, bukan jadwal. "catat" doang yang jadwal.
  if (s.includes("catat nama") || s.includes("catat") && (s.includes("nama") || s.includes("suka") || s.includes("hobi"))) return true;
  return false;
}

// === V4.6: PENJAGA - APAKAH INI JADWAL BENERAN? ===
function apakahMungkinJadwal(t) {
  let s = t.toLowerCase();
  // Kalau gak ada kata jadwal sama sekali, bukan jadwal
  let adaKataJadwal = s.includes("catat") || s.includes("jadwal") || s.includes("ingatkan") || s.includes("ingetin") || s.includes("ingetkan") || s.includes("jadwalkan") || s.includes("buatkan jadwal") || s.includes("tambah jadwal");
  if (!adaKataJadwal) return false;
  // Kalau ini omongan lemari, bukan jadwal (penjaga ganda)
  if (apakahOmonganLemari(s)) return false;
  // Kalau ada kata jadwal tapi gak ada tanggal + jam, biarin kalender yang nanya, tapi jangan kalau cuma "catat nama"
  return true;
}

window.MAVIX.tahanJadwal = null;

async function tebakMaksudEdit(teksOmongan, jadwalLama){
  try {
    let res = await fetch(URL_SERVER + "/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pesan: "Kamu adalah penerjemah edit jadwal. Jadwal lama: tanggal " + jadwalLama.tanggal + " " + (jadwalLama.bulanNama || jadwalLama.bulan) + " " + jadwalLama.tahun + " jam " + jadwalLama.jam + ":" + jadwalLama.menit + " kegiatan " + (jadwalLama.kegiatan || jadwalLama.judul) + ". User bilang: '" + teksOmongan + "'. Balas HANYA dalam format JSON seperti ini, tanpa kata lain: {\"tanggal\": 24, \"bulan\": 12, \"tahun\": 2026, \"jam\": \"10\", \"menit\": \"00\", \"kegiatan\": \"pergi ke mall\", \"hapus\": false, \"batal\": false}. Kalau user bilang hapus, isi hapus true. Kalau user bilang batal, isi batal true. Kalau ada yang gak disebut user, isi pakai jadwal lama. Tanggal/bulan/tahun pakai angka. Jam/menit pakai string 2 digit.",
        riwayat: [],
        ringkasan: ""
      })
    });
    if(!res.ok) return null;
    let data = await res.json();
    let jawaban = (data.jawaban || data.reply || data.respon || "").toString().trim();
    console.log("AI TEBAK EDIT:", jawaban);
    let m = jawaban.match(/\{.*\}/s);
    if(!m) return null;
    let hasil = JSON.parse(m[0]);
    if(!hasil || typeof hasil !== "object") return null;
    return hasil;
  } catch(e) { console.log("tebakMaksudEdit error:", e); return null; }
}

window.MAVIX.laporTahanJadwal = function(id, tipe, el){
  window.MAVIX.tahanJadwal = { id: id, tipe: tipe, el: el, sudahMasuk: true };
  if(el){ el.style.background = tipe==="hapus" ? "#ff0000" : "#0066ff"; el.style.transform = "scale(1.2)"; }
  if(navigator.vibrate) navigator.vibrate(50);
  let banner = document.getElementById("bannerTahan");
  if(banner){
    if(tipe==="hapus"){ banner.innerHTML = "🔴 LAGI DITAHAN - HAPUS<br><span style='font-size:14px; font-weight:normal;'>Ngomong bebas aja: <b>iya hapus</b> / <b>hapus aja</b> / <b>gak jadi</b> terus lepas</span>"; banner.style.background = "#ffe0e0"; }
    else { banner.innerHTML = "🔵 LAGI DITAHAN - EDIT<br><span style='font-size:14px; font-weight:normal;'>Ngomong bebas: <b>jadiin besok pagi</b> / <b>mundurin sejam</b> / <b>ganti ke mall</b> / <b>majuin ke tanggal 24</b> terus lepas</span>"; banner.style.background = "#ddeeff"; }
    banner.style.display = "block";
  }
  console.log("MANAJER: lagi nahan jadwal", id, tipe);
};

window.MAVIX.laporLepasJadwal = async function(id, tipe, el){
  let tahan = window.MAVIX.tahanJadwal;
  if(el){ el.style.background = ""; el.style.transform = ""; }
  let banner = document.getElementById("bannerTahan");
  if(banner) banner.style.display = "none";
  window.MAVIX.tahanJadwal = null;
  if(!tahan || !tahan.sudahMasuk) return;
  let teks = (window.MAVIX.teksTerakhirDidengar || "").toLowerCase().trim();
  console.log("MANAJER PINTAR denger pas tahan:", teks, "tipe:", tipe, "id:", id);
  if(!teks){
    if(typeof bicara === "function") await bicara("Gak kedengeran Bos, coba tahan lagi terus ngomong.");
    return;
  }
  if(tipe === "hapus"){
    if(teks.includes("gak jadi") || teks.includes("ga jadi") || teks.includes("batal") || teks.includes("jangan")){
      if(typeof bicara === "function") await bicara("Siap Bos, batal hapus.");
      return;
    }
    if(teks.includes("hapus") || teks === "iya" || teks === "ya" || teks.includes("iya hapus") || teks.includes("buang")){
      if(typeof hapusJadwal === "function") await hapusJadwal(id);
      if(typeof bicara === "function") await bicara("Siap Bos, sudah dihapus.");
      return;
    }
    if(typeof bicara === "function") await bicara("Maksud kamu mau hapus atau gak Bos? Tadi kedengeran " + teks + ".");
    return;
  }
  if(tipe === "edit"){
    if(teks.includes("batal") || teks.includes("gak jadi") || teks.includes("ga jadi")){
      if(typeof bicara === "function") await bicara("Siap Bos, batal edit.");
      return;
    }
    let semua = [];
    if(typeof ambilSemuaJadwal === "function") semua = await ambilSemuaJadwal();
    let lama = semua.find(j => j.id === Number(id));
    if(!lama){
      if(typeof bicara === "function") await bicara("Jadwalnya gak ketemu Bos.");
      return;
    }
    let hasilAI = await tebakMaksudEdit(teks, lama);
    if(hasilAI && !hasilAI.batal){
      if(hasilAI.hapus){
        if(typeof hapusJadwal === "function") await hapusJadwal(id);
        if(typeof bicara === "function") await bicara("Siap Bos, sudah dihapus.");
        return;
      }
      if(typeof hapusJadwal === "function") await hapusJadwal(id);
      if(typeof simpanJadwal === "function") await simpanJadwal({ perintah:"catat", tanggal: Number(hasilAI.tanggal) || lama.tanggal, bulan: Number(hasilAI.bulan) || lama.bulan, tahun: Number(hasilAI.tahun) || lama.tahun, jam: String(hasilAI.jam || lama.jam).padStart(2,"0"), menit: String(hasilAI.menit || lama.menit).padStart(2,"0"), detik:"00", kegiatan: hasilAI.kegiatan || lama.kegiatan || lama.judul });
      if(typeof bicara === "function") await bicara("Siap Bos, sudah diubah jadi " + (hasilAI.tanggal || lama.tanggal) + " " + DAFTAR_BULAN_NAMA[Number(hasilAI.bulan) || lama.bulan] + " jam " + String(hasilAI.jam || lama.jam).padStart(2,"0") + ":" + String(hasilAI.menit || lama.menit).padStart(2,"0") + " " + (hasilAI.kegiatan || lama.kegiatan || lama.judul));
      return;
    }
    if(typeof editJadwalDariOmongan === "function"){
      let hasilLama = await editJadwalDariOmongan(id, teks);
      if(hasilLama){
        if(typeof bicara === "function") await bicara("Siap Bos, sudah diubah jadi " + hasilLama.tanggal + " " + hasilLama.bulanNama + " jam " + hasilLama.jam + ":" + hasilLama.menit + " " + hasilLama.kegiatan);
        return;
      }
    }
    if(typeof bicara === "function") await bicara("Gak ngerti Bos. Coba lagi, contoh: jadiin besok pagi, atau mundurin sejam.");
    return;
  }
};

async function tanyaKeMAVIX(teksBos) {
  if (!teksBos) return "";
  const teks = String(teksBos).trim();
  if (!teks) return "";
  if (window.MAVIX.tahanJadwal && window.MAVIX.tahanJadwal.sudahMasuk) {
    console.log("MANAJER: lagi nahan jadwal, chat biasa ditahan dulu:", teks);
    return "";
  }
  idTanyaTerbaru++;
  const idSaya = idTanyaTerbaru;
  try { if (controllerAktif) controllerAktif.abort(); } catch(e) {}
  const controllerSaya = new AbortController();
  controllerAktif = controllerSaya;
  const masihTerbaru = () => idSaya === idTanyaTerbaru;
  window.MAVIX.sedangProses = true;
  const bicaraSekali = async (j) => {
    if (!masihTerbaru()) return;
    if (!j) return;
    let teksSuara = typeof j === 'string' ? j : j.teks || "";
    let gambar = typeof j === 'object' ? j.gambar : null;
    if (gambar && typeof tampilkanGambar === 'function') tampilkanGambar(gambar);
    if (!teksSuara) return;
    if (typeof bicara === 'function') await bicara(teksSuara);
  };
  try {
    if (typeof simpanChat === 'function') await simpanChat(teks, "user");
    if (!masihTerbaru()) return "";

    // ===== V4.6 FIX: 1. LEMARI EDIT DULU (ubah/hapus/lupakan/tambah) =====
    if (typeof perintahLemariViaChat === 'function') {
      try {
        const jawabLemari = await perintahLemariViaChat(teks);
        if (!masihTerbaru()) return "";
        if (jawabLemari) {
          if (typeof simpanChat === 'function') await simpanChat(jawabLemari, "mavix");
          try { if (typeof ambilRingkasan === 'function') ringkasanKepala = await ambilRingkasan(); } catch(e) {}
          await bicaraSekali(jawabLemari);
          return jawabLemari;
        }
      } catch(e) { console.log("lemari error:", e); }
    }

    // ===== V4.6 FIX: 2. BEDAH LEMARI DULU - INI YANG DULU DI BAWAH, SEKARANG NAIK =====
    // Kalau ini omongan lemari (nama/suka/hobi/dll), simpen, terus STOP. Jangan ke kalender.
    const tKecil = teks.toLowerCase();
    let iniLemari = apakahOmonganLemari(tKecil);
    if (typeof bedahPerintah === 'function' && !tKecil.includes("tadi saya bilang") && !tKecil.includes("tadi aku bilang") && !tKecil.includes("tadi gue bilang")) {
      try { await bedahPerintah(teks); } catch(e) {}
      try { if (typeof ambilRingkasan === 'function') ringkasanKepala = await ambilRingkasan(); } catch(e) {}
    }
    if (!masihTerbaru()) return "";
    if (iniLemari) {
      // Udah kesimpen di bedahPerintah di atas. Kasih jawaban konfirmasi, jangan lanjut ke kalender.
      let konfirmasi = "Siap Bos, sudah saya ingat.";
      // Bikin jawaban yang enak sesuai isinya
      if (tKecil.includes("nama saya") || tKecil.includes("namaku") || tKecil.includes("nama aku") || tKecil.includes("panggil")) {
        let namaBaru = teks.replace(/.*nama saya (adalah )?/i, "").replace(/.*namaku /i, "").replace(/.*nama aku /i, "").replace(/.*panggil (aku|saya|gue) /i, "").trim();
        if (namaBaru) konfirmasi = "Siap Bos " + namaBaru + ", sudah saya ingat namanya.";
        else konfirmasi = "Siap Bos, namanya sudah saya ingat.";
      } else if (tKecil.includes("suka") || tKecil.includes("demen") || tKecil.includes("doyan")) {
        konfirmasi = "Siap Bos, sudah saya ingat kesukaan Bos.";
      } else if (tKecil.includes("hobi")) {
        konfirmasi = "Siap Bos, hobinya sudah saya ingat.";
      } else if (tKecil.includes("tinggal di")) {
        konfirmasi = "Siap Bos, kotanya sudah saya ingat.";
      } else if (tKecil.includes("kerja") || tKecil.includes("pekerjaan")) {
        konfirmasi = "Siap Bos, pekerjaannya sudah saya ingat.";
      }
      console.log("V4.6: Ini LEMARI, stop di sini, gak ke kalender. Teks:", teks);
      if (typeof simpanChat === 'function') await simpanChat(konfirmasi, "mavix");
      await bicaraSekali(konfirmasi);
      return konfirmasi;
    }

    // ===== V4.6 FIX: 3. BARU KALENDER - TAPI CUMA KALAU MUNGKIN JADWAL =====
    if (typeof perintahKalenderViaChat === 'function' && apakahMungkinJadwal(tKecil)) {
      try {
        console.log("CEK KALENDER:", teks);
        const jawabKalender = await perintahKalenderViaChat(teks);
        console.log("HASIL KALENDER:", jawabKalender);
        if (!masihTerbaru()) return "";
        if (jawabKalender) {
          if (typeof simpanChat === 'function') await simpanChat(jawabKalender, "mavix");
          await bicaraSekali(jawabKalender);
          return jawabKalender;
        }
      } catch(e) { console.log("kalender error:", e); }
    } else {
      console.log("V4.6: Skip kalender, bukan jadwal. Teks:", teks);
    }

    // ===== 4. NGOBROL BIASA =====
    if (!masihTerbaru()) return "";
    if (typeof fikirKecil === 'function') {
      window.MAVIX.bicaraOlehDepan = true;
      let jawabKecil = null;
      try { jawabKecil = await fikirKecil(teks); } finally { window.MAVIX.bicaraOlehDepan = false; }
      if (!masihTerbaru()) return "";
      if (jawabKecil) {
        if (typeof simpanChat === 'function') await simpanChat(typeof jawabKecil === 'string' ? jawabKecil : jawabKecil.teks, "mavix");
        await bicaraSekali(jawabKecil);
        return typeof jawabKecil === 'string' ? jawabKecil : jawabKecil.teks;
      }
    }
    const riwayat = await ambilRiwayatUntukServer();
    if (!masihTerbaru()) return "";
    const riwayatPendek = riwayat.slice(-2);
    const timerTimeout = setTimeout(() => { try { controllerSaya.abort(); } catch(e) {} }, 25000);
    try {
      const res = await fetch(URL_SERVER + "/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // UBAH: tambah suara, biar server tau lagi Verra / Mavix
        body: JSON.stringify({ pesan: teks, riwayat: riwayatPendek, ringkasan: ringkasanKepala, suara: window.MAVIX.suaraAktif || "verra" }),
        signal: controllerSaya.signal
      });
      if (!masihTerbaru()) return "";
      if (!res.ok) throw new Error("Server error " + res.status);
      const data = await res.json();
      const jawaban = (data.jawaban || data.reply || data.respon || "").toString().trim();
      if (!jawaban) throw new Error("Jawaban kosong");
      try { if (typeof ambilRingkasan === 'function') ringkasanKepala = await ambilRingkasan(); } catch(e) {}
      if (typeof simpanChat === 'function') await simpanChat(jawaban, "mavix");
      await bicaraSekali(jawaban);
      return jawaban;
    } finally {
      clearTimeout(timerTimeout);
    }
  } catch(e) {
    if (e.name === 'AbortError') return "";
    console.log("otak-depan error:", e);
    if (!masihTerbaru()) return "";
    const fallback = "Maaf Bos, saya lagi agak susah mikir. Coba ulangi ya Bos.";
    try { if (typeof simpanChat === 'function') await simpanChat(fallback, "mavix"); } catch(_e) {}
    await bicaraSekali(fallback);
    return fallback;
  } finally {
    if (masihTerbaru()) window.MAVIX.sedangProses = false;
  }
}

window.tanyaKeMAVIX = tanyaKeMAVIX;
window.mulaiOtakDepan = mulaiOtakDepan;
