// otak-depan.js - MANAJER ONLINE SAJA - VIA ROUTER.JS
// Tugas: HANYA ke Groq, tidak putuskan offline / online lagi
// Alur: Telinga -> Router (satpam) -> Router coba Otak Kecil dulu
//       Kalau Otak Kecil tidak bisa, Router lempar ke sini + bawa arah
//       Di sini: bawa 6 obrolan + 2 ringkasan + arah (petunjuk) -> Groq -> jawab -> balik ke Router
// Catatan: 1. Otak depan TIDAK simpanChat, hanya otak kecil yang simpan via router
//          2. Otak depan hanya ke Groq, max 100/hari
//          3. Bawa ke Groq: 6 obrolan + 2 ringkasan (ngobrol + fakta penting) ~2000 token/tanya
//          4. Arah dari Otak Kecil itu PETUNJUK saja, bisa salah, Groq yang putusin akhir
//          5. File ini TIDAK pasang window.tanyaKeMAVIX, yang pasang router.js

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
      const lima = await ambilLimaTerakhir();
      return lima.map(c => ({ siapa: c.siapa, teks: c.teks }));
    }
    if (typeof ambilSemuaObrolan === 'function') {
      const semua = await ambilSemuaObrolan();
      return semua.slice(-6).map(c => ({ siapa: c.siapa, teks: c.teks }));
    }
  } catch(e) {}
  return [];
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

// MANAJER ONLINE: Telinga -> Router -> ke sini, HANYA kalau offline tidak bisa jawab
// Dipanggil lewat router.js: window.MAVIX.tanyaOnline(teks, maklumat)
// maklumat = { arah, skorTerdekat, dekat, alasanGagal } dari Otak Kecil via Router, PETUNJUK saja
async function tanyaOnline(teksBos, maklumat) {
  if (!teksBos) return "";
  const teks = String(teksBos).trim();
  if (!teks) return "";
  if (window.MAVIX.tahanJadwal && window.MAVIX.tahanJadwal.sudahMasuk) {
    return "";
  }
  // Bersihin maklumat, jangan kirim vektor mentah ke server, berat + tidak perlu
  // Kirim cuma arah + skor + dekat (isi pendek), vektor tetap di HP saja
  const petunjuk = maklumat ? {
    arah: maklumat.arah || "umum",
    skorTerdekat: maklumat.skorTerdekat || 0,
    dekat: Array.isArray(maklumat.dekat) ? maklumat.dekat.slice(0, 3) : [],
    alasanGagal: maklumat.alasanGagal || maklumat.alasan || "tidak-ketemu",
    yakin: (maklumat.skorTerdekat || 0) >= 0.3 ? "lumayan-yakin" : "tidak-yakin"
  } : null;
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
    if (!masihTerbaru()) return "";

    const riwayat = await ambilRiwayatUntukServer();
    if (!masihTerbaru()) return "";
    // 6 obrolan ke Groq
    const riwayatPendek = riwayat.slice(-6);
    const timerTimeout = setTimeout(() => { try { controllerSaya.abort(); } catch(e) {} }, 25000);
    try {
      const res = await fetch(URL_SERVER + "/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Kirim 2 ringkasan + petunjuk arah, bukan 1 lagi
        // Server / Groq yang putusin akhir, petunjuk boleh salah, jangan dipaksa
        body: JSON.stringify({ pesan: teks, riwayat: riwayatPendek, ringkasan: ringkasanKepala, ringkasanFakta: ringkasanFakta, petunjuk: petunjuk, suara: window.MAVIX.suaraAktif || "verra" }),
        signal: controllerSaya.signal
      });
      if (!masihTerbaru()) return "";
      if (!res.ok) throw new Error("Server error " + res.status);
      const data = await res.json();
      const jawaban = (data.jawaban || data.reply || data.respon || "").toString().trim();
      if (!jawaban) throw new Error("Jawaban kosong");
      try { if (typeof ambilRingkasan === 'function') ringkasanKepala = await ambilRingkasan(); } catch(e) {}
      try { if (typeof ambilRingkasanFakta === 'function') ringkasanFakta = await ambilRingkasanFakta(); } catch(e) {}
      // TIDAK simpan di sini, router yang titip simpan ke otak kecil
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
    // TIDAK simpan fallback, biar obrolan tidak kotor
    await bicaraSekali(fallback);
    return fallback;
  } finally {
    if (masihTerbaru()) window.MAVIX.sedangProses = false;
  }
}

// Biar router.js bisa panggil
// JANGAN pasang window.tanyaKeMAVIX di sini lagi, yang pasang router.js
window.MAVIX.tanyaOnline = tanyaOnline;
window.mulaiOtakDepan = mulaiOtakDepan;
