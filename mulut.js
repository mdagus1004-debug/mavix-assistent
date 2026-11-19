// mulut.js - SYNA TERUS DALAM MULUT, TANPA CLOUDFLARE
var MODE = "KERJA";
var FISH_KEY = "sk-fish-lbn3ld5Bl7QC-7ISsMJiQBQXRdsHzuJBMWKDr0RnHIc";
var SYNA_ID = "c9809eef636c4251a09b5621adadc8cd";
var audioMulut = null;

function gantiMode(m){
  MODE = m.toUpperCase();
  bicara(MODE === "KERJA" ? "Siap Bos, mode kerja aktif." : "Asik, mode ngobrol aktif Bos.");
}
window.gantiMode = gantiMode;

function cuciTeks(t){ return String(t||"").replace(/\*\*/g,"").replace(/#/g,"").replace(/```/g,"").replace(/\s+/g," ").trim(); }

async function bicara(teks){
  teks = cuciTeks(teks);
  if(!teks) return;
  try{
    var res = await fetch("https://api.fish.audio/v1/tts", {
      method: "POST",
      headers: { "Authorization": "Bearer " + FISH_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ text: teks, reference_id: SYNA_ID, format: "mp3", normalize: true })
    });
    if(!res.ok) throw new Error("Fish error");
    var blob = await res.blob();
    var url = URL.createObjectURL(blob);
    if(audioMulut) try{ audioMulut.pause(); }catch(e){}
    audioMulut = new Audio(url);
    audioMulut.play();
  }catch(e){ console.log("SYNA error", e); }
}
window.bicara = bicara;
window.tesSuara = function(){ bicara("Halo Bos, aku SYNA. Sekarang aku dalam mulut saja Bos, bukan dalam otak Bos."); };
