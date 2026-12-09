// otak-kecil.js - MANAJER OFFLINE FINAL GABUNGAN - BUDGET 500 TOKEN QWEN - VIA ROUTER.JS - VERSI WINDOW
// Telinga -> Router -> Otak Kecil -> Otak Kecil manggil siapa
// Anak buah: Sapaan, Syaraf, Ingatan, Kalender, DB Mesin
// Mesin: 1 EMBEDDER + 1 RERANKER MMarco ringan + 1 QWEN
// BUDGET BARU: Konteks 350 + Sisa 150 untuk jawab = 500
// CATATAN ROUTER: File ini TIDAK pasang window.MAVIX sendiri, yang pasang router.js
// CATATAN GAGAL: Kalau gagal, JANGAN balik null saja. Balik { gagal: true, arah, vec, skorTerdekat, dekat }
// PERBAIKAN FINAL BISA JALAN DI transformers 3.7.0 (suara.html sudah v3):
// - QWEN: onnx-community/Qwen2.5-0.5B-Instruct + dtype q4f16, biar ambil model_q4f16.onnx, bukan decoder_model_merged_quantized.onnx yang lama
// - RERANKER: BGE Base 270 MB berat -> Xenova/mmarco-mMiniLMv2-L12-H384-v1 119 MB ringan, kakaknya Aris, colokan sudah pas Chrome, RAM 200 MB
// - EMBEDDER: Xenova/multilingual-e5-small + dtype quantized

window.MAVIX = window.MAVIX || {};

const DB_KECIL = window.MAVIX.DB || window.DB || {};
function getOtakSapaan(){ return window.otakSapaan || window.MAVIX.otakSapaan || null; }
function getSyaraf(nama){ return (window.MAVIX && window.MAVIX[nama]) || window[nama] || null; }
function getIngatan(nama){ return (window.MAVIX && window.MAVIX.ingatan && window.MAVIX.ingatan[nama]) || window[nama] || (window.MAVIX && window.MAVIX[nama]) || null; }
function getKalender(nama){ return (window.MAVIX && window.MAVIX.kalender && window.MAVIX.kalender[nama]) || window[nama] || (window.MAVIX && window.MAVIX[nama]) || null; }
function getPipeline(){
  if (window.pipeline) return window.pipeline;
  if (window.transformers && window.transformers.pipeline) return window.transformers.pipeline;
  if (window.Transformers && window.Transformers.pipeline) return window.Transformers.pipeline;
  if (window.XenovaTransformers && window.XenovaTransformers.pipeline) return window.XenovaTransformers.pipeline;
  return null;
}

let EMBEDDER = null;
let RERANKER = null;
let QWEN = null;
let jawabanTerakhir = "";

