// ============================================
// telinga.js - MAVIX - 3 PENAPIS ANTI-GEMA + INGATAN 200
// ============================================

let recognition = null;
let telingaJalan = false;
let micMahuJalan = false;
let sedangMula = false;

// 3 PENAPIS
let lagiNgomong = false; // PENAPIS 1 - Bendera Oren
let teksTerakhirGadis = ""; // PENAPIS 3 - Simpan apa Gadis cakap
let waktuGadisHabis = 0; // PENAPIS 2 - Bila Gadis habis cakap

// ===== INGATAN GADIS - Simpan 200 cakap terakhir - LOCAL =====
let ingatan = JSON.parse(localStorage.getItem('ingatanGadis') || '[]');

function simpanIngatan(siapa, cakap) {
  if(!cakap) return;
  ingatan.push({ siapa: siapa, cakap: cakap, masa: Date.now() });
  if (ingatan.length > 200) ingatan.shift(); // Kalau dah lebih 200, buang yang paling lama
  localStorage.setItem('ingatanGadis', JSON.stringify(ingatan));
}

function ambilIngatan() {
  return ingatan.slice(-200);
}

// ===== KUNCI MATI - TANGKAP SEMUA SUARA GADIS =====
// Walau Boss panggil speak kat file lain pun, ni akan tangkap.
(function(){
  if(window._telingaSudahKunci) return;
  window._telingaSudahKunci = true;

  let speakAsal = window.speechSynthesis.speak.bind(window.speechSynthesis);
  window.speechSynthesis.speak = function(u){
    teksTerakhirGadis = (u.text || "").toLowerCase().trim();
    lagiNgomong = true;

    // SIMPAN APA GADIS CAKAP
    simpanIngatan('Gadis', u.text || "");

    let bendera = document.getElementById("bendera");
    if(bendera) bendera.style.display = "block";
    let status = document.getElementById("status");
    if(status){ status.textContent = "🔇 Gadis tengah cakap... Mic diam"; status.className = "mic-mati"; }

    console.log("🔇 GADIS MULA CAKAP, MIC DIAM:", teksTerakhirGadis);

    try{ if(recognition) recognition.stop(); }catch(e){}

    let onendAsal = u.onend;
    let onerrorAsal = u.onerror;

    u.onend = function(e){
      waktuGadisHabis = Date.now();
      // Tunggu 1200ms bagi gema loudspeaker habis kat HP
      setTimeout(()=>{
        lagiNgomong = false;
        if(bendera) bendera.style.display = "none";
        console.log("🔊 GADIS HABIS, MIC BOLEH DENGAR BALIK");
        if(micMahuJalan) mulaTelingaHP();
      }, 1200);
      if(onendAsal) onendAsal(e);
    };
    u.onerror = function(e){
      lagiNgomong = false;
      if(bendera) bendera.style.display = "none";
      if(onerrorAsal) onerrorAsal(e);
    };
    speakAsal(u);
  };
})();

// Fungsi untuk Gadis cakap - panggil dari file lain pun boleh
function gadisCakap(teks){
  window.speechSynthesis.cancel();
  let u = new SpeechSynthesisUtterance(teks);
  u.lang = "id-ID";
  u.rate = 1;
  u.pitch = 1.1;
  window.speechSynthesis.speak(u);
}

// ===== BUAT TELINGA =====
function buatTelinga(){
  let SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR){
    alert("Buka pakai Google Chrome Boss, browser ni tak support mic auto.");
    return null;
  }
  let r = new SR();
  r.lang = "id-ID";
  r.continuous = true;
  r.interimResults = false;

  r.onstart = function(){
    telingaJalan = true;
    sedangMula = false;
    let s = document.getElementById("status");
    if(s){ s.textContent = "🟢 Auto dengar... Cakap je Boss"; s.className = "mic-hidup"; }
    let b = document.getElementById("btnMic");
    if(b){ b.textContent = "🟢 AUTO"; b.classList.remove("off"); }
  };

  r.onend = function(){
    telingaJalan = false;
    sedangMula = false;
    if(micMahuJalan && !lagiNgomong){
      setTimeout(()=>{ mulaTelingaHP(); }, 300);
    }
  };

  r.onerror = function(e){
    sedangMula = false;
    telingaJalan = false;
    if(e.error === "not-allowed"){
      alert("Mic kena block! Pergi Chrome > Settings > Site Settings > Microphone > Allow");
      micMahuJalan = false;
    }
  };

  r.onresult = function(event){
    // ===== 3 PENAPIS ANTI-GEMA =====

    // PENAPIS 1 - BENDERA
    if(lagiNgomong) return;

    // PENAPIS 2 - MASA - Baru 1.5 saat lepas Gadis habis, masih gema
    if(Date.now() - waktuGadisHabis < 1500) return;

    let teks = event.results[event.results.length - 1][0].transcript.trim();
    if(!teks) return;

    // PENAPIS 3 - TEKS SAMA - Kalau sama dengan apa Gadis baru cakap, BUANG!
    let bersihDengar = teks.toLowerCase().trim();
    let bersihGadis = teksTerakhirGadis;

    if(bersihGadis && bersihDengar.length > 3){
      if(bersihGadis.includes(bersihDengar) || bersihDengar.includes(bersihGadis)){
        console.log("🗑️ BUANG SUARA SENDIRI:", teks);
        return;
      }
      let kataGadis = bersihGadis.split(" ");
      let sama = 0;
      kataGadis.forEach(k => { if(k.length > 3 && bersihDengar.includes(k)) sama++; });
      if(kataGadis.length > 0 && sama / kataGadis.length > 0.6){
        console.log("🗑️ BUANG GEMA:", teks);
        return;
      }
    }

    console.log("Dengar Betul:", teks);

    let bersih = teks.toLowerCase().replace(/[.,!?;:\s]+$/g, "").trim();
    if(bersih === "terima kasih") return;

    // SIMPAN APA BOSS CAKAP
    simpanIngatan('Boss', teks);

    // Hantar ke input Boss - Sesuaikan ID Boss kalau lain
    let input = document.getElementById("cari");
    if(input) input.value = teks;

    // Panggil function kirim Boss yang ada kat file lain
    if(typeof kirim === "function") kirim();
    else if(typeof kirimPesan === "function") kirimPesan();
    else if(typeof sendMessage === "function") sendMessage();
  };

  return r;
}

function mulaTelingaHP(){
  if(telingaJalan || sedangMula) return; // Anti "already started"
  if(!recognition) recognition = buatTelinga();
  if(!recognition) return;
  sedangMula = true;
  try{ recognition.start(); }catch(e){
    sedangMula = false;
    if(e.name !== "InvalidStateError") console.log(e);
  }
}

function toggleMic(){
  if(micMahuJalan){
    micMahuJalan = false;
    try{ recognition.stop(); }catch(e){}
    let b = document.getElementById("btnMic");
    if(b){ b.textContent = "🎤 AUTO"; b.classList.add("off"); }
    let s = document.getElementById("status");
    if(s){ s.textContent = "Mic mati"; s.className = ""; }
  } else {
    micMahuJalan = true;
    mulaTelingaHP();
  }
}
