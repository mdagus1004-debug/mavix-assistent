// mulut.js - V12 - BICARA 3 LAPIS + PAUSE / LANJUT + GANTIAN
// Lapis 1: APIPedia via server /suara -> Lapis 2: Edge langsung -> Lapis 3: HP speechSynthesis
// Sambung dengan telinga.js V20
// ATURAN: bicara() saja yang bicara. pauseBicara() untuk pause, lanjutBicara() untuk lanjut.
if (window.__MULUT_UDAH_LOAD) {
  console.log("mulut.js udah ke-load, skip yang kedua");
} else {
window.__MULUT_UDAH_LOAD = true;
window.MAVIX = window.MAVIX || {};
window.MAVIX.terakhirBicara = window.MAVIX.terakhirBicara || 0;
window.MAVIX.teksTerakhirDiomongin = window.MAVIX.teksTerakhirDiomongin || "";
window.MAVIX.idBicara = window.MAVIX.idBicara || 0;
window.MAVIX.sedangJeda = false;
window.MAVIX.sedangPause = window.MAVIX.sedangPause || false;
// Kunci suara. 'verra' = cewe, 'mavix' = cowok. Default awal verra.
window.MAVIX.suaraAktif = window.MAVIX.suaraAktif || 'verra';
// Mode suara: 'kunci' = kekunci sampe dipanggil, 'gantian' = tiap habis ngomong 1x ganti
window.MAVIX.modeSuara = window.MAVIX.modeSuara || 'kunci';

const URL_ROBOT_MULUT = "https://robot-py.onrender.com";
let audioLapis = null;
let audioLagiMain = false;

function tidur(ms){ return new Promise(r => setTimeout(r, ms)); }

function bersihTeks(teksAsli) {
  if (!teksAsli) return "";
  if (typeof teksAsli === 'object') teksAsli = teksAsli.teks || "";
  let t = String(teksAsli);
  t = t.replace(/https?:\/\/\S+/gi, " ");
  t = t.replace(/www\.\S+/gi, " ");
  t = t.replace(/```[\s\S]*?```/g, " ");
  t = t.replace(/`([^`]+)`/g, "$1");
  t = t.replace(/!\[.*?\]\(.*?\)/g, " ");
  t = t.replace(/\[([^\]]+)\]\(.*?\)/g, "$1");
  t = t.replace(/[#*_~^<>|\\\/=+@%$\[\]{}()]/g, " ");
  t = t.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2000}-\u{206F}]/gu, " ");
  const ganti = {
    "dll": "dan lain lain", "dst": "dan seterusnya", "dsb": "dan sebagainya",
    "yg": "yang", "dgn": "dengan", "utk": "untuk", "sdh": "sudah",
    "blm": "belum", "gk": "nggak", "gpp": "nggak apa apa", "bgt": "banget",
    "km": "kamu", "dr": "dari", "pd": "pada", "tdk": "tidak",
    "jgn": "jangan", "krn": "karena", "tp": "tapi", "sy": "saya",
    "btw": "bicara bicara", "otw": "di jalan",
    "AI": "A I", "API": "A P I", "URL": "U R L",
    "HTML": "H T M L", "CSS": "C S S", "JS": "J S"
  };
  for (const k in ganti) { t = t.replace(new RegExp("\\b" + k + "\\b", "gi"), ganti[k]); }
  t = t.replace(/[…]/g, ". ");
  t = t.replace(/[!?]+/g, ". ");
  t = t.replace(/[,;:]+/g, ", ");
  t = t.replace(/[.]+/g, ". ");
  t = t.replace(/["'“”‘’«»]/g, " ");
  t = t.replace(/[-–—_]+/g, " ");
  t = t.replace(/(\d+)\.(\d+)/g, "$1 koma $2");
  t = t.replace(/(\d+):(\d+)/g, "$1 lewat $2");
  t = t.replace(/\s+/g, " ").trim();
  return t;
}

function panggilGantiMuka(nama){
  try {
    if (window.MAVIX && typeof window.MAVIX.jagaMuka === 'function') {
      window.MAVIX.jagaMuka(nama);
      return;
    }
    if (typeof gantiMuka === 'function') gantiMuka(nama);
  } catch(e) {}
}

function pilihSuara(){
  const list = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
  const cari = window.MAVIX.suaraAktif === 'mavix' ? ['Ardi', 'id-ID-Ardi'] : ['Gadis', 'id-ID-Gadis'];
  for (let k of cari){
    const ketemu = list.find(v => v.name.includes(k));
    if (ketemu) return ketemu;
  }
  return list.find(v => v.lang === 'id-ID') || null;
}

// Kunci suara. Dipanggil dari telinga.js kalau denger "Panggil Verra / Mavix"
function setSuara(nama){
  if (nama === 'verra' || nama === 'mavix'){
    window.MAVIX.suaraAktif = nama;
    window.MAVIX.modeSuara = 'kunci';
    console.log("MULUT KUNCI SUARA:", nama);
  }
}
// Mode gantian. Dipanggil dari telinga.js kalau denger "Gantian aja"
function setGantian(){
  window.MAVIX.modeSuara = 'gantian';
  console.log("MULUT MODE GANTIAN, mulai dari:", window.MAVIX.suaraAktif);
}
// Habis 1x ngomong, kalau mode gantian langsung balik
function gantiSetelahBicara(){
  if (window.MAVIX.modeSuara !== 'gantian') return;
  window.MAVIX.suaraAktif = (window.MAVIX.suaraAktif === 'verra') ? 'mavix' : 'verra';
  console.log("MULUT GANTIAN -> sekarang:", window.MAVIX.suaraAktif);
}

function stopAudioLapis(){
  try {
    if (audioLapis){
      audioLapis.pause();
      audioLapis.src = "";
      audioLapis = null;
    }
    audioLagiMain = false;
  } catch(e) {}
}

function mainkanBlobAudio(blob){
  return new Promise((resolve) => {
    try {
      stopAudioLapis();
      const url = URL.createObjectURL(blob);
      const a = new Audio(url);
      audioLapis = a;
      audioLagiMain = true;
      let udah = false;
      const selesai = (ok) => {
        if (udah) return;
        udah = true;
        audioLagiMain = false;
        try { URL.revokeObjectURL(url); } catch(e) {}
        if (audioLapis === a) audioLapis = null;
        resolve(!!ok);
      };
      a.onplay = () => { if (!window.MAVIX.sedangPause) panggilGantiMuka('ngomong'); };
      a.onended = () => selesai(true);
      a.onerror = () => selesai(false);
      a.play().catch(()=> selesai(false));
      // Pengaman: kalau audio macet > 20 detik, anggap selesai, biar jatuh ke lapis berikutnya
      setTimeout(()=>{ if (!udah) selesai(false); }, 20000);
    } catch(e) { resolve(false); }
  });
}

// LAPIS 1: APIPedia lewat server /suara
async function bicaraAPIPedia(teks){
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(()=> ctrl.abort(), 8000);
    const res = await fetch(URL_ROBOT_MULUT + "/suara", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teks: teks, suara: window.MAVIX.suaraAktif }),
      signal: ctrl.signal
    });
    clearTimeout(timer);
    if (!res.ok) return false;
    const blob = await res.blob();
    if (!blob || blob.size < 500) return false;
    return await mainkanBlobAudio(blob);
  } catch(e) {
    console.log("LAPIS 1 APIPedia gagal, jatuh ke Edge:", e.message || e);
    return false;
  }
}

// LAPIS 2: Edge TTS langsung dari HP
async function bicaraEdge(teks){
  try {
    const voice = window.MAVIX.suaraAktif === 'mavix' ? 'id-ID-ArdiNeural' : 'id-ID-GadisNeural';
    const ssml = "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='id-ID'><voice name='" + voice + "'><prosody rate='0%' pitch='0%'>" + teks.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</prosody></voice></speak>";
    const ctrl = new AbortController();
    const timer = setTimeout(()=> ctrl.abort(), 8000);
    const res = await fetch("https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=6A5AA1D4EAFF4E9FB37E23D68491D6F4", {
      method: "POST",
      headers: {
        "Content-Type": "application/ssml+xml",
        "User-Agent": "Mozilla/5.0",
        "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3"
      },
      body: ssml,
      signal: ctrl.signal
    });
    clearTimeout(timer);
    if (!res.ok) return false;
    const blob = await res.blob();
    if (!blob || blob.size < 500) return false;
    return await mainkanBlobAudio(blob);
  } catch(e) {
    console.log("LAPIS 2 Edge gagal, jatuh ke HP:", e.message || e);
    return false;
  }
}

// LAPIS 3: HP, kayak V11
function bicaraHP(teks, isTerakhir) {
  return new Promise((resolve) => {
    try {
      if (!('speechSynthesis' in window)) return resolve(true);
      const u = new SpeechSynthesisUtterance(teks);
      u.lang = 'id-ID';
      const v = pilihSuara();
      if (v) u.voice = v;
      if (teks.includes("?")) { u.pitch = 1.3; u.rate = 1.05; }
      else if (teks.includes("!")) { u.pitch = 1.2; u.rate = 1.1; }
      else { u.pitch = 1.0; u.rate = 1.0; }
      let udah = false;
      const selesai = () => {
        if (!udah) {
          udah = true;
          if (isTerakhir) panggilGantiMuka('diam');
          resolve(true);
        }
      };
      u.onstart = () => {
        if (!window.MAVIX.sedangPause) panggilGantiMuka('ngomong');
      };
      u.onend = selesai;
      u.onerror = selesai;
      window.speechSynthesis.speak(u);
      setTimeout(selesai, 20000);
    } catch(e) { resolve(true); }
  });
}

// Satu kalimat, coba 3 lapis berurutan, diem-diem jatuh
async function bicaraSatuKalimat(teks, isTerakhir){
  // Coba APIPedia dulu
  let ok = await bicaraAPIPedia(teks);
  if (ok) return true;
  // Kalau lagi pause / dipotong, jangan lanjut ke lapis berikutnya
  if (window.MAVIX.sedangPause) return true;
  // Coba Edge
  ok = await bicaraEdge(teks);
  if (ok) return true;
  if (window.MAVIX.sedangPause) return true;
  // Terakhir HP
  await bicaraHP(teks, isTerakhir);
  return true;
}

function potongPerKalimat(teks){
  let hasil = teks.match(/[^.,!?]+[.,!?]+|[^.,!?]+$/g) || [teks];
  hasil = hasil.map(s => s.trim()).filter(s => s.length > 0);
  let final = [];
  for (let k of hasil){
    if (k.length <= 300){ final.push(k); continue; }
    let sisa = k;
    while (sisa.length > 300){
      let potong = sisa.slice(0, 300);
      let spasi = potong.lastIndexOf(" ");
      if (spasi > 150) potong = potong.slice(0, spasi);
      final.push(potong.trim());
      sisa = sisa.slice(potong.length).trim();
    }
    if (sisa) final.push(sisa);
  }
  return final;
}

async function tungguKalauPause(idSaya) {
  while (window.MAVIX.sedangPause) {
    if (idSaya !== window.MAVIX.idBicara) return false;
    await tidur(100);
  }
  return true;
}

async function bicara(teksAsli) {
  if (!teksAsli) return;
  const teks = bersihTeks(teksAsli);
  if (!teks) return;
  window.MAVIX.teksTerakhirDiomongin = teks;
  window.MAVIX.terakhirBicara = Date.now();
  window.MAVIX.sedangNgomong = true;
  window.MAVIX.sedangPause = false;
  window.MAVIX.sedangJeda = false;
  window.MAVIX.idBicara++;
  const idSaya = window.MAVIX.idBicara;

  // Kalau mode gantian, suaraAktif yang sekarang dipakai buat ngomong ini,
  // habis selesai baru dibalik. Jadi muka ikut suara yang lagi ngomong.
  const suaraBuatKaliIni = window.MAVIX.suaraAktif;

  const potongan = potongPerKalimat(teks);

  for (let i = 0; i < potongan.length; i++) {
    if (idSaya !== window.MAVIX.idBicara) return;
    let bolehLanjut = await tungguKalauPause(idSaya);
    if (!bolehLanjut) return;
    const isTerakhir = (i === potongan.length - 1);
    // Jaga suara tetap sama selama 1x bicara, biar gak ke-balik di tengah kalimat
    window.MAVIX.suaraAktif = suaraBuatKaliIni;
    await bicaraSatuKalimat(potongan[i], isTerakhir);
    bolehLanjut = await tungguKalauPause(idSaya);
    if (!bolehLanjut) return;
    if (!isTerakhir){
      if (idSaya !== window.MAVIX.idBicara) return;
      let akhir = potongan[i].slice(-1);
      let jeda = 0;
      if (akhir === '.' || akhir === '!' || akhir === '?') jeda = 600;
      else if (akhir === ',') jeda = 250;
      else jeda = 150;
      if (jeda > 0){
        window.MAVIX.sedangJeda = true;
        if (!window.MAVIX.sedangPause) panggilGantiMuka('diam');
        await tidur(jeda);
        window.MAVIX.sedangJeda = false;
        if (idSaya !== window.MAVIX.idBicara) return;
      }
    }
  }
  window.MAVIX.sedangNgomong = false;
  window.MAVIX.sedangJeda = false;
  window.MAVIX.sedangPause = false;
  window.MAVIX.terakhirBicara = Date.now();
  // Baru di sini dibalik, buat ngomong berikutnya
  gantiSetelahBicara();
}

function pauseBicara() {
  if (!window.MAVIX.sedangNgomong) return;
  window.MAVIX.sedangPause = true;
  stopAudioLapis();
  try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch(e) {}
  panggilGantiMuka('diam');
  console.log("MULUT PAUSE - gambar diam, tunggu sentuh lagi untuk lanjut");
}

function lanjutBicara() {
  if (!window.MAVIX.sedangPause) return;
  window.MAVIX.sedangPause = false;
  panggilGantiMuka('ngomong');
  console.log("MULUT LANJUT - sambung dari kalimat yang ke-pause");
}

function stopBicara() {
  window.MAVIX.idBicara++;
  window.MAVIX.sedangPause = false;
  stopAudioLapis();
  try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch(e) {}
  window.MAVIX.sedangNgomong = false;
  window.MAVIX.sedangJeda = false;
  window.MAVIX.terakhirBicara = Date.now();
  panggilGantiMuka('diam');
}

function tampilkanGambar(url){
  let img = document.getElementById('gambar-satelit');
  if(!img){
    img = document.createElement('img');
    img.id = 'gambar-satelit';
    img.style.width = '100%';
    img.style.borderRadius = '12px';
    img.style.marginTop = '10px';
    document.body.appendChild(img);
  }
  img.src = url;
}

function bunyiTing() {
  try {
    let ctx = new (window.AudioContext || window.webkitAudioContext)();
    let osc = ctx.createOscillator(); let gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.frequency.value = 880; osc.type = 'sine';
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    osc.start(); osc.stop(ctx.currentTime + 0.3);
  } catch(e) {}
}

window.bicara = bicara;
window.bersihTeks = bersihTeks;
window.stopBicara = stopBicara;
window.tampilkanGambar = tampilkanGambar;
window.bunyiTing = bunyiTing;
window.pauseBicara = pauseBicara;
window.lanjutBicara = lanjutBicara;
window.MAVIX.pauseBicara = pauseBicara;
window.MAVIX.lanjutBicara = lanjutBicara;
window.setSuara = setSuara;
window.MAVIX.setSuara = setSuara;
window.MAVIX.pilihSuara = pilihSuara;
window.setGantian = setGantian;
window.MAVIX.setGantian = setGantian;
}
