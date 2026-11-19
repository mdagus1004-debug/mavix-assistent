// telinga.js - Langkah 1 - Gadis Bisa Baca Perintah

let recognition = null;
let telingaJalan = false;
let micMauJalan = false;
let sedangMulai = false;

let lagiNgomong = false;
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

// INI YANG BARU, BOS - CUMA INI SAJA
function buatKonteksPerintah() {
  if (perintahBos.length === 0) return "";
  let daftar = perintahBos.map((p, i) => (i + 1) + ". " + p.perintah).join("\n");
  return "PERINTAH DARI BOS YANG WAJIB KAMU IKUTI:\n" + daftar;
}

// Biar file lain bisa panggil
window.dapatKonteksGadis = buatKonteksPerintah;

function cekPerintah(teks) {
  let t = teks.toLowerCase();
  if (t.includes("ingat ya") || t.includes("simpan perintah") || t.includes("jangan lupa") || t.includes("mulai sekarang") || t.includes("tolong ingat")) {
    simpanPerintah(teks);
    setTimeout(() => { 
  if(typeof window.bicara === "function"){
    window.bicara("Oke Bos, sudah disimpan. Gadis ingat kok.");
  } else {
    gadisNgomong("Oke Bos, sudah disimpan. Gadis ingat kok.");
  }
}, 500);
    return true;
  }
  return false;
}

// (function(){
//   if(window._telingaSudahKunci) return;
//   window._telingaSudahKunci = true;
//   let speakAsal = window.speechSynthesis.speak.bind(window.speechSynthesis);
//   window.speechSynthesis.speak = function(u){
//     teksTerakhirGadis = (u.text || "").toLowerCase().trim();
//     lagiNgomong = true;
//     simpanIngatan('Gadis', u.text || "");
//     let bendera = document.getElementById("bendera");
//     if(bendera) bendera.style.display = "block";
//     let status = document.getElementById("status");
//     if(status){ status.textContent = "🔇 Gadis lagi ngomong... Mic diam"; status.className = "mic-mati"; }
//     try{ if(recognition) recognition.stop(); }catch(e){}
//     let onendAsal = u.onend;
//     let onerrorAsal = u.onerror;
//     u.onend = function(e){
//       waktuGadisSelesai = Date.now();
//       setTimeout(()=>{
//         lagiNgomong = false;
//         if(bendera) bendera.style.display = "none";
//         if(micMauJalan) mulaiTelingaHP();
//       }, 1200);
//       if(onendAsal) onendAsal(e);
//     };
//     u.onerror = function(e){
//       lagiNgomong = false;
//       if(bendera) bendera.style.display = "none";
//       if(onerrorAsal) onerrorAsal(e);
//     };
//     speakAsal(u);
//   };
// })();

function gadisNgomong(teks){
  window.speechSynthesis.cancel();
  let u = new SpeechSynthesisUtterance(teks);
  u.lang = "id-ID";
  u.rate = 1;
  u.pitch = 1.1;
  window.speechSynthesis.speak(u);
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
    telingaJalan = true;
    sedangMulai = false;
    let s = document.getElementById("status");
    if(s){ s.textContent = "🟢 Otomatis dengerin... Ngomong aja Bos"; s.className = "mic-hidup"; }
    let b = document.getElementById("btnMic");
    if(b){ b.textContent = "🟢 AUTO"; b.classList.remove("off"); }
  };
  r.onend = function(){
    telingaJalan = false;
    sedangMulai = false;
    if(micMauJalan && !window._mavixngomong){ setTimeout(()=>{ mulaiTelingaHP(); }, 300); }
  };
  r.onerror = function(e){
    sedangMulai = false;
    telingaJalan = false;
    if(e.error === "not-allowed"){ alert("Mic kena blok!"); micMauJalan = false; }
  };
  r.onresult = function(event){
    if(window._mavixNgomong) return;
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
