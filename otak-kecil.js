// otak-kecil.js - MANAJER OFFLINE
// Dia yang pegang kunci DB, dia yang manggil Sapaan / Syaraf / Ingatan / Kalender

import * as DB from './db-mesin.js';
import { otakSapaan } from './sapaan.js';
import * as syaraf from './syaraf.js';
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

  // 1. SYARAF CEK PRIVASI DULU - sebelum mikir apa-apa
  const cekPriv = syaraf.cekPrivasi({ isi: teks });
  if (!cekPriv.boleh) {
    return { teks: "Itu sensitif Bos, aku tahan dulu." };
  }

  // 2. EMBEDDING 1X - hasilnya dibagi ke semua
  const vec = await DB.vecDari(teks);

  // 3. SAPAAN - Otak Kecil yang panggil, bukan Sapaan yang di depan
  const hasilSapa = otakSapaan(teksAsli);
  let teksPerintah = teksAsli;
  let jawabanSapa = "";

  if (hasilSapa && hasilSapa.isSapaan) {
    jawabanSapa = hasilSapa.teks;
    // Kalau cuma sapaan doang, langsung jawab, gak usah cari ingatan
    if (!hasilSapa.sisaPerintah) {
      jawabanTerakhir = jawabanSapa;
      return { teks: jawabanSapa };
    }
    // Kalau ada sisa perintah, sisa itu yang diproses ke bawah
    teksPerintah = hasilSapa.sisaPerintah;
  }

  // 4. MANAJER BAGI KERJA - Ingatan atau Kalender?
  // Kita cek dulu: ini soal jadwal atau soal ingatan?
  // Caranya: cari di 2 laci, yang skornya lebih tinggi yang menang
  const semuaLaci = await DB.ambilSemuaLaci();
  const semuaJadwal = await DB.ambilSemuaJadwal();

  let skorIngatan = 0;
  let skorJadwal = 0;

  for (const l of semuaLaci) {
    if (!l.vec) continue;
    const s = DB.cosine(vec, l.vec);
    if (s > skorIngatan) skorIngatan = s;
  }
  for (const j of semuaJadwal) {
    if (!j.vec) continue;
    const s = DB.cosine(vec, j.vec);
    if (s > skorJadwal) skorJadwal = s;
  }

  let hasilKerja = "";

  // Kalau kata jadwalnya kuat: "besok", "jam", "tanggal", "ingatkan"
  const adaKataJadwal = teks.includes("besok") || teks.includes("lusa") || teks.includes("jam") || teks.includes("ingatkan") || teks.includes("jadwal") || teks.includes("tanggal");
  
  if (adaKataJadwal || skorJadwal > skorIngatan) {
    // PANGGIL KALENDER - tapi lewat fungsi kalender yang lama, nanti kita sambungin
    hasilKerja = "Ini jadwal Bos, nanti kita sambungin fungsi kalender ke sini.";
  } else {
    // PANGGIL INGATAN - cari di lemari
    hasilKerja = await cariDiLemari(teks, vec);
  }

  if (!hasilKerja) {
    return { tanyaBalik: "Maksud Bos yang mana?" };
  }

  // 5. SYARAF JAGAIN JAWABAN - di akhir, sebelum ke Mulut
  let jawabanAkhir = jawabanSapa ? jawabanSapa + " " + hasilKerja : hasilKerja;
  jawabanAkhir = syaraf.potongAlasan(jawabanAkhir);
  jawabanAkhir = syaraf.janganUlang(jawabanAkhir, jawabanTerakhir);
  jawabanTerakhir = jawabanAkhir;

  // 6. SIMPAN CHAT - biar Otak Kecil inget obrolan ini
  await DB.simpanChat(teksAsli, "user");

  return { teks: jawabanAkhir };
}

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
