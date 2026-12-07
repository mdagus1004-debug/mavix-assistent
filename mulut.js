// mulut.js - V11 - BICARA + PAUSE / LANJUT
// Sambung dengan telinga.js V20
// ATURAN: bicara() saja yang bicara. pauseBicara() untuk pause, lanjutBicara() untuk lanjut.
// UPDATE: + Kunci suara Verra / Mavix. Ganti + kekunci cuma kalau dipanggil dari telinga.js via setSuara()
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
// TAMBAH 1: Kunci suara. 'verra' = cewe, 'mavix' = cowok. Default awal verra. Kekunci sampai dipanggil lagi.
window.MAVIX.suaraAktif = window.MAVIX.suaraAktif || 'verra';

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

// TAMBAH 2: Pilih suara bawaan sesuai kunci
function pilihSuara(){
  const list = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
  // Verra = cewe, suara bawaan Gadis. Mavix = cowok, suara bawaan Ardi
  const cari = window.MAVIX.suaraAktif === 'mavix' ? ['Ardi', 'id-ID-Ardi'] : ['Gadis', 'id-ID-Gadis'];
  for (let k of cari){
    const ketemu = list.find(v => v.name.includes(k));
    if (ketemu) return ketemu;
  }
  return list.find(v => v.lang === 'id-ID') || null;
}

// TAMBAH 3: Kunci suara. Dipanggil dari telinga.js kalau denger "Panggil Verra / Mavix"
function setSuara(nama){
  if (nama === 'verra' || nama === 'mavix'){
    window.MAVIX.suaraAktif = nama;
    console.log("MULUT KUNCI SUARA:", nama);
  }
}

function bicaraHP(teks, isTerakhir) {
  return new Promise((resolve) => {
    try {
      if (!('speechSynthesis' in window)) return resolve(true);
      const u = new SpeechSynthesisUtterance(teks);
      u.lang = 'id-ID';
      // TAMBAH 4: Pakai suara sesuai kunci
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
        // V11: Kalau lagi pause, jangan ganti muka ke ngomong
        if (!window.MAVIX.sedangPause) panggilGantiMuka('ngomong'); 
      };
      u.onend = selesai;
      u.onerror = selesai;
      window.speechSynthesis.speak(u);
      setTimeout(selesai, 20000);
    } catch(e) { resolve(true); }
  });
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

// V11: Fungsi tunggu kalau lagi pause - biar bicara berhenti di kalimat itu
async function tungguKalauPause(idSaya) {
  while (window.MAVIX.sedangPause) {
    if (idSaya !== window.MAVIX.idBicara) return false;
    await tidur(100);
  }
  return true;
}

// V11: Hanya bicara(). Tidak ada pengunci MAVIX.diam lagi.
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

  const potongan = potongPerKalimat(teks);

  for (let i = 0; i < potongan.length; i++) {
    if (idSaya !== window.MAVIX.idBicara) return;
    let bolehLanjut = await tungguKalauPause(idSaya);
    if (!bolehLanjut) return;
    const isTerakhir = (i === potongan.length - 1);
    await bicaraHP(potongan[i], isTerakhir);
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
}

// V11: PAUSE - dipanggil dari telinga.js saat MAVIX lagi bicara disentuh
function pauseBicara() {
  if (!window.MAVIX.sedangNgomong) return;
  window.MAVIX.sedangPause = true;
  try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch(e) {}
  panggilGantiMuka('diam');
  console.log("MULUT PAUSE - gambar diam, tunggu sentuh lagi untuk lanjut");
}

// V11: LANJUT - dipanggil dari telinga.js saat sentuh sekali cepat <150ms
function lanjutBicara() {
  if (!window.MAVIX.sedangPause) return;
  window.MAVIX.sedangPause = false;
  panggilGantiMuka('ngomong');
  console.log("MULUT LANJUT - sambung dari kalimat yang ke-pause");
}

function stopBicara() {
  window.MAVIX.idBicara++;
  window.MAVIX.sedangPause = false;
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
// TAMBAH 5: Expose kunci suara biar telinga.js bisa panggil
window.setSuara = setSuara;
window.MAVIX.setSuara = setSuara;
window.MAVIX.pilihSuara = pilihSuara;
}
