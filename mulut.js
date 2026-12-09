// mulut.js - V13.1 - BICARA 2 LAPIS, TANPA KUNCI API - VERSI BUANG PAS DISELA
// Lapis 1: Server /suara (server yang pegang semua kunci: Edge + APIPedia)
// Lapis 2: HP speechSynthesis (cadangan kalau server mati)
// Di mulut TIDAK ada lagi API key, token Bing, atau kunci APIPedia
// Sambung dengan telinga.js V20.5 (buang pas disela)
// ATURAN: bicara() saja yang bicara. pauseBicara() untuk pause (simpan, bisa lanjut), stopBicara() untuk BUANG (tidak bisa lanjut)
// PERBAIKAN V13.1:
// - audioLapis disimpan juga di window.MAVIX.audioServer, biar telinga bisa buang
// - AbortController disimpan di window.MAVIX.ttsAbort, biar telinga bisa batalkan fetch Edge yang masih jalan
// - pauseBicara() sekarang cuma pause, tidak buang src, biar bisa lanjut
// - stopBicara() sekarang langsung buang src + abort, tidak bisa lanjut
// SUARA DISIMPAN DI localStorage: suaraAktif + modeSuara, supaya ingat pilihan terakhir Bos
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
let suaraDariSimpan = localStorage.getItem('suaraAktif') || window.MAVIX.suaraAktif || 'mavix';
if (String(suaraDariSimpan).toLowerCase() === 'verra') suaraDariSimpan = 'vera';
window.MAVIX.suaraAktif = suaraDariSimpan;
window.MAVIX.modeSuara = localStorage.getItem('modeSuara') || window.MAVIX.modeSuara || 'kunci';

const URL_ROBOT_MULUT = '/suara';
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

function setSuara(nama){
  let n = String(nama || '').toLowerCase();
  if (n === 'verra') n = 'vera';
  if (n === 'vera' || n === 'mavix'){
    window.MAVIX.suaraAktif = n;
    window.MAVIX.modeSuara = 'kunci';
    try { localStorage.setItem('suaraAktif', n); localStorage.setItem('modeSuara', 'kunci'); } catch(e) {}
    console.log("MULUT KUNCI SUARA:", n);
    try { if (typeof gantiMuka === 'function') gantiMuka('diam'); } catch(e) {}
  }
}
function setGantian(){
  window.MAVIX.modeSuara = 'gantian';
  try { localStorage.setItem('modeSuara', 'gantian'); localStorage.setItem('suaraAktif', window.MAVIX.suaraAktif); } catch(e) {}
  console.log("MULUT MODE GANTIAN, mulai dari:", window.MAVIX.suaraAktif);
}
function gantiSetelahBicara(){
  if (window.MAVIX.modeSuara !== 'gantian') return;
  window.MAVIX.suaraAktif = (window.MAVIX.suaraAktif === 'vera') ? 'mavix' : 'vera';
  try { localStorage.setItem('suaraAktif', window.MAVIX.suaraAktif); } catch(e) {}
  console.log("MULUT GANTIAN -> sekarang:", window.MAVIX.suaraAktif);
  try { if (typeof gantiMuka === 'function') gantiMuka('diam'); } catch(e) {}
}

function stopAudioLapis(){
  try {
    if (audioLapis){
      audioLapis.pause();
      audioLapis.src = "";
      try { audioLapis.load(); } catch(e) {}
      audioLapis = null;
    }
    if (window.MAVIX.audioServer) {
      try { window.MAVIX.audioServer.pause(); } catch(e) {}
      try { window.MAVIX.audioServer.src = ""; } catch(e) {}
      window.MAVIX.audioServer = null;
    }
    audioLagiMain = false;
  } catch(e) {}
}

function pauseAudioLapis(){
  try {
    if (audioLapis) audioLapis.pause();
    if (window.MAVIX.audioServer) { try { window.MAVIX.audioServer.pause(); } catch(e) {} }
    audioLagiMain = false;
  } catch(e) {}
}

function lanjutAudioLapis(){
  try {
    if (audioLapis) { audioLapis.play().catch(()=>{}); audioLagiMain = true; }
    else if (window.MAVIX.audioServer) { window.MAVIX.audioServer.play().catch(()=>{}); }
  } catch(e) {}
}

