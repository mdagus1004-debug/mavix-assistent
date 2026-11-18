// TELINGA HP - Pakai telinga HP sendiri, macam hari tu. Auto dengar.
let recognition = null;
let telingaJalan = false;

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
    document.getElementById("btnMic").textContent = "🟢 AUTO";
    document.getElementById("btnMic").classList.add("on");
    document.getElementById("status").innerText = "Auto dengar... ngomong aja Bos.";
  };

  r.onresult = function(event){
    let teks = event.results[0][0].transcript.trim();
    console.log("Dengar:", teks);
    if(!teks) return;
    let rendah = teks.toLowerCase();
    // Buang sampah HP suka tulis sendiri
    if(rendah === "terima kasih" || rendah === "terima kasih." ) return;
    document.getElementById("cari").value = teks;
    // Kasih ke OTAK
    kirim();
  };

  r.onerror = function(e){
    console.log("Telinga error:", e.error);
    // Kalau user tak ngomong lama, dia error no-speech, biar je, start balik
    if(e.error === "not-allowed"){
      document.getElementById("status").innerText = "Mic kena Block Bos, tekan gembok atas -> Allow Mic.";
      telingaJalan = false;
      document.getElementById("btnMic").textContent = "🎤";
      document.getElementById("btnMic").classList.remove("on");
    }
  };

  r.onend = function(){
    // INI KUNCINYA AUTO - Habis dengar, start balik sendiri
    if(telingaJalan){
      setTimeout(()=>{ try{ r.start(); }catch(e){} }, 300);
    }
  };

  return r;
}

function mulaTelingaHP(){
  if(telingaJalan) return;
  if(!recognition) recognition = buatTelingaHP();
  if(!recognition) return;
  telingaJalan = true;
  try{ recognition.start(); }catch(e){}
}

function toggleMic(){
  if(telingaJalan){
    telingaJalan = false;
    try{ recognition.stop(); }catch(e){}
    document.getElementById("btnMic").textContent = "🎤";
    document.getElementById("btnMic").classList.remove("on");
    document.getElementById("status").innerText = "Siap Bos...";
  } else {
    mulaTelingaHP();
  }
}

// Auto jalan bila buka Mavix, macam hari tu
window.addEventListener("load", ()=>{
  setTimeout(mulaTelingaHP, 1000);
});
