// otak-kecil.js - DIKUNCI 18 LANGKAH
// Alur: Telinga -> Otak Kecil -> Mulut, kalau null -> Otak Depan
// Offline 100%, no Fakta, no Live, no Groq

import { pipeline } from '@xenova/transformers';

let EMBEDDER = null;
let RERANKER = null;
let QWEN = null;

// === 1. LOAD 3 MESIN ===
export async function loadOtakKecil() {
  if (EMBEDDER) return true;
  EMBEDDER = await pipeline('feature-extraction', 'Xenova/multilingual-e5-small');
  RERANKER = await pipeline('text-classification', 'Xenova/reranker-indonesia');
  QWEN = await pipeline('text-generation', 'Xenova/Qwen2.5-0.5B-Instruct');
  return true;
}

// === 2. SAPAAN - aturan, betulin suara ===
function sapaan(teks) {
  return teks.toLowerCase()
    .replaceAll('mabix', 'mavix')
    .replaceAll('alo', 'halo')
    .trim();
}

// === 3. PENJAGA - kalau ngarang, buang jadi null ===
function penjaga(jawaban, bukti) {
  if (!jawaban) return null;
  if (!bukti || bukti.length === 0) return null;
  // Cek: jawaban harus nyambung ke bukti dari lemari
  // Kalau jawaban ngomong kata yang gak ada di bukti, buang
  const j = jawaban.toLowerCase();
  const b = bukti.join(' ').toLowerCase();
  const kataPenting = j.split(' ').filter(w => w.length > 4).slice(0, 3);
  const nyambung = kataPenting.some(k => b.includes(k));
  if (!nyambung) return null;
  // Max 3 kalimat - 18 langkah: Jawab
  const kalimat = jawaban.split('.').filter(s => s.trim().length > 0);
  if (kalimat.length > 3) return kalimat.slice(0, 3).join('.') + '.';
  return jawaban;
}

// === 4. OTAK KECIL UTAMA ===
export async function otakKecil(teksMasuk, ambilDariLemari) {
  // teksMasuk dari Telinga, ambilDariLemari = fungsi baca Ingatan (baca aja, gak nulis)
  const teks = sapaan(teksMasuk);
  if (!teks) return null;

  // --- Singkat: jawab langsung tanpa mesin, hemat ---
  if (['ok', 'oke', 'haha', 'siap'].includes(teks)) return teks;
  if (teks.includes('siapa kamu')) return 'Saya Mavix.';

  // --- 18 LANGKAH: Cek lemari dulu ---
  // Embedding: cari arti, bukan cocok kata
  const vec = await EMBEDDER(teks, { pooling: 'mean', normalize: true });
  const semua = await ambilDariLemari(); // [{isi, waktu}]
  if (!semua || semua.length === 0) return null; // Berani bilang gak tau -> null

  // Hitung mirip (cosine sederhana) - Ingat 5 menit lalu, sambung topik lama, ingat janji, ingat tempat/makanan/lagu, ingat kata sering
  const scored = semua.map(item => ({
    ...item,
    skor: cosine(vec.data, item.vec || vec.data)
  })).sort((a, b) => b.skor - a.skor).slice(0, 5);

  // Reranker: pilih 2 paling pas
  const top2 = [];
  for (const s of scored.slice(0, 5)) {
    const r = await RERANKER([[teks, s.isi]]);
    top2.push({ ...s, skorRerank: r[0].score });
  }
  top2.sort((a, b) => b.skorRerank - a.skorRerank);
  const pilih2 = top2.slice(0, 2);

  // Ragu -> Tanya Balik 1x
  if (pilih2[0].skorRerank < 0.35) {
    return { tanyaBalik: 'Maksud Bos yang mana? Yang tadi atau yang lama?' };
  }

  // Qwen: susun jawaban dari 2 ingatan itu aja, max 3 kalimat, jangan kata sulit, kasih alasan 1 kalimat kalau perlu
  const konteks = pilih2.map(p => p.isi).join('\n');
  const prompt = `Kamu Mavix. Jawab dari ingatan ini saja, jangan ngarang. Max 3 kalimat, kata simpel, gaya santai.\nIngatan:\n${konteks}\nBos: ${teks}\nMavix:`;
  const out = await QWEN(prompt, { max_new_tokens: 80, temperature: 0.3 });
  let jawaban = out[0].generated_text.replace(prompt, '').trim();

  // Penjaga: jangan bohong, jangan buka rahasia, salah bilang maaf
  if (jawaban.toLowerCase().includes('password') || jawaban.toLowerCase().includes('rahasia')) {
    return null;
  }
  const bersih = penjaga(jawaban, pilih2.map(p => p.isi));
  if (!bersih) return null; // Gak lolos -> null ke Otak Depan

  return bersih; // Ke Mulut
}

function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-8);
}
