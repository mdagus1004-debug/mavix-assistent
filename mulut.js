// telinga.js - SUDAH BETUL BOS
let recognition = null;
let telingaJalan = false;
let micMauJalan = false;
let sedangMulai = false;

let gadisLagiNgomong = false; // GANTI NAMA BOS, BIAR TAK BENTROK DENGAN mulut.js
let teksTerakhirGadis = "";
let waktuGadisSelesai = 0;

let ingatan = JSON.parse(localStorage.getItem('ingatanGadis') || '[]');
function simpanIngatan(siapa, omongan) {
  if(!omongan) return;
  ingatan.push({ siapa: siapa, omongan: omongan, waktu: Date.now() });
  if (ingatan.length > 200) ingatan.shift();
  localStorage.setItem('ingatanGadis', JSON.stringify(ingatan));
}

let perintahBos = JSON.parse(localStorage.getItem('perintahBos') || '[]');
function simpanPerintah(perintah) {
  perintahBos.push({ perintah: perintah, waktu: Date.now() });
  if (perintahBos.length > 50) perintahBos.shift();
  localStorage.setItem('perintahBos', JSON.stringify(perintahBos));
}

function buatKonteksPerintah() {
  if (perintahBos.length === 0) return "";
  let daftar = perintahBos.map((p, i) => (i + 1) + ". " + p.perintah).join("\n");
  return "PERINTAH DARI BOS YANG WAJIB KAMU IKUTI:\n" + daftar;
}
window.dapatKonteksGadis = buatKonteksPerintah;

// INI YANG BARU BOS - TELINGA DENGAR DARI MULUT
// mulut.js akan panggil ini bila Gadis mula / habis ngomong
window.setGadisNgomong = function(ngomong){
  gadisLagiNgomong = ngomong;
  let bendera = document.getElementById("bendera");
  let status = document.getElementById("status");
  if(ngomong){
    teksTerakhirGadis = ""; // kosongkan biar tak salah filter
    if(bendera) bendera.style.display = "block";
    if(status){ status.textContent = "🔇 Gadis lagi ngomong... Mic diam"; status.className = "mic-mati"; }
    try{ if(recognition) recognition.stop(); }catch(e){}
  } else {
    waktuGadisSelesai = Date.now();
    if(bendera) bendera.style.display = "none";
    // Tunggu 1200ms baru buka mic lagi, biar gema habis
    setTimeout(()=>{
      if(micMauJalan) mulaiTelingaHP();
    }, 1200);
  }
};

function cekPerintah(teks) {
  let t = teks.toLowerCase();
  if (t.includes("ingat ya") || t.includes("simpan perintah") || t.includes("jangan lupa") || t.includes("mulai sekarang") || t.includes("tolong ingat")) {
    simpanPerintah(teks);
    // INI DIA BOS - DULU PAKAI GADIS ROBOT, SEKARANG PAKAI GADIS CANTIK
    setTimeout(() => {
      if(window.bicara) window.bicara("Oke Bos, sudah disimpan. Gadis ingat kok.");
      else if(window.gadisNgomong) window.gadisNgomong("Oke Bos, sudah disimpan.");
    }, 500);
    return true;
  }
  return false;
}

// HAPUS HACK LAMA BOS - YANG INI SUDAH TAK PERLU
// Dulu hack speechSynthesis.speak, sekarang mulut.js yang kasih tau

// GADIS NGOMONG - SEKARANG PAKAI BICARA() SAJA BOS, BUKAN ROBOT LAGI
function gadisNgomong(teks){
  if(window.bicara) window.bicara(teks);
  else {
    // Fallback terakhir kalau mulut.js belum load
    window.speechSynthesis.cancel();
    let u = new SpeechSynthesisUtterance(teks);
    u.lang = "id-ID"; u.rate = 1; u.pitch = 1.1;
    window.speechSynthesis.speak(u);
  }
}
function gadisCakap(teks){ gadisNgomong(teks); }

function buatTelinga(){
  let SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR){ alert("Buka pakai Google Chrome Bos"); return null; }
  let r = new SR();
  r.lang = "id-ID";
  r.continuous = true;
  r.interimResults = false;
  r.onstart = function(){
    telingaJalan = true; sedangMulai = false;
    let s = document.getElementById("status");
    if(s){ s.textContent = "🟢 Otomatis dengerin... Ngomong aja Bos"; s.className = "mic-hidup"; }
    let b = document.getElementById("btnMic");
    if(b){ b.textContent = "🟢 AUTO"; b.classList.remove("off"); }
  };
  r.onend = function(){
    telingaJalan = false; sedangMulai = false;
    if(micMauJalan && !gadisLagiNgomong){ setTimeout(()=>{ mulaiTelingaHP(); }, 300); }
  };
  r.onerror = function(e){
    sedangMulai = false; telingaJalan = false;
    if(e.error === "not-allowed"){ alert("Mic kena blok!"); micMauJalan = false; }
  };
  r.onresult = function(event){
    if(gadisLagiNgomong) return;
    if(Date.now() - waktuGadisSelesai < 1500) return;
    let teks = event.results[event.results.length - 1][0].transcript.trim();
    if(!teks) return;
    let bersihDengar = teks.toLowerCase().trim();
    let bersihGadis = teksTerakhirGadis;
    if(bersihGadis && bersihDengar.length > 3){
      if(bersihGadis.includes(bersihDengar) || bersihDengar.includes(bersihGadis)) return;
      let kataGadis = bersihGadis.split(" ");
      let sama = 0;
      kataGadis.forEach(k => { if(k.length > 3 && bersihDengar.includes(k)) sama++; });
      if(kataGadis.length > 0 && sama / kataGadis.length > 0.6) return;
    }
    let bersih = teks.toLowerCase().replace(/[.,!?;:\s]+$/g, "").trim();
    if(bersih === "terima kasih") return;
    simpanIngatan('Bos', teks);
    if(cekPerintah(teks)) return;
    let input = document.getElementById("cari");
    if(input) input.value = teks;
    window._konteksHidden = "";
    if(window.dapatKonteksGadis) window._konteksHidden = window.dapatKonteksGadis();
    if(typeof kirim === "function") kirim();
    else if(typeof kirimPesan === "function") kirimPesan();
    else if(typeof sendMessage === "function") sendMessage();
  };
  return r;
}

function mulaiTelingaHP(){
  if(telingaJalan || sedangMulai) return;
  if(gadisLagiNgomong) return; // JANGAN MULA KALAU GADIS LAGI NGOMONG BOS
  if(!recognition) recognition = buatTelinga();
  if(!recognition) return;
  sedangMulai = true;
  try{ recognition.start(); }catch(e){ sedangMulai = false; }
}

function toggleMic(){
  if(micMauJalan){
    micMauJalan = false;
    try{ recognition.stop(); }catch(e){}
    let b = document.getElementById("btnMic");
    if(b){ b.textContent = "🎤 AUTO"; b.classList.add("off"); }
    let s = document.getElementById("status");
    if(s){ s.textContent = "Mic mati"; s.className = ""; }
  } else {
    micMauJalan = true;
    mulaiTelingaHP();
  }
}