function mainkanBlobAudio(blob){
  return new Promise((resolve) => {
    try {
      stopAudioLapis();
      const url = URL.createObjectURL(blob);
      const a = new Audio(url);
      audioLapis = a;
      window.MAVIX.audioServer = a;
      audioLagiMain = true;
      let udah = false;
      const selesai = (ok) => {
        if (udah) return;
        udah = true;
        audioLagiMain = false;
        try { URL.revokeObjectURL(url); } catch(e) {}
        if (audioLapis === a) audioLapis = null;
        if (window.MAVIX.audioServer === a) window.MAVIX.audioServer = null;
        resolve(!!ok);
      };
      a.onplay = () => { if (!window.MAVIX.sedangPause) panggilGantiMuka('ngomong'); };
      a.onended = () => selesai(true);
      a.onerror = () => selesai(false);
      a.play().catch(()=> selesai(false));
      setTimeout(()=>{ if (!udah) selesai(false); }, 20000);
    } catch(e) { resolve(false); }
  });
}

// LAPIS 1: Minta ke server, server yang buat suara, server yang pegang kunci
async function bicaraServer(teks){
  try {
    if (window.MAVIX.ttsAbort) { try { window.MAVIX.ttsAbort.abort(); } catch(e) {} }
    const ctrl = new AbortController();
    window.MAVIX.ttsAbort = ctrl;
    const timer = setTimeout(()=> { try { ctrl.abort(); } catch(e) {} }, 8000);
    const res = await fetch(URL_ROBOT_MULUT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teks: teks, suara: window.MAVIX.suaraAktif }),
      signal: ctrl.signal
    });
    clearTimeout(timer);
    if (window.MAVIX.ttsAbort === ctrl) window.MAVIX.ttsAbort = null;
    if (!res.ok) return false;
    const blob = await res.blob();
    if (!blob || blob.size < 500) return false;
    return await mainkanBlobAudio(blob);
  } catch(e) {
    if (e && e.name === 'AbortError') { console.log("LAPIS 1 dibatalkan pas disela, buang"); return true; }
    console.log("LAPIS 1 Server gagal, jatuh ke HP:", e.message || e);
    return false;
  }
}

// LAPIS 2: HP speechSynthesis, tidak perlu kunci, tidak perlu internet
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

async function bicaraSatuKalimat(teks, isTerakhir){
  let ok = await bicaraServer(teks);
  if (ok) return true;
  if (window.MAVIX.sedangPause) return true;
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
  const suaraBuatKaliIni = window.MAVIX.suaraAktif;
  const potongan = potongPerKalimat(teks);
  for (let i = 0; i < potongan.length; i++) {
    if (idSaya !== window.MAVIX.idBicara) return;
    let bolehLanjut = await tungguKalauPause(idSaya);
    if (!bolehLanjut) return;
    const isTerakhir = (i === potongan.length - 1);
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
  gantiSetelahBicara();
}

function pauseBicara() {
  if (!window.MAVIX.sedangNgomong) return;
  window.MAVIX.sedangPause = true;
  pauseAudioLapis();
  try { if (window.speechSynthesis) window.speechSynthesis.pause(); } catch(e) {}
  panggilGantiMuka('diam');
  console.log("MULUT PAUSE - simpan, bisa lanjut, tidak buang");
}

function lanjutBicara() {
  if (!window.MAVIX.sedangPause) return;
  window.MAVIX.sedangPause = false;
  lanjutAudioLapis();
  try { if (window.speechSynthesis) window.speechSynthesis.resume(); } catch(e) {}
  panggilGantiMuka('ngomong');
  console.log("MULUT LANJUT - sambung dari kalimat yang ke-pause");
}

function stopBicara() {
  window.MAVIX.idBicara++;
  window.MAVIX.sedangPause = false;
  try { if (window.MAVIX.ttsAbort) { window.MAVIX.ttsAbort.abort(); window.MAVIX.ttsAbort = null; } } catch(e) {}
  stopAudioLapis();
  try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch(e) {}
  window.MAVIX.sedangNgomong = false;
  window.MAVIX.sedangJeda = false;
  window.MAVIX.terakhirBicara = Date.now();
  panggilGantiMuka('diam');
  console.log("MULUT STOP - BUANG langsung, tidak bisa lanjut");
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
