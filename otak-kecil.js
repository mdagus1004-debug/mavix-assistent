// otak-kecil.js - MANAJER ONLINE - PILIH B - TANPA MESIN LOKAL
// Telinga -> Router -> Otak Kecil -> Otak Kecil manggil Render
// Mesin lama di HP SUDAH DIBUANG: EMBEDDER + RERANKER + QWEN lokal
// Ganti: /catat (Qwen HF) + /sortir (Aris HF) + /chat (GPT Groq) di Render
// IndexedDB tetap di HP, yang berat pindah ke Render, laptop tidak hang lagi

window.MAVIX = window.MAVIX || {};

const DB_KECIL = window.MAVIX.DB || window.DB || {};
function getOtakSapaan(){ return window.otakSapaan || window.MAVIX.otakSapaan || null; }
function getSyaraf(nama){ return (window.MAVIX && window.MAVIX[nama]) || window[nama] || null; }
function getIngatan(nama){ return (window.MAVIX && window.MAVIX.ingatan && window.MAVIX.ingatan[nama]) || window[nama] || (window.MAVIX && window.MAVIX[nama]) || null; }
function getKalender(nama){ return (window.MAVIX && window.MAVIX.kalender && window.MAVIX.kalender[nama]) || window[nama] || (window.MAVIX && window.MAVIX[nama]) || null; }

let jawabanTerakhir = "";
// Render sama domain, jadi pakai path saja, tidak perlu tulis domain
const API = "";

// BARU - Ganti EMBEDDER lokal -> panggil /catat di Render
async function vecDariServer(teks) {
  try {
    const r = await fetch(API + "/catat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teks })
    });
    const d = await r.json();
    if (d && d.angka) return d.angka;
    // fallback: kalau DB masih punya vecDari lama, pakai itu
    if (DB_KECIL.vecDari) return await DB_KECIL.vecDari(teks);
    return null;
  } catch (e) {
    console.log("otak-kecil: /catat gagal:", e.message);
    if (DB_KECIL.vecDari) return await DB_KECIL.vecDari(teks);
    return null;
  }
}

// BARU - Ganti RERANKER lokal -> panggil /sortir di Render
async function sortirServer(pertanyaan, daftarIsi) {
  try {
    const r = await fetch(API + "/sortir", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pertanyaan, daftarFile: daftarIsi })
    });
    const d = await r.json();
    return d.hasil || [];
  } catch (e) {
    console.log("otak-kecil: /sortir gagal:", e.message);
    return [];
  }
}

// BARU - Ganti QWEN lokal -> panggil /chat (GPT Groq) di Render
async function jawabServer(teks, konteks) {
  try {
    const r = await fetch(API + "/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pesan: teks,
        mode: "FOKUS",
        ringkasan: konteks || ""
      })
    });
    const d = await r.json();
    return d.jawaban || "";
  } catch (e) {
    console.log("otak-kecil: /chat gagal:", e.message);
    return "";
  }
}

async function loadMesin() {
  // PILIH B: tidak load mesin lokal lagi, langsung true, biar tidak hang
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
  const vec = await vecDariServer(teks);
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
  if (semuaLaci.length && vec) {
    const scored = semuaLaci.filter(l => l.vec).map(l => {
      const laciNama = l.topik || l.laci || "pengetahuan";
      const skorCos = DB_KECIL.cosine(vec, l.vec);
      const skorDecay = decaySkor(laciNama, l.waktu, skorCos);
      return { ...l, skor: skorDecay, skorCos };
    }).sort((a, b) => b.skor - a.skor).slice(0, 5);
    if (scored.length && scored[0].skor >= 0.3) {
      // Dulu: RERANKER lokal. Sekarang: /sortir Aris di Render
      const daftarIsi = scored.map(s => s.ringkasan || (Array.isArray(s.isi) ? s.isi.join(", ") : s.isi));
      const hasilSortir = await sortirServer(teks, daftarIsi);
      if (hasilSortir.length) {
        pilih2 = hasilSortir.slice(0, 2).map(h => {
          const ketemu = scored.find(s => (s.ringkasan || (Array.isArray(s.isi) ? s.isi.join(", ") : s.isi)) === h.file) || scored[0];
          return { ...ketemu, skorRerank: h.skor };
        });
        if (pilih2[0] && pilih2[0].skorRerank < 0.35) pilih2 = [];
      } else {
        pilih2 = scored.slice(0, 2);
      }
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

  // Dulu: QWEN lokal. Sekarang: GPT di Render via /chat
  const jawaban = await jawabServer(teks, konteks);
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
  return await vecDariServer(teks);
}

async function titikPilih(teks, scored) {
  const daftarIsi = scored.map(s => s.ringkasan || (Array.isArray(s.isi) ? s.isi.join(", ") : s.isi));
  const hasil = await sortirServer(teks, daftarIsi);
  if (!hasil.length) return scored.slice(0, 2);
  return hasil.slice(0, 2).map(h => {
    const ketemu = scored.find(s => (s.ringkasan || (Array.isArray(s.isi) ? s.isi.join(", ") : s.isi)) === h.file) || scored[0];
    return { ...ketemu, skorRerank: h.skor };
  });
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
