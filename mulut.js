// MULUT - Yang ngomong aja, tak fikir apa-apa
function bicara(teks){
  if(!("speechSynthesis" in window)) return;
  teks = String(teks || "").replace(/\bWA Kak[^\n]*/gi, "").replace(/\bWA\b[^\n]*/gi, "").replace(/\bTelpon[^\n]*/gi, "").replace(/\bTelepon[^\n]*/gi, "").replace(/https?:\/\/wa\.me\/\S+/gi, "").replace(/\+62[\d\s\-()]+/g, "").replace(/\b08\d{8,13}\b/g, "").replace(/\s+/g, " ").trim();
  if(!teks) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(teks);
  u.lang = "id-ID"; u.rate = 1.05;
  window.speechSynthesis.speak(u);
}
window.tesSuara = function(){ bicara("Halo Bos, ini suara Mavix, udah bisa ya Bos"); }