// otak-kecil.js - MANAJER OFFLINE FINAL GABUNGAN - BUDGET 500 TOKEN QWEN - VIA ROUTER.JS
// Telinga -> Router -> Otak Kecil -> Otak Kecil manggil siapa
// Anak buah: Sapaan, Syaraf, Ingatan, Kalender, DB Mesin
// Mesin: 1 EMBEDDER + 1 RERANKER Indonesia + 1 QWEN
// BUDGET BARU: Konteks 350 + Sisa 150 untuk jawab = 500
// Konteks 350 = Prompt 40 + Lemari 80 + Ringkasan 130 + Profil 30 + Tugas 30 + Graph 30 + Tanya Bos 10? -> total dikunci 350 di kode
// Decay 0 token, lemari 6 laci, jadwal + vektor_cache 0 token, vektor_cache sudah dihapus di db-mesin v8
// CATATAN ROUTER: File ini TIDAK pasang window.MAVIX sendiri, yang pasang router.js
// CATATAN GAGAL: Kalau gagal, JANGAN balik null saja. Balik { gagal: true, arah, vec, skorTerdekat, dekat }
//                 Arah itu PETUNJUK saja untuk Groq, bukan perintah. Router yang bawa ke Otak Depan.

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

function hitungTokenKasat(teks) {
  if (!teks) return 0;
  const kata = String(teks).trim().split(/\s+/).filter(Boolean).length;
  return Math.ceil(kata * 1.5);
}

function potongKeToken(teks, maxToken) {
  if (!teks) return "";
  if (hitungTokenKasat(teks) <= maxToken) return teks;
  const kata = String(teks).split(/\s+/);
  const maxKata = Math.floor(maxToken / 1.5);
  return kata.slice(0, maxKata).join(" ");
}

function decaySkor(laci, waktu, skorCosine) {
  if (!waktu) return skorCosine;
  const umurHari = (Date.now() - waktu) / (1000 * 60 * 60 * 24);
  if (laci === "identitas" || laci === "instruksi" || laci === "profil") return skorCosine;
  if (laci === "preferensi" || laci === "pengetahuan") return skorCosine * Math.exp(-umurHari / 30);
  if (laci === "peristiwa" || laci === "koreksi") return skorCosine * Math.exp(-umurHari / 3);
  if (laci === "orang" || laci === "hubungan") return skorCosine * Math.exp(-umurHari / 90);
  return skorCosine * Math.exp(-umurHari / 30);
}

// Tebak arah dari kata saja, PETUNJUK saja, bisa salah, Groq yang putusin akhir
function tebakArah(teksLower) {
  const t = teksLower || "";
  if (t.includes("jadwal") || t.includes("besok") || t.includes("lusa") || t.includes("ingatkan") || t.includes("tanggal")) return "jadwal";
  if (t.includes("jam") && (t.includes("berapa") || t.includes("sekarang"))) return "live-internet";
  if (t.includes("suka") || t.includes("hobi") || t.includes("nama") || t.includes("ingat") || t.includes("lupa") || t.includes("tambah") || t.includes("ubah") || t.includes("lupakan") || t.includes("hapus")) return "ingatan";
  if (t.includes("siapa") || t.includes("kapan") || t.includes("dimana") || t.includes("di mana") || t.includes("kenapa") || t.includes("bagaimana") || t.includes("apa")) return "tanya-fakta";
  if (t.includes("cuaca") || t.includes("harga") || t.includes("berita") || t.includes("hari ini")) return "live-internet";
  return "umum";
}

