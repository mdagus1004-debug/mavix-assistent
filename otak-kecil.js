// otak-kecil.js - MANAJER OFFLINE FINAL GABUNGAN - BUDGET 300 TOKEN QWEN
// Telinga -> Otak Kecil -> Otak Kecil manggil siapa
// Anak buah: Sapaan, Syaraf, Ingatan, Kalender, DB Mesin
// Mesin: 1 EMBEDDER + 2 RERANKER Indonesia + 3 QWEN
// BUDGET: Prompt 50 + Decay 0 + Graph 40 + Validity 30 + Konsolidasi 80 = 200, sisa 100 untuk tanya + jawab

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
  RERANKER = await pipeline('text-classification', 'madebyaris/rerank-indonesia');
  QWEN = await pipeline('text-generation', 'Xenova/Qwen2.5-0.5B-Instruct');
  DB.setEmbedding(async (teks) => {
    const out = await EMBEDDER(teks, { pooling: 'mean', normalize: true });
    return Array.from(out.data);
  });
  return true;
}

// BARU: hitung token kasar, 1 kata = 1.5 token, supaya tidak jebol 300
function hitungTokenKasat(teks) {
  if (!teks) return 0;
  const kata = String(teks).trim().split(/\s+/).filter(Boolean).length;
  return Math.ceil(kata * 1.5);
}

// BARU: potong teks supaya tidak lebih dari budget token
function potongKeToken(teks, maxToken) {
  if (!teks) return "";
  if (hitungTokenKasat(teks) <= maxToken) return teks;
  const kata = String(teks).split(/\s+/);
  const maxKata = Math.floor(maxToken / 1.5);
  return kata.slice(0, maxKata).join(" ");
}

// BARU: Decay per tipe, 0 token ke Qwen, hitung sebelum Qwen
function decaySkor(laci, waktu, skorCosine) {
  if (!waktu) return skorCosine;
  const umurHari = (Date.now() - waktu) / (1000 * 60 * 60 * 24);
  if (laci === "identitas" || laci === "instruksi") return skorCosine; // permanen, tidak decay
  if (laci === "preferensi" || laci === "pengetahuan") return skorCosine * Math.exp(-umurHari / 30); // lambat, 30 hari
  if (laci === "peristiwa" || laci === "koreksi") return skorCosine * Math.exp(-umurHari / 3); // cepat, 3 hari
  if (laci === "orang" || laci === "hubungan") return skorCosine * Math.exp(-umurHari / 90); // sangat lambat, 90 hari
  return skorCosine * Math.exp(-umurHari / 30);
}

export async function otakKecil(teksAsli) {
  if (!teksAsli) return null;
  await loadMesin();

  const teks = teksAsli.toLowerCase().trim();

  const cekPriv = syaraf.cekPrivasi({ isi: teks });
  if (!cekPriv.boleh) {
    return { teks: "Itu sensitif Bos, aku tahan dulu." };
  }

  const vec = await DB.vecDari(teks);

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

  let jawabanAkhir = jawabanSapa ? jawabanSapa + " " + hasilKerja : hasilKerja;
  if (Array.isArray(jawabanAkhir)) {
    jawabanAkhir = syaraf.potongMax3(jawabanAkhir).join(", ");
  }
  jawabanAkhir = syaraf.potongAlasan(jawabanAkhir);
  jawabanAkhir = syaraf.janganUlang(jawabanAkhir, jawabanTerakhir);
  jawabanTerakhir = jawabanAkhir;

  await DB.simpanChat(teksAsli, "user");

  return { teks: jawabanAkhir };
}

// Cari di lemari pake Embedding + RERANKER Indonesia + Qwen - BUDGET 300 TOKEN
async function cariDiLemari(teks, vec) {
  const semuaLaci = await DB.ambilSemuaLaci();
  if (!semuaLaci.length) return null;

  // Langkah 1 - Cosine + Decay, ambil 5 teratas. Decay 0 token ke Qwen.
  const scored = semuaLaci.filter(l => l.vec).map(l => {
    const laciNama = l.topik || l.laci || "pengetahuan";
    const skorCos = DB.cosine(vec, l.vec);
    const skorDecay = decaySkor(laciNama, l.waktu, skorCos);
    return { ...l, skor: skorDecay, skorCos };
  }).sort((a, b) => b.skor - a.skor).slice(0, 5);

  if (!scored.length || scored[0].skor < 0.3) return null;

  // Langkah 2 - Rerank Indonesia, saring 5 jadi 2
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

  // Langkah 3 - Qwen jawab dari 2 ingatan terbaik - BUDGET 300 TOKEN
  // Graph: 40 token, maks 1 hubungan saja
  let teksGraph = "";
  try {
    const isiOrang = await DB.ambilCatatan("orang");
    const isiHub = await DB.ambilCatatan("hubungan");
    const kataCari = teks.toLowerCase().split(/\s+/).filter(w => w.length > 3);
    for (const h of isiHub || []) {
      const hl = String(h).toLowerCase();
      if (kataCari.some(k => hl.includes(k))) {
        teksGraph = potongKeToken(h, 40);
        break;
      }
    }
    if (!teksGraph && isiOrang && isiOrang.length) {
      // Kalau tidak ada hubungan, jangan paksa, biar 0 token
      teksGraph = "";
    }
  } catch (e) { teksGraph = ""; }

  // Validity: 30 token, maks sekarang + dulu saja
  let teksValidity = "";
  try {
    const isiIdent = await DB.ambilCatatan("identitas");
    if (isiIdent && isiIdent.length) {
      const sekarang = isiIdent[isiIdent.length - 1];
      const dulu = isiIdent.length > 1 ? isiIdent[isiIdent.length - 2] : "";
      teksValidity = potongKeToken(`sekarang: ${sekarang}` + (dulu ? `, dulu: ${dulu}` : ""), 30);
    }
  } catch (e) { teksValidity = ""; }

  // Konsolidasi: 80 token, maks 500 huruf
  let konteks = pilih2.map(p => {
    const isiP = p.ringkasan || (Array.isArray(p.isi) ? p.isi.join(", ") : p.isi);
    return '[' + (p.sumber || '') + ' | ' + (p.topik || '') + '] ' + isiP;
  }).join('\n');
  konteks = potongKeToken(konteks, 80);
  if (teksGraph) konteks += '\n[hubungan] ' + teksGraph;
  if (teksValidity) konteks += '\n[validity] ' + teksValidity;

  // Prompt sistem 50 token, dipotong supaya tidak jebol
  const promptSistem = potongKeToken(`Kamu Mavix. Jawab dari ingatan ini saja, jangan ngarang. Kata simpel, kasih info utuh, jangan dipotong. Kalau ada deadline / janji, sebut dulu.`, 50);
  const prompt = `${promptSistem}\nIngatan:\n${konteks}\nBos: ${potongKeToken(teks, 30)}\nMavix:`;

  // Cek total, kalau masih lebih dari 200, potong konteks lagi. Sisa 100 untuk jawab.
  if (hitungTokenKasat(prompt) > 200) {
    konteks = potongKeToken(konteks, 50);
  }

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
