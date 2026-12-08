// otak-depan.js - FINAL VIA ROUTER.JS
// Catatan: 1. Otak depan TIDAK simpanChat, hanya otak kecil yang simpan via router
// 2. Otak depan hanya ke Groq kalau otak kecil tidak bisa jawab, max 100/hari
// 3. Bawa ke Groq: 6 obrolan + 2 ringkasan (ngobrol + fakta penting) ~2000 token/tanya
// 4. Semua ke otak kecil HARUS lewat window.MAVIX.router, jangan panggil langsung

window.MAVIX = window.MAVIX || {};
window.MAVIX.sedangProses = false;
window.MAVIX.bicaraOlehDepan = false;

const URL_SERVER = "https://mavix-assistant.onrender.com";
let idTanyaTerbaru = 0;
let controllerAktif = null;
let ringkasanKepala = "";
let ringkasanFakta = "";

async function mulaiOtakDepan() {
  try {
    if (typeof ambilRingkasan === 'function') {
      ringkasanKepala = await ambilRingkasan();
    }
  } catch(e) {}
  try {
    // Ringkasan ke-2: fakta penting dari lemari/profil, bukan ringkasan ngobrol
    if (typeof ambilRingkasanFakta === 'function') {
      ringkasanFakta = await ambilRingkasanFakta();
    } else if (typeof ambilProfil === 'function') {
      const p = await ambilProfil("identitas");
      if (p && p.length) ringkasanFakta = p.join(", ");
    }
  } catch(e) {}
}

async function ambilRiwayatUntukServer() {
  try {
    if (typeof ambilLimaTerakhir === 'function') {
      // Tetap ambil dari fungsi lama, tapi kita ambil 6 di bawah via slice
      const lima = await ambilLimaTerakhir();
      return lima.map(c => ({ siapa: c.siapa, teks: c.teks }));
    }
    if (typeof ambilSemuaObrolan === 'function') {
      const semua = await ambilSemuaObrolan();
      // UBAH: dari -5 jadi -6, sesuai catatan 6 obrolan
      return semua.slice(-6).map(c => ({ siapa: c.siapa, teks: c.teks }));
    }
  } catch(e) {}
  return [];
}

async function ambilGabunganBuatOtakKecil() {
  const hasil = [];
  try {
    if (typeof ambilSemuaBuatOtakKecil === 'function') {
      const a = await ambilSemuaBuatOtakKecil();
      if (a) hasil.push(...a);
    }
  } catch(e) {}
  try {
    if (typeof ambilSemuaJadwalBuatOtakKecil === 'function') {
      const b = await ambilSemuaJadwalBuatOtakKecil();
      if (b) hasil.push(...b);
    }
  } catch(e) {}
  return hasil;
}

async function cariMaksudDepan(teks) {
  try {
    if (typeof embeddingTeks !== 'function') return null;
    const vecTeks = await embeddingTeks(teks);
    if (!vecTeks) return null;
    const contoh = {
      lemari: "nama saya budi saya suka kopi hobi saya mancing",
      kalender: "catat besok jam 3 pergi ke mall jadwalkan ingatkan",
      tanya: "apa itu kopi kenapa langit biru jelaskan"
    };
    let terbaik = { maksud: null, skor: 0 };
    for (let k of Object.keys(contoh)) {
      const v = await embeddingTeks(contoh[k]);
      let dot = 0, na = 0, nb = 0;
      const n = Math.min(vecTeks.length, v.length);
      for (let i = 0; i < n; i++) { dot += vecTeks[i] * v[i]; na += vecTeks[i] * vecTeks[i]; nb += v[i] * v[i]; }
      const s = dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-8);
      if (s > terbaik.skor) terbaik = { maksud: k, skor: s };
    }
    if (terbaik.skor < 0.5) return null;
    return terbaik.maksud;
  } catch(e) { return null; }
}

window.MAVIX.tahanJadwal = null;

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
};