async function loadMesin() {
  if (EMBEDDER && QWEN) return true;
  const pipeline = getPipeline();
  if (!pipeline) { console.log("otak-kecil: pipeline transformers belum ke-load"); return false; }
  if (!EMBEDDER) {
    try {
      EMBEDDER = await pipeline('feature-extraction', 'Xenova/multilingual-e5-small', { dtype: 'quantized' });
    } catch(e) { console.log("otak-kecil: EMBEDDER gagal:", e.message); }
  }
  if (!RERANKER) {
    try {
      RERANKER = await pipeline('text-classification', 'Xenova/mmarco-mMiniLMv2-L12-H384-v1', { dtype: 'quantized' });
    } catch(e) {
      console.log("otak-kecil: RERANKER gagal, lanjut tanpa reranker:", e.message);
      RERANKER = null;
    }
  }
  if (!QWEN) {
    try {
      QWEN = await pipeline('text-generation', 'onnx-community/Qwen2.5-0.5B-Instruct', { dtype: 'q4f16' });
    } catch(e) { console.log("otak-kecil: QWEN gagal:", e.message); }
  }
  if (EMBEDDER && DB_KECIL.setEmbedding) DB_KECIL.setEmbedding(async (teks) => {
    const out = await EMBEDDER(teks, { pooling: 'mean', normalize: true });
    return Array.from(out.data);
  });
  return !!(EMBEDDER && QWEN);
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

function tebakArah(teksLower) {
  const t = teksLower || "";
  if (t.includes("jadwal") || t.includes("besok") || t.includes("lusa") || t.includes("ingatkan") || t.includes("tanggal")) return "jadwal";
  if (t.includes("jam") && (t.includes("berapa") || t.includes("sekarang"))) return "live-internet";
  if (t.includes("suka") || t.includes("hobi") || t.includes("nama") || t.includes("ingat") || t.includes("lupa") || t.includes("tambah") || t.includes("ubah") || t.includes("lupakan") || t.includes("hapus")) return "ingatan";
  if (t.includes("siapa") || t.includes("kapan") || t.includes("dimana") || t.includes("di mana") || t.includes("kenapa") || t.includes("bagaimana") || t.includes("apa")) return "tanya-fakta";
  if (t.includes("cuaca") || t.includes("harga") || t.includes("berita") || t.includes("hari ini")) return "live-internet";
  return "umum";
}

async function cariDekat(teks, vec) {
  try {
    const semuaLaci = await DB_KECIL.ambilSemuaLaci();
    if (!semuaLaci || !semuaLaci.length || !vec) return { skorTerdekat: 0, dekat: [] };
    const scored = semuaLaci.filter(l => l.vec).map(l => {
      const laciNama = l.topik || l.laci || "pengetahuan";
      const skorCos = DB_KECIL.cosine(vec, l.vec);
      const skorDecay = decaySkor(laciNama, l.waktu, skorCos);
      const isi = l.ringkasan || (Array.isArray(l.isi) ? l.isi.join(", ") : l.isi);
      return { isi: potongKeToken(String(isi || ""), 30), laci: laciNama, skor: skorDecay };
    }).sort((a, b) => b.skor - a.skor).slice(0, 3);
    return { skorTerdekat: scored.length ? scored[0].skor : 0, dekat: scored };
  } catch (e) {
    return { skorTerdekat: 0, dekat: [] };
  }
}

async function otakKecil(teksAsli) {
  if (!teksAsli) return null;
  await loadMesin();
  const teks = teksAsli.toLowerCase().trim();
  const cekPrivasi = getSyaraf("cekPrivasi");
  if (cekPrivasi) {
    const cekPriv = cekPrivasi({ isi: teks });
    if (!cekPriv.boleh) {
      return { teks: "Itu sensitif Bos, aku tahan dulu." };
    }
  }
  const vec = await DB_KECIL.vecDari(teks);
  const fnSapaan = getOtakSapaan();
  const hasilSapa = fnSapaan ? fnSapaan(teksAsli) : null;
  let jawabanSapa = "";
  let teksPerintah = teksAsli;
  if (hasilSapa && hasilSapa.isSapaan) {
    jawabanSapa = hasilSapa.teks;
    if (!hasilSapa.sisaPerintah) {
      jawabanTerakhir = jawabanSapa;
      await DB_KECIL.simpanChat(teksAsli, "user");
      await DB_KECIL.simpanChat(jawabanSapa, "mavix");
      return { teks: jawabanSapa };
    }
    teksPerintah = hasilSapa.sisaPerintah;
  }
  let hasilKerja = "";
  const teksPerintahLower = teksPerintah.toLowerCase();
  const adaKataJadwal = teksPerintahLower.includes("besok") || teksPerintahLower.includes("lusa") || teksPerintahLower.includes("jam") || teksPerintahLower.includes("ingatkan") || teksPerintahLower.includes("jadwal") || teksPerintahLower.includes("tanggal") || teksPerintahLower.includes("hari ini");
  const adaKataIngatan = teksPerintahLower.includes("lupakan") || teksPerintahLower.includes("hapus") || teksPerintahLower.includes("ubah") || teksPerintahLower.includes("tambah") || teksPerintahLower.includes("suka") || teksPerintahLower.includes("nama") || teksPerintahLower.includes("hobi");
  const fnKalender = getKalender("perintahKalender");
  const fnPerintahLemari = getIngatan("perintahLemari");
  const fnBedah = getIngatan("bedahPerintah");
  if (adaKataJadwal) {
    hasilKerja = fnKalender ? await fnKalender(teksPerintah, vec) : "";
    if (!hasilKerja) hasilKerja = await cariDiLemari(teksPerintah, vec);
  } else {
    const hasilPerintahLemari = fnPerintahLemari ? await fnPerintahLemari(teksPerintah, vec) : null;
    if (hasilPerintahLemari) {
      hasilKerja = hasilPerintahLemari;
    } else {
      hasilKerja = await cariDiLemari(teksPerintah, vec);
      if (!hasilKerja) {
        const hasilCatat = fnBedah ? await fnBedah(teksPerintah, vec) : null;
        if (hasilCatat) hasilKerja = hasilCatat;
      }
    }
    if (!hasilKerja && adaKataIngatan === false) {
      hasilKerja = fnKalender ? await fnKalender(teksPerintah, vec) : "";
    }
  }
  if (!hasilKerja) {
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
  const fnMax3 = getSyaraf("potongMax3");
  const fnAlasan = getSyaraf("potongAlasan");
  const fnUlang = getSyaraf("janganUlang");
  if (Array.isArray(jawabanAkhir) && fnMax3) {
    jawabanAkhir = fnMax3(jawabanAkhir).join(", ");
  }
  if (fnAlasan) jawabanAkhir = fnAlasan(jawabanAkhir);
  if (fnUlang) jawabanAkhir = fnUlang(jawabanAkhir, jawabanTerakhir);
  jawabanTerakhir = jawabanAkhir;
  await DB_KECIL.simpanChat(teksAsli, "user");
  await DB_KECIL.simpanChat(jawabanAkhir, "mavix");
  return { teks: jawabanAkhir };
}

async function simpanJawabanGroq(teks) {
  if (!teks) return false;
  await DB_KECIL.simpanChat(teks, "mavix");
  return true;
}

async function cariDiLemari(teks, vec) {
  const semuaLaci = await DB_KECIL.ambilSemuaLaci();
  let pilih2 = [];
  if (semuaLaci.length) {
    const scored = semuaLaci.filter(l => l.vec).map(l => {
      const laciNama = l.topik || l.laci || "pengetahuan";
      const skorCos = DB_KECIL.cosine(vec, l.vec);
      const skorDecay = decaySkor(laciNama, l.waktu, skorCos);
      return { ...l, skor: skorDecay, skorCos };
    }).sort((a, b) => b.skor - a.skor).slice(0, 5);
    if (scored.length && scored[0].skor >= 0.3 && RERANKER) {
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
    } else if (scored.length && scored[0].skor >= 0.3) {
      pilih2 = scored.slice(0, 2);
    }
  }

  let teksRingkasan = "";
  try {
    if (DB_KECIL.ambilRingkasanTerakhir) {
      const r = await DB_KECIL.ambilRingkasanTerakhir();
      if (r) teksRingkasan = potongKeToken(r, 130);
    }
  } catch (e) { teksRingkasan = ""; }

  let teksProfil = "";
  try {
    if (DB_KECIL.ambilProfil) {
      const isiIdent = await DB_KECIL.ambilProfil("identitas");
      if (isiIdent && isiIdent.length) {
        const sekarang = isiIdent[isiIdent.length - 1];
        teksProfil = potongKeToken(`sekarang: ${sekarang}`, 30);
      }
    } else {
      const isiIdent = await DB_KECIL.ambilCatatan("identitas");
      if (isiIdent && isiIdent.length) teksProfil = potongKeToken(`sekarang: ${isiIdent[isiIdent.length - 1]}`, 30);
    }
  } catch (e) { teksProfil = ""; }

  let teksTugas = "";
  try {
    if (DB_KECIL.ambilSemuaTugas) {
      const semuaTugas = await DB_KECIL.ambilSemuaTugas();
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

  let teksGraph = "";
  try {
    const isiHub = await DB_KECIL.ambilCatatan("hubungan");
    const kataCari = teks.toLowerCase().split(/\s+/).filter(w => w.length > 3);
    for (const h of isiHub || []) {
      const hl = String(h).toLowerCase();
      if (kataCari.some(k => hl.includes(k))) {
        teksGraph = potongKeToken(h, 30);
        break;
      }
    }
  } catch (e) { teksGraph = ""; }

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

  if (!konteks.trim()) return null;

  const promptSistem = potongKeToken(`Kamu Mavix. Jawab dari ingatan saja, jangan ngarang.`, 40);
  const teksTanya = potongKeToken(teks, 60);
  let prompt = `${promptSistem}\nIngatan:\n${konteks}\nBos: ${teksTanya}\nMavix:`;

  if (hitungTokenKasat(prompt) > 350) {
    const kelebihan = hitungTokenKasat(prompt) - 350;
    const potongKonteks = Math.max(20, 250 - kelebihan);
    konteks = potongKeToken(konteks, potongKonteks);
    prompt = `${promptSistem}\nIngatan:\n${konteks}\nBos: ${teksTanya}\nMavix:`;
  }

  if (!QWEN) return null;
  const out = await QWEN(prompt, { max_new_tokens: 150, temperature: 0.3 });
  let jawaban = out[0].generated_text.replace(prompt, '').trim();

  if (!jawaban) return null;
  const j = jawaban.toLowerCase();
  if (j.includes('password') || j.includes('rahasia') || j.includes('pin') || j.includes('rekening')) return null;
  if (pilih2.length) {
    const b = pilih2.map(p => p.ringkasan || (Array.isArray(p.isi) ? p.isi.join(" ") : p.isi)).join(' ').toLowerCase();
    const kataPenting = j.split(' ').filter(w => w.length > 4).slice(0, 3);
    if (kataPenting.length && !kataPenting.some(k => b.includes(k) || teksRingkasan.toLowerCase().includes(k) || teksProfil.toLowerCase().includes(k))) return null;
  }
  return jawaban;
}

function titikTerima(teks) {
  if (!teks) return '';
  return teks.trim();
}

async function titikPikir(teks) {
  return await DB_KECIL.vecDari(teks);
}

async function titikPilih(teks, scored) {
  if (!RERANKER) return scored.slice(0, 2);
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

function titikJaga(jawaban, pilih2) {
  if (!jawaban) return null;
  const j = jawaban.toLowerCase();
  if (j.includes('password') || j.includes('rahasia') || j.includes('pin') || j.includes('rekening')) return null;
  return jawaban;
}

async function manajerOffline(teks, ambilDariLemari) {
  const teksBersih = titikTerima(teks);
  if (!teksBersih) return null;
  const hasil = await otakKecil(teksBersih);
  return hasil;
}

window.otakKecil = otakKecil;
window.simpanJawabanGroq = simpanJawabanGroq;
window.titikTerima = titikTerima;
window.titikPikir = titikPikir;
window.titikPilih = titikPilih;
window.titikJaga = titikJaga;
window.manajerOffline = manajerOffline;
window.cariDiLemari = cariDiLemari;
window.MAVIX.otakKecil = otakKecil;
window.MAVIX.simpanJawabanGroq = simpanJawabanGroq;
window.MAVIX.manajerOffline = manajerOffline;
window.MAVIX.loadMesin = loadMesin;