// Cari yang paling dekat di lemari, untuk dibawa ke Router -> Otak Depan
// Tidak panggil Qwen, tidak panggil Reranker, cuma Cosine + Decay, biar cepat
async function cariDekat(teks, vec) {
  try {
    const semuaLaci = await DB.ambilSemuaLaci();
    if (!semuaLaci || !semuaLaci.length || !vec) return { skorTerdekat: 0, dekat: [] };
    const scored = semuaLaci.filter(l => l.vec).map(l => {
      const laciNama = l.topik || l.laci || "pengetahuan";
      const skorCos = DB.cosine(vec, l.vec);
      const skorDecay = decaySkor(laciNama, l.waktu, skorCos);
      const isi = l.ringkasan || (Array.isArray(l.isi) ? l.isi.join(", ") : l.isi);
      return { isi: potongKeToken(String(isi || ""), 30), laci: laciNama, skor: skorDecay };
    }).sort((a, b) => b.skor - a.skor).slice(0, 3);
    return { skorTerdekat: scored.length ? scored[0].skor : 0, dekat: scored };
  } catch (e) {
    return { skorTerdekat: 0, dekat: [] };
  }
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
      await DB.simpanChat(jawabanSapa, "mavix");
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
    // GAGAL: balik ke Router bawa arah + vektor + dekat, jangan tangan kosong
    const arah = tebakArah(teksPerintahLower);
    const dekatInfo = await cariDekat(teksPerintah, vec);
    return {
      gagal: true,
      arah: arah,
      vec: vec,
      skorTerdekat: dekatInfo.skorTerdekat,
      dekat: dekatInfo.dekat,
      alasan: "tidak-ketemu",
      tanyaBalik: "Maksud Bos yang mana?"
    };
  }
  let jawabanAkhir = jawabanSapa ? jawabanSapa + " " + hasilKerja : hasilKerja;
  if (Array.isArray(jawabanAkhir)) {
    jawabanAkhir = syaraf.potongMax3(jawabanAkhir).join(", ");
  }
  jawabanAkhir = syaraf.potongAlasan(jawabanAkhir);
  jawabanAkhir = syaraf.janganUlang(jawabanAkhir, jawabanTerakhir);
  jawabanTerakhir = jawabanAkhir;
  await DB.simpanChat(teksAsli, "user");
  await DB.simpanChat(jawabanAkhir, "mavix");
  return { teks: jawabanAkhir };
}

// Titip simpan jawaban Groq, biar otak depan tidak pegang DB langsung
// Dipanggil lewat router.js: window.MAVIX.router.simpanJawabanGroq
// Isinya sama dengan simpanChat, kotaknya sama obrolan
export async function simpanJawabanGroq(teks) {
  if (!teks) return false;
  await DB.simpanChat(teks, "mavix");
  return true;
}