window.MAVIX.laporLepasJadwal = async function(id, tipe, el){
  let tahan = window.MAVIX.tahanJadwal;
  if(el){ el.style.background = ""; el.style.transform = ""; }
  let banner = document.getElementById("bannerTahan");
  if(banner) banner.style.display = "none";
  window.MAVIX.tahanJadwal = null;
  if(!tahan || !tahan.sudahMasuk) return;
  let teks = (window.MAVIX.teksTerakhirDidengar || "").toLowerCase().trim();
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
    let teksSuara = typeof j === 'string' ? j : j.teks || j.tanyaBalik || "";
    let gambar = typeof j === 'object' ? j.gambar : null;
    if (gambar && typeof tampilkanGambar === 'function') tampilkanGambar(gambar);
    if (!teksSuara) return;
    if (typeof bicara === 'function') await bicara(teksSuara);
  };
  try {
    // DIHAPUS: simpanChat(teks, "user") - biar otak kecil saja yang simpan via router
    if (!masihTerbaru()) return "";

    const maksud = await cariMaksudDepan(teks);
    const tKecil = teks.toLowerCase();

    if (maksud === "lemari" || tKecil.includes("tadi saya bilang") === false && tKecil.includes("tadi aku bilang") === false) {
      if (typeof perintahLemariViaChat === 'function') {
        try {
          const jawabLemari = await perintahLemariViaChat(teks);
          if (!masihTerbaru()) return "";
          if (jawabLemari) {
            // DIHAPUS: simpanChat(jawabLemari, "mavix")
            try { if (typeof ambilRingkasan === 'function') ringkasanKepala = await ambilRingkasan(); } catch(e) {}
            try { if (typeof ambilRingkasanFakta === 'function') ringkasanFakta = await ambilRingkasanFakta(); } catch(e) {}
            await bicaraSekali(jawabLemari);
            return jawabLemari;
          }
        } catch(e) { console.log("lemari error:", e); }
      }
    }

    if (typeof bedahPerintah === 'function' && !tKecil.includes("tadi saya bilang") && !tKecil.includes("tadi aku bilang") && !tKecil.includes("tadi gue bilang")) {
      try { await bedahPerintah(teks); } catch(e) {}
      try { if (typeof ambilRingkasan === 'function') ringkasanKepala = await ambilRingkasan(); } catch(e) {}
      try { if (typeof ambilRingkasanFakta === 'function') ringkasanFakta = await ambilRingkasanFakta(); } catch(e) {}
    }
    if (!masihTerbaru()) return "";

    if (maksud === "lemari") {
      let konfirmasi = "Siap Bos, sudah saya ingat.";
      // DIHAPUS: simpanChat(konfirmasi, "mavix")
      await bicaraSekali(konfirmasi);
      return konfirmasi;
    }

    if (typeof perintahKalenderViaChat === 'function' && (maksud === "kalender" || maksud === null)) {
      try {
        const jawabKalender = await perintahKalenderViaChat(teks);
        if (!masihTerbaru()) return "";
        if (jawabKalender) {
          // DIHAPUS: simpanChat(jawabKalender, "mavix")
          await bicaraSekali(jawabKalender);
          return jawabKalender;
        }
      } catch(e) { console.log("kalender error:", e); }
    }

    if (!masihTerbaru()) return "";
    // VIA ROUTER: otak depan -> router -> otak kecil
    if (typeof window.MAVIX.router?.otakKecil === 'function') {
      window.MAVIX.bicaraOlehDepan = true;
      let jawabKecil = null;
      try { jawabKecil = await window.MAVIX.router.otakKecil(teks, ambilGabunganBuatOtakKecil); } finally { window.MAVIX.bicaraOlehDepan = false; }
      if (!masihTerbaru()) return "";
      if (jawabKecil && !jawabKecil.tanyaBalik) {
        const teksJawab = typeof jawabKecil === 'string' ? jawabKecil : jawabKecil.teks;
        if (teksJawab) {
          // DIHAPUS: simpanChat(teksJawab, "mavix") - otak kecil sudah simpan di dalamnya
          await bicaraSekali(teksJawab);
          return teksJawab;
        }
      }
      if (jawabKecil && jawabKecil.tanyaBalik) {
        await bicaraSekali(jawabKecil.tanyaBalik);
        return jawabKecil.tanyaBalik;
      }
    }

    const riwayat = await ambilRiwayatUntukServer();
    if (!masihTerbaru()) return "";
    // UBAH: dari slice(-2) jadi slice(-6) - 6 obrolan ke Groq
    const riwayatPendek = riwayat.slice(-6);
    const timerTimeout = setTimeout(() => { try { controllerSaya.abort(); } catch(e) {} }, 25000);
    try {
      const res = await fetch(URL_SERVER + "/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // UBAH: kirim 2 ringkasan, bukan 1 lagi
        body: JSON.stringify({ pesan: teks, riwayat: riwayatPendek, ringkasan: ringkasanKepala, ringkasanFakta: ringkasanFakta, suara: window.MAVIX.suaraAktif || "verra" }),
        signal: controllerSaya.signal
      });
      if (!masihTerbaru()) return "";
      if (!res.ok) throw new Error("Server error " + res.status);
      const data = await res.json();
      const jawaban = (data.jawaban || data.reply || data.respon || "").toString().trim();
      if (!jawaban) throw new Error("Jawaban kosong");
      try { if (typeof ambilRingkasan === 'function') ringkasanKepala = await ambilRingkasan(); } catch(e) {}
      try { if (typeof ambilRingkasanFakta === 'function') ringkasanFakta = await ambilRingkasanFakta(); } catch(e) {}
      // VIA ROUTER: otak depan -> router -> otak kecil -> simpan jawaban Groq
      try {
        if (typeof window.MAVIX.router?.simpanJawabanGroq === 'function') {
          await window.MAVIX.router.simpanJawabanGroq(jawaban);
        }
      } catch(e) {}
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
    // DIHAPUS: simpanChat(fallback, "mavix")
    await bicaraSekali(fallback);
    return fallback;
  } finally {
    if (masihTerbaru()) window.MAVIX.sedangProses = false;
  }
}

window.tanyaKeMAVIX = tanyaKeMAVIX;
window.mulaiOtakDepan = mulaiOtakDepan;
