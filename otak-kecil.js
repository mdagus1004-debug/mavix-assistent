// otak-kecil.js - MANAJER OFFLINE FINAL GABUNGAN
// Telinga -> Otak Kecil -> Otak Kecil manggil siapa
// Anak buah: Sapaan, Syaraf, Ingatan, Kalender, DB Mesin
// Mesin: 1 EMBEDDER + 2 RERANKER Indonesia + 3 QWEN

import * as DB from './db-mesin.js';
import { otakSapaan } from './sapaan.js';
import * as syaraf from './syaraf.js';
import * as ingatan from './ingatan-fungsi.js';
import * as kalender from './kalender-fungsi.js';
import { pipeline } from '@xenova/transformers';

let EMBEDDER = null;
let RERANKER = null;
let QWEN = null;
let jawabanTerakhir = "";

async function loadMesin() {
  if (EMBEDDER) return true;
  EMBEDDER = await pipeline('feature-extraction', 'Xenova/multilingual-e5-small');
  // Mesin 2 BARU: rerank-indonesia, ngerti Bahasa Indonesia + Melayu
  RERANKER = await pipeline('text-classification', 'madebyaris/rerank-indonesia');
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

  // === 3. SAPAAN: OTAK KECIL YANG PANGGIL ===
  const hasilSapa = otakSapaan(teksAsli);
  let jawabanSapa = "";
  let teksPerintah = teksAsli;

  if (hasilSapa && hasilSapa.isSapaan) {
    jawabanSapa = hasilSapa.teks;
    if (!hasilSapa.sisaPerintah) {
      jawabanTerakhir = jawabanSapa;
      await DB.simpanChat(teksAsli, "user");
      return { teks: jawabanSapa };
    }
    teksPerintah = hasilSapa.sisaPerintah;
  }

  // === 4. MANAJER BAGI KERJA ===
  let hasilKerja = "";
  const teksPerintahLower = teksPerintah.toLowerCase();

  const adaKataJadwal = teksPerintahLower.includes("besok") || teksPerintahLower.includes("lusa") || teksPerintahLower.includes("jam") || teksPerintahLower.includes("ingatkan") || teksPerintahLower.includes("jadwal") || teksPerintahLower.includes("tanggal") || teksPerintahLower.includes("hari ini");
  const adaKataIngatan = teksPerintahLower.includes("lupakan") || teksPerintahLower.includes("hapus") || teksPerintahLower.includes("ubah") || teksPerintahLower.includes("tambah") || teksPerintahLower.includes("suka") || teksPerintahLower.includes("nama") || teksPerintahLower.includes("hobi");

  if (adaKataJadwal) {
    hasilKerja = await kalender.perintahKalender(teksPerintah, vec);
    if (!hasilKerja) hasilKerja = await cariDiLemari(teksPerintah, vec);
  } else {
    const hasilPerintahLemari = await ingatan.perintahLemari(teksPerintah, vec);
    if (hasilPerintahLemari) {
      hasilKerja = hasilPerintahLemari;
    } else {
      hasilKerja = await cariDiLemari(teksPerintah, vec);
      if (!hasilKerja) {
        const hasilCatat = await ingatan.bedahPerintah(teksPerintah, vec);
        if (hasilCatat) hasilKerja = hasilCatat;
      }
    }
    if (!hasilKerja && adaKataIngatan === false) {
      hasilKerja = await kalender.perintahKalender(teksPerintah, vec);
    }
  }

  if (!hasilKerja) {
    return { tanyaBalik: "Maksud Bos yang mana?" };
  }

  // === 5. SYARAF: JAGAIN JAWABAN DI AKHIR ===
  let jawabanAkhir = jawabanSapa ? jawabanSapa + " " + hasilKerja : hasilKerja;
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

// Cari di lemari pake Embedding + RERANKER Indonesia + Qwen
async function cariDiLemari(teks, vec) {
  const semuaLaci = await DB.ambilSemuaLaci();
  if (!semuaLaci.length) return null;

  // Langkah 1 - Mesin 1: Cosine, ambil 5 teratas
  const scored = semuaLaci.filter(l => l.vec).map(l => ({
    ...l,
    skor: DB.cosine(vec, l.vec)
  })).sort((a, b) => b.skor - a.skor).slice(0, 5);

  if (!scored.length || scored[0].skor < 0.3) return null;

  // Langkah 2 - Mesin 2 BARU: Rerank Indonesia, saring 5 jadi 2
  const top2 = [];
  for (const s of scored) {
    const isiLaci = s.ringkasan || (Array.isArray(s.isi) ? s.isi.join(", ") : s.isi);
    const r = await RERANKER(teks + ' [SEP] ' + isiLaci);
    const skorRerank = Array.isArray(r) ? (r[0].score || 0) : 0;
    top2.push({ ...s, skorRerank });
  }
  top2.sort((a, b) => b.skorRerank - a.skorRerank);
  const pilih2 = top2.slice(0, 2);

  if (pilih2[0].skorRerank < 0.35) return null;

  // Langkah 3 - Mesin 3: Qwen jawab dari 2 ingatan terbaik
  const konteks = pilih2.map(p => {
    const isiP = p.ringkasan || (Array.isArray(p.isi) ? p.isi.join(", ") : p.isi);
    return '[' + (p.sumber || '') + ' | ' + (p.topik || '') + '] ' + isiP;
  }).join('\n');
  const prompt = `Kamu Mavix. Jawab dari ingatan ini saja, jangan ngarang. Kata simpel, kasih info utuh, jangan dipotong. Kalau ada deadline / janji, sebut dulu. Kasih alasan kalau perlu.\nIngatan:\n${konteks}\nBos: ${teks}\nMavix:`;
  const out = await QWEN(prompt, { max_new_tokens: 300, temperature: 0.3 });
  let jawaban = out[0].generated_text.replace(prompt, '').trim();

  if (!jawaban) return null;
  const j = jawaban.toLowerCase();
  const b = pilih2.map(p => p.ringkasan || (Array.isArray(p.isi) ? p.isi.join(" ") : p.isi)).join(' ').toLowerCase();
  const kataPenting = j.split(' ').filter(w => w.length > 4).slice(0, 3);
  if (!kataPenting.some(k => b.includes(k))) return null;
  if (j.includes('password') || j.includes('rahasia') || j.includes('pin') || j.includes('rekening')) return null;

  return jawaban;
}

// ===== TITIK MANAJER OFFLINE - TAMBAHAN =====
export function titikTerima(teks) {
  if (!teks) return '';
  return teks.trim();
}

export async function titikPikir(teks) {
  return await DB.vecDari(teks);
}

export async function titikPilih(teks, scored) {
  const top2 = [];
  for (const s of scored) {
    const isiLaci = s.ringkasan || (Array.isArray(s.isi) ? s.isi.join(", ") : s.isi);
    const r = await RERANKER(teks + ' [SEP] ' + isiLaci);
    const skorRerank = Array.isArray(r) ? (r[0].score || 0) : 0;
    top2.push({ ...s, skorRerank });
  }
  top2.sort((a, b) => b.skorRerank - a.skorRerank);
  return top2.slice(0, 2);
}

export function titikJaga(jawaban, pilih2) {
  if (!jawaban) return null;
  const j = jawaban.toLowerCase();
  if (j.includes('password') || j.includes('rahasia') || j.includes('pin') || j.includes('rekening')) return null;
  return jawaban;
}

export async function manajerOffline(teks, ambilDariLemari) {
  const teksBersih = titikTerima(teks);
  if (!teksBersih) return null;
  const hasil = await otakKecil(teksBersih);
  return hasil;
}
