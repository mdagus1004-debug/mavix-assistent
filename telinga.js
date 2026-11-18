// ============================================
// telinga.js - MAVIX - 3 PENAPIS ANTI-GEMA - FIX HP
// ============================================

let recognition = null;
let telingaJalan = false;
let micMahuJalan = false;
let sedangMula = false;

// 3 PENAPIS
let lagiNgomong = false;
let teksTerakhirGadis = "";
let waktuGadisHabis = 0;
let timerMulaBalik = null;

// ===== SATU TEMPAT JE UNTUK START BALIK - JANGAN BEREBUT =====
function cubaMulaBalik(lambat){
  if(!micMahuJalan) return;
  if(timerMulaBalik) clearTimeout(timerMulaBalik);
  timerMulaBalik = setTimeout(()=>{
    timerMulaBalik = null;
    if(lagiNgomong) return;
    mulaTelingaHP();
  }, lambat || 500);
}

// ===== KUNCI MATI - TANGKAP SEMUA SUARA GADIS =====
(function(){
  if(window._telingaSudahKunci) return;
  window._telingaSudahKunci = true;

  let speakAsal = window.speechSynthesis.speak.bind(window.speechSynthesis);
  window.speechSynthesis.speak = function(u){
    teksTerakhirGadis = (u.text || "").toLowerCase().trim();
    lagiNgomong = true;

    let bendera = document.getElementById("bendera");
    if(bendera) bendera.style.display = "block";
    let status = document.getElementById("status");
    if(status){ status.textContent = "🔇 Gadis tengah cakap... Mic diam"; status.className = "mic-mati"; }

    console.log("🔇 GADIS MULA CAKAP, MIC DIAM:", teksTerakhirGadis);

    try{ if(recognition) recognition.stop(); }catch(e){}

    let onendAsal = u.onend;
    let onerrorAsal = u.onerror;

    let habisCakap = function(e){
      waktuGadisHabis = Date.now();
      // Tunggu 1200ms bagi gema loudspeaker habis kat HP
      setTimeout(()=>{
        lagiNgomong = false;
        if(bendera) bendera.style.display = "none";
        console.log("🔊 GADIS HABIS, MIC BOLEH DENGAR BALIK");
        cubaMulaBalik(300);
      }, 1200);
    };

    u.onend = function(e){
      habisCakap(e);
      if(onendAsal) onendAsal(e);
    };
    u.onerror = function(e){
      lagiNgomong = false;
      if(bendera) bendera.style.display = "none";
      cubaMulaBalik(300);
      if(onerrorAsal) onerrorAsal(e);
    };
    // Safety: kalau onend tak pernah jalan kat HP, paksa buka balik lepas 8 saat
    setTimeout(()=>{
      if(lagiNgomong && micMahuJalan){
        console.log("⚠️ Paksa buka mic balik - onend tak jalan");
        lagiNgomong = false;
        if(bendera) bendera.style.display = "none";
        cubaMulaBalik(100);
      }
    }, 8000);
    speakAsal(u);
  };
})();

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
    // Kalau gadis tengah cakap, jangan start lagi. Tunggu habisCakap yang startkan.
    if(micMahuJalan && !lagiNgomong){
      cubaMulaBalik(500);
    }
  };

  r.onerror = function(e){
    sedangMula = false;
    telingaJalan = false;
    console.log("Mic error:", e.error);
    if(e.error === "not-allowed"){
      alert("Mic kena block! Pergi Chrome > Settings > Site Settings > Microphone > Allow");
      micMahuJalan = false;
      return;
    }
    // YANG NI PENTING - DULU TAK ADA, TU YANG MIC MATI TERUS
    // no-speech, audio-capture, network - semua start balik
    if(micMahuJalan && !lagiNgomong){
      cubaMulaBalik(800);
    }
  };

  r.onresult = function(event){
    // ===== 3 PENAPIS ANTI-GEMA =====
    if(lagiNgomong) return;
    if(Date.now() - waktuGadisHabis < 1500) return;

    let teks = event.results[event.results.length - 1][0].transcript.trim();
    if(!teks) return;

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

    let input = document.getElementById("cari");
    if(input) input.value = teks;

    if(typeof kirim === "function") kirim();
    else if(typeof kirimPesan === "function") kirimPesan();
    else if(typeof sendMessage === "function") sendMessage();
  };

  return r;
}

function mulaTelingaHP(){
  if(telingaJalan || sedangMula) return;
  if(!recognition) recognition = buatTelinga();
  if(!recognition) return;
  sedangMula = true;
  try{ recognition.start(); }catch(e){
    sedangMula = false;
    if(e.name !== "InvalidStateError") console.log(e);
    // Kalau start gagal, cuba lagi sekali lepas 800ms
    if(micMahuJalan) cubaMulaBalik(800);
  }
}

function toggleMic(){
  if(micMahuJalan){
    micMahuJalan = false;
    if(timerMulaBalik) clearTimeout(timerMulaBalik);
    try{ if(recognition) recognition.stop(); }catch(e){}
    let b = document.getElementById("btnMic");
    if(b){ b.textContent = "🎤 AUTO"; b.classList.add("off"); }
    let s = document.getElementById("status");
    if(s){ s.textContent = "Mic mati"; s.className = ""; }
  } else {
    micMahuJalan = true;
    mulaTelingaHP();
  }
}
