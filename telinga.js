// ============================================
// telinga.js - MAVIX - 3 FILTER ANTI-GEMA + INGATAN 200 + PERINTAH
// ============================================

let recognition = null;
let telingaJalan = false;
let micMauJalan = false;
let sedangMulai = false;

// 3 FILTER
let lagiNgomong = false; // FILTER 1 - Bendera Oren
let teksTerakhirGadis = ""; // FILTER 3 - Simpan apa yang Gadis omongin
let waktuGadisSelesai = 0; // FILTER 2 - Kapan Gadis selesai ngomong

// ===== INGATAN GADIS - Simpan 200 percakapan terakhir =====
let ingatan = JSON.parse(localStorage.getItem('ingatanGadis') || '[]');

function simpanIngatan(siapa, omongan) {
  if(!omongan) return;
  ingatan.push({ siapa: siapa, omongan: omongan, waktu: Date.now() });
  if (ingatan.length > 200) ingatan.shift(); // Kalau sudah lebih dari 200, buang yang paling lama
  localStorage.setItem('ingatanGadis', JSON.stringify(ingatan));
}

function ambilIngatan() {
  return ingatan.slice(-200);
}

// ===== SIMPAN PERINTAH BOS - Laci Khusus =====
let perintahBos = JSON.parse(localStorage.getItem('perintahBos') || '[]');

function simpanPerintah(perintah) {
  perintahBos.push({ perintah: perintah, waktu: Date.now() });
  if (perintahBos.length > 50) perintahBos.shift(); // Simpan 50 perintah saja
  localStorage.setItem('perintahBos', JSON.stringify(perintahBos));
  console.log("✅ PERINTAH DISIMPAN:", perintah);
}

function ambilPerintah() {
  return perintahBos;
}

function cekPerintah(teks) {
  let t = teks.toLowerCase();
  // Kalau Bos ngomong ada kata ini, dia anggap itu perintah
  if (t.includes("ingat ya") || t.includes("simpan perintah") || t.includes("jangan lupa") || t.includes("mulai sekarang") || t.includes("tolong ingat")) {
    simpanPerintah(teks);
    // Gadis langsung jawab, dia sudah simpan
    setTimeout(() => {
      gadisNgomong("Oke Bos, sudah disimpan. Gadis ingat kok.");
    }, 500);
    return true;
  }
  return false;
}

// ===== KUNCI MATI - TANGKAP SEMUA SUARA GADIS =====
// Walaupun Bos panggil speak di file lain, ini akan menangkapnya.
(function(){
  if(window._telingaSudahKunci) return;
  window._telingaSudahKunci = true;

  let speakAsal = window.speechSynthesis.speak.bind(window.speechSynthesis);
  window.speechSynthesis.speak = function(u){
    teksTerakhirGadis = (u.text || "").toLowerCase().trim();
    lagiNgomong = true;

    // SIMPAN APA YANG GADIS OMONGIN
    simpanIngatan('Gadis', u.text || "");

    let bendera = document.getElementById("bendera");
    if(bendera) bendera.style.display = "block";
    let status = document.getElementById("status");
    if(status){ status.textContent = "🔇 Gadis lagi ngomong... Mic diam"; status.className = "mic-mati"; }

    console.log("🔇 GADIS MULAI NGOMONG, MIC DIAM:", teksTerakhirGadis);

    try{ if(recognition) recognition.stop(); }catch(e){}

    let onendAsal = u.onend;
    let onerrorAsal = u.onerror;

    u.onend = function(e){
      waktuGadisSelesai = Date.now();
      // Tunggu 1200ms supaya gema loudspeaker habis di HP
      setTimeout(()=>{
        lagiNgomong = false;
        if(bendera) bendera.style.display = "none";
        console.log("🔊 GADIS SELESAI, MIC BISA DENGAR LAGI");
        if(micMauJalan) mulaiTelingaHP();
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

// Fungsi untuk Gadis ngomong - bisa dipanggil dari file lain
function gadisNgomong(teks){
  window.speechSynthesis.cancel();
  let u = new SpeechSynthesisUtterance(teks);
  u.lang = "id-ID";
  u.rate = 1;
  u.pitch = 1.1;
  window.speechSynthesis.speak(u);
}

// Biar file lama yang masih panggil gadisCakap tidak error
function gadisCakap(teks){ gadisNgomong(teks); }

// ===== BUAT TELINGA =====
function buatTelinga(){
  let SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR){
    alert("Buka pakai Google Chrome Bos, browser ini tidak support mic otomatis.");
    return null;
  }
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
    if(micMauJalan && !lagiNgomong){
      setTimeout(()=>{ mulaiTelingaHP(); }, 300);
    }
  };

  r.onerror = function(e){
    sedangMulai = false;
    telingaJalan = false;
    if(e.error === "not-allowed"){
      alert("Mic kena blok! Pergi ke Chrome > Setelan > Setelan Situs > Mikrofon > Izinkan");
      micMauJalan = false;
    }
  };

  r.onresult = function(event){
    // ===== 3 FILTER ANTI-GEMA =====

    // FILTER 1 - BENDERA
    if(lagiNgomong) return;

    // FILTER 2 - WAKTU - Baru 1.5 detik setelah Gadis selesai, masih gema
    if(Date.now() - waktuGadisSelesai < 1500) return;

    let teks = event.results[event.results.length - 1][0].transcript.trim();
    if(!teks) return;

    // FILTER 3 - TEKS SAMA - Kalau sama dengan yang baru Gadis omongin, BUANG!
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

    console.log("Dengar Beneran:", teks);

    let bersih = teks.toLowerCase().replace(/[.,!?;:\s]+$/g, "").trim();
    if(bersih === "terima kasih") return;

    // SIMPAN APA YANG BOS OMONGIN
    simpanIngatan('Bos', teks);

    // ===== CEK KALAU ITU PERINTAH =====
    // Kalau perintah, dia simpan + jawab "sudah disimpan", lalu BERHENTI, tidak dikirim ke kirim()
    if(cekPerintah(teks)) return;

    // Kirim ke input Bos - Sesuaikan ID Bos kalau beda
    let input = document.getElementById("cari");
    if(input) input.value = teks;

    // Panggil fungsi kirim Bos yang ada di file lain
    if(typeof kirim === "function") kirim();
    else if(typeof kirimPesan === "function") kirimPesan();
    else if(typeof sendMessage === "function") sendMessage();
  };

  return r;
}

function mulaiTelingaHP(){
  if(telingaJalan || sedangMulai) return; // Anti "already started"
  if(!recognition) recognition = buatTelinga();
  if(!recognition) return;
  sedangMulai = true;
  try{ recognition.start(); }catch(e){
    sedangMulai = false;
    if(e.name !== "InvalidStateError") console.log(e);
  }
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