// Cari di lemari + ringkasan + profil + tugas - BUDGET 500, KONTEKS 350 + JAWAB 150
async function cariDiLemari(teks, vec) {
  const semuaLaci = await DB.ambilSemuaLaci();
  // Langkah 1 - Cosine + Decay, ambil 5 teratas. Decay 0 token ke Qwen.
  let pilih2 = [];
  if (semuaLaci.length) {
    const scored = semuaLaci.filter(l => l.vec).map(l => {
      const laciNama = l.topik || l.laci || "pengetahuan";
      const skorCos = DB.cosine(vec, l.vec);
      const skorDecay = decaySkor(laciNama, l.waktu, skorCos);
      return { ...l, skor: skorDecay, skorCos };
    }).sort((a, b) => b.skor - a.skor).slice(0, 5);
    if (scored.length && scored[0].skor >= 0.3) {
      const top2 = [];
      for (const s of scored) {
        const isiLaci = s.ringkasan || (Array.isArray(s.isi) ? s.isi.join(", ") : s.isi);
        const r = await RERANKER(teks + ' [SEP] ' + isiLaci);
        const skorRerank = Array.isArray(r) ? (r[0].score || 0) : 0;
        top2.push({ ...s, skorRerank });
      }
      top2.sort((a, b) => b.skorRerank - a.skorRerank);
      pilih2 = top2.slice(0, 2);
      if (pilih2[0] && pilih2[0].skorRerank < 0.35) pilih2 = [];
    }
  }

  // Langkah 2 - Qwen jawab - BUDGET 350 KONTEKS + 150 JAWAB
  // Ringkasan: 130 token, maks 1 ringkasan, dari kotak ringkasan v8
  let teksRingkasan = "";
  try {
    if (DB.ambilRingkasanTerakhir) {
      const r = await DB.ambilRingkasanTerakhir();
      if (r) teksRingkasan = potongKeToken(r, 130);
    }
  } catch (e) { teksRingkasan = ""; }

  // Profil: 30 token, maks sekarang saja, dari kotak profil v8
  let teksProfil = "";
  try {
    if (DB.ambilProfil) {
      const isiIdent = await DB.ambilProfil("identitas");
      if (isiIdent && isiIdent.length) {
        const sekarang = isiIdent[isiIdent.length - 1];
        teksProfil = potongKeToken(`sekarang: ${sekarang}`, 30);
      }
    } else {
      const isiIdent = await DB.ambilCatatan("identitas");
      if (isiIdent && isiIdent.length) teksProfil = potongKeToken(`sekarang: ${isiIdent[isiIdent.length - 1]}`, 30);
    }
  } catch (e) { teksProfil = ""; }

  // Tugas: 30 token, maks 1 tugas saja, yang paling mirip
  let teksTugas = "";
  try {
    if (DB.ambilSemuaTugas) {
      const semuaTugas = await DB.ambilSemuaTugas();
      if (semuaTugas && semuaTugas.length) {
        const kataCari = teks.toLowerCase().split(/\s+/).filter(w => w.length > 3);
        for (const tg of semuaTugas) {
          const tl = String(tg.kegiatan || "").toLowerCase();
          if (kataCari.some(k => tl.includes(k))) {
            teksTugas = potongKeToken(`${tg.kegiatan} (${tg.status || "belum"})`, 30);
            break;
          }
        }
        if (!teksTugas && semuaTugas[0]) teksTugas = potongKeToken(`${semuaTugas[0].kegiatan} (${semuaTugas[0].status || "belum"})`, 30);
      }
    }
  } catch (e) { teksTugas = ""; }

  // Graph: 30 token, maks 1 hubungan saja
  let teksGraph = "";
  try {
    const isiHub = await DB.ambilCatatan("hubungan");
    const kataCari = teks.toLowerCase().split(/\s+/).filter(w => w.length > 3);
    for (const h of isiHub || []) {
      const hl = String(h).toLowerCase();
      if (kataCari.some(k => hl.includes(k))) {
        teksGraph = potongKeToken(h, 30);
        break;
      }
    }
  } catch (e) { teksGraph = ""; }

  // Konteks dari lemari 6 laci + ringkasan + profil + tugas + graph
  // Total konteks harus maks 350, supaya sisa 150 untuk jawab
  let konteks = "";
  if (pilih2.length) {
    konteks = pilih2.map(p => {
      const isiP = p.ringkasan || (Array.isArray(p.isi) ? p.isi.join(", ") : p.isi);
      return '[' + (p.sumber || '') + ' | ' + (p.topik || '') + '] ' + isiP;
    }).join('\n');
  }
  if (teksRingkasan) konteks += (konteks ? '\n' : '') + '[ringkasan] ' + teksRingkasan;
  if (teksProfil) konteks += '\n[profil] ' + teksProfil;
  if (teksTugas) konteks += '\n[tugas] ' + teksTugas;
  if (teksGraph) konteks += '\n[hubungan] ' + teksGraph;

  // Kalau tidak ada konteks sama sekali, jangan panggil Qwen
  if (!konteks.trim()) return null;

  // Prompt sistem 40 token, dipendekin supaya hemat
  const promptSistem = potongKeToken(`Kamu Mavix. Jawab dari ingatan saja, jangan ngarang.`, 40);
  const teksTanya = potongKeToken(teks, 60);
  let prompt = `${promptSistem}\nIngatan:\n${konteks}\nBos: ${teksTanya}\nMavix:`;

  // Kunci: kalau prompt lebih dari 350, potong konteks lagi, supaya sisa 150 untuk jawab
  if (hitungTokenKasat(prompt) > 350) {
    const kelebihan = hitungTokenKasat(prompt) - 350;
    const potongKonteks = Math.max(20, 250 - kelebihan);
    konteks = potongKeToken(konteks, potongKonteks);
    prompt = `${promptSistem}\nIngatan:\n${konteks}\nBos: ${teksTanya}\nMavix:`;
  }

  const out = await QWEN(prompt, { max_new_tokens: 150, temperature: 0.3 });
  let jawaban = out[0].generated_text.replace(prompt, '').trim();

  if (!jawaban) return null;
  const j = jawaban.toLowerCase();
  if (j.includes('password') || j.includes('rahasia') || j.includes('pin') || j.includes('rekening')) return null;
  // Cek nyambung atau tidak, kalau pilih2 ada, cek kata penting
  if (pilih2.length) {
    const b = pilih2.map(p => p.ringkasan || (Array.isArray(p.isi) ? p.isi.join(" ") : p.isi)).join(' ').toLowerCase();
    const kataPenting = j.split(' ').filter(w => w.length > 4).slice(0, 3);
    if (kataPenting.length && !kataPenting.some(k => b.includes(k) || teksRingkasan.toLowerCase().includes(k) || teksProfil.toLowerCase().includes(k))) return null;
  }
  return jawaban;
}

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
