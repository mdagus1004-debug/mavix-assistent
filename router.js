// router.js - SATPAM TENGAH - SATU ALIRAN
// Alur: Telinga -> Router -> Otak Kecil / Otak Depan -> Mulut
// Router TIDAK mikir sendiri, dia cuma putuskan lempar ke mana
// 1. Coba Otak Kecil dulu (Embedder + Reranker + Qwen)
// 2. Kalau Otak Kecil gagal, balik ke Router bawa arah + vektor
// 3. Router lempar arah itu ke Otak Depan (Groq), biar tidak mulai dari nol
// 4. Router yang titip simpan jawaban Groq ke Otak Kecil
// Catatan: File ini MODULE, load di HTML pakai type="module"

import { otakKecil, simpanJawabanGroq } from './otak-kecil.js';
import * as DB from './db-mesin.js';

window.MAVIX = window.MAVIX || {};

let sedangJalan = false;

// Ambil arah dari ucapan Bos, tanpa panggil Qwen lagi
// Ini untuk jaga-jaga kalau Otak Kecil balik tangan kosong (file lama)
// Arah = kata kunci + vektor, bukan jawaban
async function ambilArahDarurat(teks) {
  try {
    const vec = await DB.vecDari(teks);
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

// Fungsi utama Router, dipanggil Telinga
// Dipanggil lewat HTML: window.MAVIX.router.tanya(teks)
async function tanya(teksAsli) {
  if (!teksAsli) return "";
  const teks = String(teksAsli).trim();
  if (!teks) return "";
  if (sedangJalan) return "";
  sedangJalan = true;

  try {
    // Kalau lagi tahan jadwal (hapus / edit), jangan lewat Otak Kecil
    // Langsung ke Otak Depan, dia yang urus tahan jadwal
    if (window.MAVIX.tahanJadwal && window.MAVIX.tahanJadwal.sudahMasuk) {
      if (typeof window.MAVIX.tanyaOnline === 'function') {
        const j = await window.MAVIX.tanyaOnline(teks, null);
        return j || "";
      }
      return "";
    }

    // LANGKAH 1: Coba Otak Kecil dulu
    let hasilKecil = null;
    let maklumatGagal = null;
    try {
      hasilKecil = await otakKecil(teks);
    } catch (e) {
      console.log("router: otak kecil error:", e);
      hasilKecil = null;
    }

    // Otak Kecil berhasil jawab
    if (hasilKecil && hasilKecil.teks) {
      return hasilKecil.teks;
    }

    // Otak Kecil gagal, tapi bawa maklumat (file otak-kecil baru)
    // Bentuknya: { gagal: true, arah, vec, skorTerdekat, dekat }
    if (hasilKecil && hasilKecil.gagal) {
      maklumatGagal = {
        arah: hasilKecil.arah || "umum",
        vec: hasilKecil.vec || null,
        skorTerdekat: hasilKecil.skorTerdekat || 0,
        dekat: hasilKecil.dekat || [],
        alasanGagal: hasilKecil.alasan || "tidak-ketemu"
      };
    }

    // Kalau Otak Kecil balik null / tanyaBalik saja, kita ambil arah darurat
    // Biar Otak Depan tidak mulai dari nol
    if (!maklumatGagal) {
      maklumatGagal = await ambilArahDarurat(teks);
      maklumatGagal.alasanGagal = hasilKecil && hasilKecil.tanyaBalik ? "tanya-balik" : "null";
    }

    // LANGKAH 2: Lempar ke Otak Depan (Groq) + bawa maklumat
    if (typeof window.MAVIX.tanyaOnline !== 'function') {
      return "Maaf Bos, otak depan belum siap.";
    }

    const jawabanDepan = await window.MAVIX.tanyaOnline(teks, maklumatGagal);
    if (!jawabanDepan) return "";

    // Titip simpan: user + jawaban Groq, biar obrolan tidak hilang
    // Otak Depan TIDAK simpan sendiri, Router yang titip ke Otak Kecil
    try { await DB.simpanChat(teks, "user"); } catch (e) {}
    try { await simpanJawabanGroq(jawabanDepan); } catch (e) {}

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

// Pasang ke window, biar Telinga + HTML bisa panggil
window.MAVIX.router = {
  tanya: tanya,
  mulai: mulaiRouter
};

// Biar kode lama tetap jalan, tanyaKeMAVIX sekarang = Router, bukan Otak Depan langsung
window.tanyaKeMAVIX = tanya;
window.MAVIX.tanyaKeMAVIX = tanya;

export { tanya, mulaiRouter }; 
