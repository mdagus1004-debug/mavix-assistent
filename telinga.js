// ===== BENDERA OREN - No.2 =====
let recognition = null;
let telingaJalan = false;
let sudahCekSupport = false;
let sedangMula = false;
window.lagiNgomong = false; // TRUE = Gadis tengah cakap, mic DIAM dulu

function buatTelingaHP(){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR){
    document.getElementById("status").innerText = "HP ni tak support telinga auto Bos, pakai Chrome ya.";
    return null;
  }
  const r = new SR();
  r.lang = "id-ID";
  r.continuous = false;
  r.interimResults = false;
  r.maxAlternatives = 1;

  r.onstart = function(){
    sedangMula = false;
    document.getElementById("btnMic").textContent = "🟢 AUTO";
    document.getElementById("btnMic").classList.add("on");
    document.getElementById("status").innerText = "Auto dengar... ngomong aja Bos.";
  };

  r.onresult = function(event){
    // ===== BENDERA OREN - TAPIS LOUDSPEAKER =====
    if(window.lagiNgomong) return; // Gadis tengah cakap, ni suara loudspeaker, BUANG
    let teks = event.results[0][0].transcript.trim();
    console.log("Dengar:", teks);
    if(!teks) return;

    let bersih = teks.toLowerCase().replace(/[.,!?;:\s]+$/g, "").trim();
    if(bersih === "terima kasih") return;

    document.getElementById("cari").value = teks;
    if(typeof kirim === "function") kirim();
  };

  r.onerror = function(e){
    console.log("Telinga error:", e.error);
    sedangMula = false;
    if(e.error === "not-allowed" || e.error === "service-not-allowed"){
      document.getElementById("status").innerText = 
        "Mic kena Block Bos, tekan gembok atas → Allow Mic.";
      telingaJalan = false;
      document.getElementById("btnMic").textContent = "🎤";
      document.getElementById("btnMic").classList.remove("on");
    }
  };

  r.onend = function(){
    sedangMula = false;
    if(telingaJalan){
      setTimeout(()=>{
        if(!telingaJalan) return;
        if(sedangMula) return;
        // ===== BENDERA OREN - JANGAN START MASA GADIS CAKAP =====
        if(window.lagiNgomong) return; // Gadis masih cakap, tunggu habis dulu
        sedangMula = true;
        try{ r.start(); }catch(e){ 
          sedangMula = false;
        }
      }, 300);
    } else {
      document.getElementById("btnMic").textContent = "🎤";
      document.getElementById("btnMic").classList.remove("on");
    }
  };

  return r;
}

function mulaTelingaHP(){
  if(telingaJalan) return;
  if(sedangMula) return;
  if(window.lagiNgomong) return; // Gadis tengah cakap, jangan start
  if(!recognition && !sudahCekSupport){
    sudahCekSupport = true;
    recognition = buatTelingaHP();
  }
  if(!recognition) return;
  telingaJalan = true;
  sedangMula = true;
  try{ recognition.start(); }catch(e){ 
    sedangMula = false;
    console.log("Gagal start:", e);
  }
}

function toggleMic(){
  if(telingaJalan){
    telingaJalan = false;
    sedangMula = false;
    try{ recognition.stop(); }catch(e){}
    document.getElementById("btnMic").textContent = "🎤";
    document.getElementById("btnMic").classList.remove("on");
    document.getElementById("status").innerText = "Siap Bos...";
  } else {
    mulaTelingaHP();
  }
}

// ===== BENDERA OREN - TEMPAT GADIS CAKAP =====
// Boss, kat mana Boss ada speechSynthesis.speak, ganti dengan gadisCakap()
// Contoh: dulu Boss buat speechSynthesis.speak(u), sekarang buat gadisCakap("Halo Bos")
function gadisCakap(teks){
  window.lagiNgomong = true; // Naikkan bendera - Mic DIAM
  try{ if(recognition) recognition.stop(); }catch(e){} // Matikan telinga kejap
  document.getElementById("status").innerText = "Gadis cakap... mic diam dulu.";

  let u = new SpeechSynthesisUtterance(teks);
  u.lang = "id-ID";
  u.onend = function(){
    window.lagiNgomong = false; // Turunkan bendera
    // Lepas 500ms baru hidupkan telinga balik, bagi loudspeaker betul-betul habis
    setTimeout(()=>{
      if(telingaJalan) mulaTelingaHP();
    }, 500);
  };
  u.onerror = function(){
    window.lagiNgomong = false;
    setTimeout(()=>{ if(telingaJalan) mulaTelingaHP(); }, 500);
  };
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

window.addEventListener("load", ()=>{
  document.getElementById("status").innerText = 
    "Tekan 🎤 buat aktifkan auto-dengar Bos.";
});
