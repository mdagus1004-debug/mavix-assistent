// router.js - SATPAM TENGAH - SATU ALIRAN - VERSI WINDOW
// Alur: Telinga -> Router -> Fokus -> Router -> Otak Kecil / Otak Depan -> Mulut
// Router TIDAK mikir sendiri, dia cuma putuskan lempar ke mana
// 1. Cek Fokus dulu (pintu kaku)
// 2. Coba Otak Kecil dulu
// 3. Kalau Otak Kecil gagal, balik ke Router bawa arah + vektor
// 4. Router lempar arah itu ke Otak Depan (Groq), biar tidak mulai dari nol
// 5. Router yang titip simpan jawaban Groq ke Otak Kecil
// Catatan: File ini PAKAI WINDOW, TIDAK pakai import / export

window.MAVIX = window.MAVIX || {};

let sedangJalan = false;

async function ambilArahDarurat(teks) {
  try {
    const DB = window.MAVIX.DB || window.DB || null;
    const vec = DB && DB.vecDari ? await DB.vecDari(teks) : null;
    const t = teks.toLowerCase();
    let arah = "umum";
    if (t.includes("jadwal") || t.includes("besok") || t.includes("lusa") || t.includes("jam") || t.includes("ingatkan") || t.includes("tanggal")) arah = "jadwal";
    else if (t.includes("suka") || t.includes("hobi") || t.includes("nama") || t.includes("ingat") || t.includes("lupa")) arah = "ingatan";
    else if (t.includes("siapa") || t.includes("kapan") || t.includes("dimana") || t.includes("di mana") || t.includes("kenapa") || t.includes("bagaimana")) arah = "tanya-fakta";
    else if (t.includes("cuaca") || t.includes("harga") || t.includes("berita") || t.includes("hari ini")) arah = "live-internet";
    return { arah, vec, skorTerdekat: 0, dekat: [] };
  } catch (e) {
    return { arah: "umum", vec: null, skorTerdekat: 0, dekat: [] };
  }
}

async function tanya(teksAsli) {
  if (!teksAsli) return "";
  const teks = String(teksAsli).trim();
  if (!teks) return "";
  if (sedangJalan) return "";
  sedangJalan = true;

  try {
    if (window.MAVIX.tahanJadwal && window.MAVIX.tahanJadwal.sudahMasuk) {
      if (typeof window.MAVIX.tanyaOnline === 'function') {
        const j = await window.MAVIX.tanyaOnline(teks, null);
        return j || "";
      }
      return "";
    }

    // 0. FOKUS DULU - pintu kaku, kalau terkunci dia yang jawab
    try {
      const fnFokus = window.MAVIX.cekFokus || window.cekFokus || null;
      if (typeof fnFokus === 'function') {
        const hasilFokus = await fnFokus(teks);
        if (hasilFokus) {
          // Kalau Fokus bilang teruskan ke Otak Depan (jadwal terkunci), jangan jawab di sini, jatuh ke bawah
          if (hasilFokus.teruskanKe === "otak-depan") {
            // jatuh ke Otak Kecil / Otak Depan di bawah, tapi bawa info fokus
          } else if (hasilFokus.teks) {
            return hasilFokus.teks;
          } else {
            // Fokus sudah buka pintu tapi teks kosong, jangan lanjut ke Otak Kecil
            return "";
          }
        }
      }
    } catch (e) {
      console.log("router: fokus error:", e);
    }

    let hasilKecil = null;
    let maklumatGagal = null;
    try {
      const fnKecil = window.MAVIX.otakKecil || window.otakKecil || null;
      if (typeof fnKecil === 'function') hasilKecil = await fnKecil(teks);
    } catch (e) {
      console.log("router: otak kecil error:", e);
      hasilKecil = null;
    }

    if (hasilKecil && hasilKecil.teks) {
      return hasilKecil.teks;
    }

    if (hasilKecil && hasilKecil.gagal) {
      maklumatGagal = {
        arah: hasilKecil.arah || "umum",
        vec: hasilKecil.vec || null,
        skorTerdekat: hasilKecil.skorTerdekat || 0,
        dekat: hasilKecil.dekat || [],
        alasanGagal: hasilKecil.alasan || "tidak-ketemu"
      };
    }

    if (!maklumatGagal) {
      maklumatGagal = await ambilArahDarurat(teks);
      maklumatGagal.alasanGagal = hasilKecil && hasilKecil.tanyaBalik ? "tanya-balik" : "null";
    }

    if (typeof window.MAVIX.tanyaOnline !== 'function') {
      return "Maaf Bos, otak depan belum siap.";
    }

    const jawabanDepan = await window.MAVIX.tanyaOnline(teks, maklumatGagal);
    if (!jawabanDepan) return "";

    try {
      const DB = window.MAVIX.DB || window.DB || null;
      if (DB && DB.simpanChat) await DB.simpanChat(teks, "user");
    } catch (e) {}
    try {
      const fnSimpan = window.MAVIX.simpanJawabanGroq || window.simpanJawabanGroq || null;
      if (typeof fnSimpan === 'function') await fnSimpan(jawabanDepan);
    } catch (e) {}

    return jawabanDepan;

  } catch (e) {
    console.log("router error:", e);
    return "Maaf Bos, saya lagi agak susah mikir. Coba ulangi ya Bos.";
  } finally {
    sedangJalan = false;
  }
}

async function mulaiRouter() {
  try {
    if (typeof window.mulaiOtakDepan === 'function') {
      await window.mulaiOtakDepan();
    }
  } catch (e) {}
}

window.MAVIX.router = { tanya: tanya, mulai: mulaiRouter };
window.tanyaKeMAVIX = tanya;
window.MAVIX.tanyaKeMAVIX = tanya;
