// telinga.js - BARU BOS
var recognition = null;
var telingaJalan = false;
var micMauJalan = false;
var sedangMulai = false;
var gadisLagiNgomong = false;
var teksTerakhirGadis = "";
var waktuGadisSelesai = 0;

var ingatan = [];
try { ingatan = JSON.parse(localStorage.getItem('ingatanGadis') || '[]'); } catch(e) { ingatan = []; }

function simpanIngatan(siapa, omongan){
  if(!omongan) return;
  var terakhir = ingatan[ingatan.length - 1];
  if(terakhir && terakhir.omongan === omongan && terakhir.siapa === siapa) return;
  ingatan.push({ siapa: siapa, omongan: omongan, waktu: Date.now() });
  if(ingatan.length > 200) ingatan.shift();
  try { localStorage.setItem('ingatanGadis', JSON.stringify(ingatan)); } catch(e) {}
}
window.simpanIngatan = simpanIngatan;

var perintahBos = [];
try { perintahBos = JSON.parse(localStorage.getItem('perintahBos') || '[]'); } catch(e) { perintahBos = []; }

function simpanPerintah(perintah){
  perintahBos.push({ perintah: perintah, waktu: Date.now() });
  if(perintahBos.length > 50) perintahBos.shift();
  try { localStorage.setItem('perintahBos', JSON.stringify(perintahBos)); } catch(e) {}
}
window.simpanPerintah = simpanPerintah;

function buatKonteksPerintah(){
  if(perintahBos.length === 0) return "";
  var daftar = perintahBos.map(function(p,i){ return (i+1) + ". " + p.perintah; }).join("\n");
  return "PERINTAH DARI BOS YANG WAJIB KAMU IKUTI:\n" + daftar;
}
window.dapatKonteksGadis = buatKonteksPerintah;

window.setGadisNgomong = function(ngomong, teksGadis){
  gadisLagiNgomong = ngomong;
  if(teksGadis) teksTerakhirGadis = String(teksGadis).toLowerCase().trim();
  var bendera = document.getElementById("bendera");
  var status = document.getElementById("status");
  if(ngomong){
    if(bendera) bendera.style.display = "block";
    if(status){ status.textContent = "Gadis lagi ngomong... Mic diam"; status.className = "mic-mati"; }
    try { if(recognition) recognition.stop(); } catch(e) {}
  } else {
    waktuGadisSelesai = Date.now();
    if(bendera) bendera.style.display = "none";
    setTimeout(function(){ if(micMauJalan) mulaiTelingaHP(); }, 1200);
  }
};

function cekPerintah(teks){
  var t = teks.toLowerCase();
  if(t.indexOf("ingat ya") !== -1 || t.indexOf("simpan perintah") !== -1 || t.indexOf("jangan lupa") !== -1 || t.indexOf("mulai sekarang") !== -1 || t.indexOf("tolong ingat") !== -1){
    simpanPerintah(teks);
    setTimeout(function(){
      if(window.bicara) window.bicara("Oke Bos, sudah disimpan. Gadis ingat kok.");
    }, 500);
    return true;
  }
  return false;
}

function gadisNgomong(teks){ if(window.bicara) window.bicara(teks); }
function gadisCakap(teks){ gadisNgomong(teks); }

function buatTelinga(){
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR){ alert("Buka pakai Google Chrome Bos"); return null; }
  var r = new SR();
  r.lang = "id-ID";
  r.continuous = true;
  r.interimResults = false;
  r.onstart = function(){
    telingaJalan = true; sedangMulai = false;
    var s = document.getElementById("status");
    if(s){ s.textContent = "Otomatis dengerin... Ngomong aja Bos"; s.className = "mic-hidup"; }
    var b = document.getElementById("btnMic");
    if(b){ b.textContent = "AUTO"; b.classList.remove("off"); }
  };
  r.onend = function(){
    telingaJalan = false; sedangMulai = false;
    if(micMauJalan && !gadisLagiNgomong){ setTimeout(function(){ mulaiTelingaHP(); }, 300); }
  };
  r.onerror = function(e){
    sedangMulai = false; telingaJalan = false;
    if(e.error === "not-allowed"){ alert("Mic kena blok!"); micMauJalan = false; }
  };
  r.onresult = function(event){
    if(gadisLagiNgomong) return;
    if(Date.now() - waktuGadisSelesai < 1500) return;
    var teks = event.results[event.results.length - 1][0].transcript.trim();
    if(!teks) return;
    var bersihDengar = teks.toLowerCase().trim();
    var bersihGadis = teksTerakhirGadis;
    if(bersihGadis && bersihDengar.length > 3){
      if(bersihGadis.indexOf(bersihDengar) !== -1 || bersihDengar.indexOf(bersihGadis) !== -1) return;
      var kataGadis = bersihGadis.split(" ");
      var sama = 0;
      for(var i=0;i<kataGadis.length;i++){ var k = kataGadis[i]; if(k.length > 3 && bersihDengar.indexOf(k) !== -1) sama++; }
      if(kataGadis.length > 0 && sama / kataGadis.length > 0.6) return;
    }
    var bersih = teks.toLowerCase().replace(/[.,!?;:\s]+$/g, "").trim();
    if(bersih === "terima kasih") return;
    simpanIngatan('Bos', teks);
    if(cekPerintah(teks)) return;
    var input = document.getElementById("cari");
    if(input) input.value = teks;
    window._konteksHidden = "";
    if(window.dapatKonteksGadis) window._konteksHidden = window.dapatKonteksGadis();
    window._dariTelinga = true;
    if(typeof kirim === "function") kirim();
    else if(typeof kirimPesan === "function") kirimPesan();
    else if(typeof sendMessage === "function") sendMessage();
  };
  return r;
}

function mulaiTelingaHP(){
  if(telingaJalan || sedangMulai) return;
  if(gadisLagiNgomong) return;
  if(!recognition) recognition = buatTelinga();
  if(!recognition) return;
  sedangMulai = true;
  try { recognition.start(); } catch(e) { sedangMulai = false; }
}

function toggleMic(){
  if(micMauJalan){
    micMauJalan = false;
    try { if(recognition) recognition.stop(); } catch(e) {}
    var b = document.getElementById("btnMic");
    if(b){ b.textContent = "AUTO"; b.classList.add("off"); }
    var s = document.getElementById("status");
    if(s){ s.textContent = "Mic mati"; s.className = ""; }
  } else {
    micMauJalan = true;
    mulaiTelingaHP();
  }
}
