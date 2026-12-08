// otak-kecil.js - MANAJER OFFLINE FINAL
// Telinga -> Otak Kecil -> Otak Kecil manggil siapa
// Anak buah: Sapaan, Syaraf, Ingatan, Kalender, DB Mesin

import * as DB from './db-mesin.js';
import { otakSapaan } from './sapaan.js';
import * as syaraf from './syaraf.js';
import * as ingatan from './ingatan-fungsi.js';
import * as kalender from './kalender-fungsi.js';
import { pipeline } from '@xenova/transformers';

let EMBEDDER = null;
let QWEN = null;
let jawabanTerakhir = "";

async function loadMesin() {
  if (EMBEDDER) return true;
  EMBEDDER = await pipeline('feature-extraction', 'Xenova/multilingual-e5-small');
  QWEN = await pipeline('text-generation', 'Xenova/Qwen2.5-0.5B-Instruct');
  DB.setEmbedding(async (teks) => {
    const out = await EMBEDDER(teks, { pooling: 'mean', normalize: true });
    return Array.from(out.data);
  });
  return true;
}

export async function otakKecil(teksAsli) {
  if (!teksAsli) return null;
  await loadMesin();

  const teks = teksAsli.toLowerCase().trim();

  // === 1. SYARAF: CEK PRIVASI DULU ===
  const cekPriv = syaraf.cekPrivasi({ isi: teks });
  if (!cekPriv.boleh) {
    return { teks: "Itu sensitif Bos, aku tahan dulu." };
  }

  // === 2. EMBEDDING 1X - DIBAGI KE SEMUA ===
  const vec = await DB.vecDari(teks);

  // === 3. SAPAAN: OT AK KECIL YANG PANGGIL ===
  const hasilSapa = otakSapaan(teksAsli);
  let jawabanSapa = "";
  let teksPerintah = teksAsli;

  if (hasilSapa && hasilSapa.isSapaan) {
    jawabanSapa = hasilSapa.teks;
    // Kalau cuma sapaan doang, langsung jawab, gak usah ke Ingatan / Kalender
    if (!hasilSapa.sisaPerintah) {
      jawabanTerakhir = jawabanSapa;
      await DB.simpanChat(teksAsli, "user");
      return { teks: jawabanSapa };
    }
    // Kalau ada sisa perintah, sisa itu yang diproses ke bawah
    teksPerintah = hasilSapa.sisaPerintah;
  }

  // === 4. MANAJER BAGI KERJA ===
  let hasilKerja = "";
  const teksPerintahLower = teksPerintah.toLowerCase();

  // Cek dulu ini jadwal atau ingatan?
  const adaKataJadwal = teksPerintahLower.includes("besok") || teksPerintahLower.includes("lusa") || teksPerintahLower.includes("jam") || teksPerintahLower.includes("ingatkan") || teksPerintahLower.includes("jadwal") || teksPerintahLower.includes("tanggal") || teksPerintahLower.includes("hari ini");
  const adaKataIngatan = teksPerintahLower.includes("lupakan") || teksPerintahLower.includes("hapus") || teksPerintahLower.includes("ubah") || teksPerintahLower.includes("tambah") || teksPerintahLower.includes("suka") || teksPerintahLower.includes("nama") || teksPerintahLower.includes("hobi");

  if (adaKataJadwal) {
    // --- PANGGIL KALENDER ---
    hasilKerja = await kalender.perintahKalender(teksPerintah, vec);
    // Kalau kalender gagal, coba ingatan
    if (!hasilKerja) hasilKerja = await cariDiLemari(teksPerintah, vec);
  } else {
    // --- PANGGIL INGATAN DULU ---
    // Cek dulu ini perintah ubah / hapus / tambah / lupakan?
    const hasilPerintahLemari = await ingatan.perintahLemari(teksPerintah, vec);
    if (hasilPerintahLemari) {
      hasilKerja = hasilPerintahLemari;
    } else {
      // Bukan perintah, berarti ini tanya atau catat baru
      // Coba tanya dulu, kalau gak ketemu, catat sebagai ingatan baru
      hasilKerja = await cariDiLemari(teksPerintah, vec);
      if (!hasilKerja) {
        const hasilCatat = await ingatan.bedahPerintah(teksPerintah, vec);
        if (hasilCatat) hasilKerja = hasilCatat;
      }
    }
    // Kalau ingatan gak bisa, coba kalender
    if (!hasilKerja && adaKataIngatan === false) {
      hasilKerja = await kalender.perintahKalender(teksPerintah, vec);
    }
  }

  if (!hasilKerja) {
    return { tanyaBalik: "Maksud Bos yang mana?" };
  }

  // === 5. SYARAF: JAGAIN JAWABAN DI AKHIR ===
  let jawabanAkhir = jawabanSapa ? jawabanSapa + " " + hasilKerja : hasilKerja;
  // Kalau jawaban array, potong jadi max 3
  if (Array.isArray(jawabanAkhir)) {
    jawabanAkhir = syaraf.potongMax3(jawabanAkhir).join(", ");
  }
  jawabanAkhir = syaraf.potongAlasan(jawabanAkhir);
  jawabanAkhir = syaraf.janganUlang(jawabanAkhir, jawabanTerakhir);
  jawabanTerakhir = jawabanAkhir;

  // === 6. SIMPAN CHAT ===
  await DB.simpanChat(teksAsli, "user");

  return { teks: jawabanAkhir };
}

// Cari di lemari pake Embedding + Qwen
async function cariDiLemari(teks, vec) {
  const semuaLaci = await DB.ambilSemuaLaci();
  if (!semuaLaci.length) return null;

  let terbaik = null;
  let skorTerbaik = 0;
  for (const l of semuaLaci) {
    if (!l.vec) continue;
    const s = DB.cosine(vec, l.vec);
    if (s > skorTerbaik) { skorTerbaik = s; terbaik = l; }
  }
  if (!terbaik || skorTerbaik < 0.3) return null;

  const konteks = terbaik.ringkasan || terbaik.isi.join(", ");
  const prompt = `Kamu Mavix. Jawab dari ingatan ini saja, jangan ngarang.\nIngatan: ${konteks}\nBos: ${teks}\nMavix:`;
  const out = await QWEN(prompt, { max_new_tokens: 100, temperature: 0.3 });
  let jawaban = out[0].generated_text.replace(prompt, '').trim();
  return jawaban || null;
}
