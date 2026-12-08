// telinga.js - V20.4 - SEMUA KAYAK PAS DIAM - OUTPUT KE ROUTER.JS
// Cara pakai:
// - MAVIX DIAM: TEKAN DAN TAHAN -> BICARA -> LEPAS -> KIRIM (denger dari 0ms)
// - MAVIX BICARA: SENTUH -> PAUSE + DENGAR dari 0ms. Lepas <150ms = TETEP PAUSE. Lepas >150ms = POTONG + KIRIM
// - MAVIX PAUSE: SENTUH -> DENGAR dari 0ms. Lepas <150ms = LANJUT. Lepas >150ms = POTONG + KIRIM
// UPDATE: + Deteksi "Panggil Verra / Mavix" -> kunci suara via setSuara() di mulut.js
// UPDATE 2: Kalau cuma "Panggil Verra" doang, jawab "Iya Bos, Verra di sini" pakai suara baru
// UPDATE 3 V20.4: + Deteksi "Gantian aja" -> mode gantian via setGantian() di mulut.js
// UPDATE ROUTER: Output telinga HANYA ke window.MAVIX.router.tanya(), tidak ke otak langsung
// Alur: Telinga -> Router (satpam) -> Otak Kecil (offline) / Otak Depan (online)

if (window.__TELINGA_UDAH_LOAD) {
  console.log("telinga.js sudah dimuat, lewati yang kedua");
} else {
window.__TELINGA_UDAH_LOAD = true;

var sedangMendengar = false;
var recognition = null;
var sedangPotong = false;
var sedangLepas = false;
var sedangDitahan = false;
var teksFinal = "";
var teksInterim = "";

var emberFinal = "";
var timerJedaDiam = null;

// V20.3: Baru
var waktuTekan = 0;
var timerNahan = null;
var sedangPause = false;
var baruSajaPause = false; // V20.3: baru aja di-pause di mulaiDengar
var sedangPauseAwal = false; // V20.3: inget posisi awal pas sentuh 0ms

// Kunci anti-double kirim
var terakhirDikirimTeks = "";
var terakhirDikirimWaktu = 0;

window.MAVIX = window.MAVIX || {};
window.MAVIX.terakhirBicara = window.MAVIX.terakhirBicara || 0;
window.MAVIX.teksTerakhirDidengar = window.MAVIX.teksTerakhirDidengar || "";
window.MAVIX.emosiSuaraTerakhir = window.MAVIX.emosiSuaraTerakhir || null;
window.MAVIX.volumeTerakhir = 0;
window.MAVIX.sedangPause = false;
window.MAVIX.panggilanTerakhir = null; // TAMBAH: inget siapa yang baru dipanggil

var audioContextB = null;
var analyserB = null;
var timerCekVolumeB = null;
var streamVolumeB = null;
var hitungPelanB = 0;
var hitungSemangatB = 0;

// ===== UKUR VOLUME UNTUK DETEKSI EMOSI =====
function mulaiUkurVolume(stream){
  try{
    if(audioContextB) return;
    streamVolumeB = stream;
    audioContextB = new (window.AudioContext || window.webkitAudioContext)();
    var source = audioContextB.createMediaStreamSource(stream);
    analyserB = audioContextB.createAnalyser();
    analyserB.fftSize = 256;
    source.connect(analyserB);
    timerCekVolumeB = setInterval(function(){
      if(!analyserB) return;
      var data = new Uint8Array(analyserB.frequencyBinCount);
      analyserB.getByteFrequencyData(data);
      var total = 0;
      for(var v of data) total += v;
      var rata = total / data.length;
      window.MAVIX.volumeTerakhir = rata;
      if(rata > 0 && rata < 15){
        hitungPelanB++;
        hitungSemangatB = 0;
        if(hitungPelanB >= 5) window.MAVIX.emosiSuaraTerakhir = 'sedih';
      } else if(rata > 35){
        hitungSemangatB++;
        hitungPelanB = 0;
        if(hitungSemangatB >= 5) window.MAVIX.emosiSuaraTerakhir = 'senang';
      } else {
        hitungPelanB = 0;
        hitungSemangatB = 0;
      }
    }, 200);
  }catch(e){
    window.MAVIX.emosiSuaraTerakhir = null;
  }
}

function matiinUkurVolume(){
  try{ if(timerCekVolumeB) clearTimeout(timerCekVolumeB); }catch(e){}
  timerCekVolumeB = null;
  try{ if(audioContextB) audioContextB.close(); }catch(e){}
  audioContextB = null;
  analyserB = null;
  try{ if(streamVolumeB) streamVolumeB.getTracks().forEach(function(t){ t.stop(); }); }catch(e){}
  streamVolumeB = null;
  hitungPelanB = 0;
  hitungSemangatB = 0;
}

function panggilGantiMukaTelinga(nama){
  try { if (typeof gantiMuka === 'function') gantiMuka(nama); } catch(e) {}
}

// ===== BERSIHKAN TEKS =====
function filterTelinga(teks){
  if(!teks) return "";
  teks = teks.toLowerCase();
  teks = teks.replace(/[,.\?!]+/g, ' ');
  teks = teks.replace(/\s+/g, ' ').trim();
  return teks;
}

// TAMBAH 1: Cek panggilan Verra / Mavix / Gantian -> kunci suara di mulut.js
function cekPanggilan(teks){
  if(!teks) return "";
  var t = " " + filterTelinga(teks) + " ";
  window.MAVIX.panggilanTerakhir = null;

  // V20.4: Gantian dulu, biar "gantian aja panggil verra" gak kelewat
  if(t.includes(" gantian aja ") || t.includes(" gantian ") || t.includes(" ganti gantian ") || t.includes(" ganti ganti ") || t.includes(" gantian ya ") || t.includes(" ganti gantian ya ")){
    try { if (typeof setGantian === 'function') setGantian();
    else if (window.MAVIX && typeof window.MAVIX.setGantian === 'function') window.MAVIX.setGantian(); } catch(e) {}
    window.MAVIX.panggilanTerakhir = 'gantian';
    console.log("TELINGA: Gantian aja -> mode gantian");
    t = t.replace(/ ganti gantian ya /g, " ").replace(/ ganti gantian /g, " ").replace(/ gantian aja /g, " ").replace(/ gantian ya /g, " ").replace(/ gantian /g, " ").replace(/ ganti ganti /g, " ");
  }

  // Cek Mavix dulu, biar "panggil mavix" gak ketelen verra kalau keucap bareng
  if(t.includes(" panggil mavix ") || t.includes(" panggil mavis ") || t.includes(" panggil mavik ") || t.includes(" panggil mavi ")){
    try { if (typeof setSuara === 'function') setSuara('mavix');
    else if (window.MAVIX && typeof window.MAVIX.setSuara === 'function') window.MAVIX.setSuara('mavix'); } catch(e) {}
    window.MAVIX.panggilanTerakhir = 'mavix';
    console.log("TELINGA: Panggil Mavix -> kunci suara mavix");
    t = t.replace(/ panggil mavi[xks]? /g, " ").replace(/ panggil mavis /g, " ");
  }
  if(t.includes(" panggil verra ") || t.includes(" panggil vera ") || t.includes(" panggil ferra ")){
    try { if (typeof setSuara === 'function') setSuara('verra');
    else if (window.MAVIX && typeof window.MAVIX.setSuara === 'function') window.MAVIX.setSuara('verra'); } catch(e) {}
    window.MAVIX.panggilanTerakhir = 'verra';
    console.log("TELINGA: Panggil Verra -> kunci suara verra");
    t = t.replace(/ panggil (verra|vera|ferra) /g, " ");
  }
  return filterTelinga(t);
}

// ===== KIRIM HASIL KE ROUTER (SATPAM) - BUKAN LANGSUNG KE OTAK =====
function kirimHasilKeOtak(teksMasuk){
  var teksFinalBersih = filterTelinga(emberFinal);
  var teksInterimBersih = filterTelinga(teksInterim);
  var teks = "";

  if (teksFinalBersih) {
    if (teksInterimBersih && !teksFinalBersih.includes(teksInterimBersih)) {
      teks = filterTelinga(teksFinalBersih + " " + teksInterimBersih);
    } else {
      teks = teksFinalBersih;
    }
  } else {
    teks = filterTelinga(teksMasuk || teksInterimBersih);
  }

  if (!teks) return;

  // Cek panggilan dulu, baru kirim sisa teks ke router
  // "panggil verra ceritain..." -> kunci verra, router terima "ceritain..."
  // "panggil verra" doang -> kunci verra, sisa kosong, jawab langsung pakai suara baru
  // "gantian aja" doang -> mode gantian, jawab langsung
  teks = cekPanggilan(teks);
  if (!teks) {
    var siapa = window.MAVIX.panggilanTerakhir;
    window.MAVIX.panggilanTerakhir = null;
    emberFinal = "";
    teksFinal = "";
    teksInterim = "";
    if (siapa && typeof bicara === 'function') {
      console.log("TELINGA: Cuma panggilan, jawab langsung pakai suara baru:", siapa);
      if (siapa === 'gantian') bicara("Oke Bos, sekarang gantian ya");
      else bicara(siapa === 'verra' ? "Iya Bos, Verra di sini" : "Iya Bos, Mavix di sini");
    } else {
      console.log("TELINGA: Cuma panggilan, suara udah kekunci, gak kirim ke router");
    }
    return;
  }

  var sekarang = Date.now();
  if (teks === terakhirDikirimTeks && (sekarang - terakhirDikirimWaktu) < 2000) {
    console.log("MAVIX tolak double:", teks);
    return;
  }

  terakhirDikirimTeks = teks;
  terakhirDikirimWaktu = sekarang;
  window.MAVIX.teksTerakhirDidengar = teks;
  console.log("MAVIX dengar PENUH:", teks, "emosi:", window.MAVIX.emosiSuaraTerakhir);

  emberFinal = "";
  teksFinal = "";
  teksInterim = "";

  // OUTPUT HANYA KE ROUTER - Router yang putuskan ke Otak Kecil / Otak Depan
  if (window.MAVIX.router && typeof window.MAVIX.router.tanya === 'function') {
    window.MAVIX.router.tanya(teks).catch(function(e){ console.log("telinga -> router error:", e); });
  } else {
    console.log("TELINGA: Router belum siap, teks dibuang:", teks);
  }
}

// ===== V20: PAUSE & LANJUT =====
function pauseBicara() {
  sedangPause = true;
  window.MAVIX.sedangPause = true;
  window.MAVIX.sedangJeda = true;
  try { if (window.MAVIX.audioServer) window.MAVIX.audioServer.pause(); } catch(e) {}
  try { if ('speechSynthesis' in window) window.speechSynthesis.pause(); } catch(e) {}
  panggilGantiMukaTelinga('diam');
  console.log("MAVIX PAUSE - gambar diam, sentuh sekali lagi untuk lanjut");
}

function lanjutBicara() {
  sedangPause = false;
  baruSajaPause = false;
  window.MAVIX.sedangPause = false;
  window.MAVIX.sedangJeda = false;
  try { if (window.MAVIX.audioServer) window.MAVIX.audioServer.play(); } catch(e) {}
  try { if ('speechSynthesis' in window) window.speechSynthesis.resume(); } catch(e) {}
  panggilGantiMukaTelinga('bicara');
  console.log("MAVIX LANJUT cerita dari yang ke-pause");
}

// ===== V20.3: JALUR DENGAR SAMA BUAT SEMUA - DARI 0ms =====
function mulaiDengarBaru(){
  if (sedangMendengar) return;
  if (sedangPotong) return;
  if (sedangLepas) return;
  try {
    sedangMendengar = true;
    sedangDitahan = true;
    emberFinal = "";
    teksFinal = "";
    teksInterim = "";
    panggilGantiMukaTelinga('mikir');
    recognition.start();
    try{
      if(!audioContextB){
        navigator.mediaDevices.getUserMedia({ audio: true }).then(function(stream){
          mulaiUkurVolume(stream);
        }).catch(function(){});
      }
    }catch(e){}
  } catch(e) { sedangMendengar = false; sedangDitahan = false; console.log("mic gagal start:", e.message); }
}

// V20.3: Potong suara MAVIX aja, JANGAN hapus ember. Ember itu omongan BARU kamu dari 0ms.
function potongLangsung(){
  sedangPause = false;
  baruSajaPause = false;
  window.MAVIX.sedangPause = false;
  window.MAVIX.sedangJeda = false;
  try { if (window.MAVIX.audioServer) { window.MAVIX.audioServer.pause(); window.MAVIX.audioServer = null; } } catch(e) {}
  if (typeof stopBicara === 'function') stopBicara();
  try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch(e) {}
  window.MAVIX.sedangNgomong = false;
  window.MAVIX.terakhirBicara = Date.now();
  panggilGantiMukaTelinga('mikir');
}

// ===== MULAI DENGAR - DIPANGGIL SAAT TOMBOL DITEKAN =====
function mulaiDengar() {
  var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) { alert('Browser ini tidak support mic. Pakai Chrome ya.'); return; }
  if (!recognition) {
    recognition = new SpeechRecognition();
    recognition.lang = 'id-ID';
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = function(event) {
      var finalBaru = "";
      var interimBaru = "";
      for (var i = 0; i < event.results.length; i++) {
        var isi = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalBaru += " " + isi;
        } else {
          interimBaru += " " + isi;
        }
      }
      emberFinal = filterTelinga(finalBaru);
      teksInterim = filterTelinga(interimBaru);
      teksFinal = emberFinal;
      console.log("MAVIX dengar - final:", emberFinal, "| interim:", teksInterim);
      panggilGantiMukaTelinga('mikir');
      if (timerJedaDiam) clearTimeout(timerJedaDiam);
      timerJedaDiam = setTimeout(function(){
        console.log("MAVIX diam, masih menunggu tombol dilepas. ember:", emberFinal);
      }, 800);
    };

    recognition.onend = function() {
      if (sedangLepas) return;
      if (sedangDitahan && !sedangPotong) {
        try { recognition.start(); } catch(e) {}
        return;
      }
      sedangMendengar = false;
      matiinUkurVolume();
      if (!window.MAVIX.sedangNgomong && !sedangPause) panggilGantiMukaTelinga('diam');
    };

    recognition.onerror = function(e) {
      console.log("mic error:", e.error);
      if (e.error === 'not-allowed') {
        sedangMendengar = false;
        sedangDitahan = false;
        matiinUkurVolume();
        alert('Mic belum diizinkan, izinkan dulu ya.');
      }
      if (sedangDitahan && !sedangPotong && !sedangLepas && e.error !== 'not-allowed') {
        setTimeout(function(){ try { recognition.start(); } catch(err){} }, 100);
      }
    };
  }

  waktuTekan = Date.now();
  if (timerNahan) clearTimeout(timerNahan);
  timerNahan = null;

  // V20.3: Inget posisi awal
  sedangPauseAwal = sedangPause;
  var lagiNgomongAwal = window.MAVIX.sedangNgomong && !sedangPause;

  // ===== V20.3: KASUS 1 - MAVIX LAGI BICARA & BELUM PAUSE =====
  if (lagiNgomongAwal) {
    pauseBicara();
    baruSajaPause = true;
    sedangDitahan = true;
    mulaiDengarBaru();
    timerNahan = setTimeout(function(){
      if (!sedangDitahan) return;
      if (!baruSajaPause) return;
      console.log("Tahan >150ms saat bicara -> POTONG, mic udah jalan dari 0ms");
      baruSajaPause = false;
      potongLangsung();
    }, 150);
    return;
  }

  // ===== V20.3: KASUS 2 - MAVIX LAGI PAUSE =====
  if (sedangPause) {
    baruSajaPause = false;
    sedangDitahan = true;
    mulaiDengarBaru();
    timerNahan = setTimeout(function(){
      if (!sedangDitahan) return;
      if (!sedangPause) return;
      console.log("Tahan >150ms saat PAUSE -> POTONG, mic udah jalan dari 0ms");
      potongLangsung();
    }, 150);
    return;
  }

  // ===== V20.3: KASUS 3 - MAVIX DIAM =====
  mulaiDengarBaru();
}

// ===== BERHENTI DENGAR - DIPANGGIL SAAT TOMBOL DILEPAS =====
function berhentiDengerin() {
  if (sedangLepas) return;

  var lamaTahan = Date.now() - waktuTekan;
  if (timerNahan) clearTimeout(timerNahan);
  timerNahan = null;

  // ===== V20.3: Lepas <150ms = KLIK, buang omongan, balik ke posisi awal =====
  if (lamaTahan < 150) {
    console.log("Lepas <150ms -> KLIK, buang omongan. Lama tahan:", lamaTahan);
    sedangDitahan = false;
    sedangMendengar = false;
    try { if (recognition) recognition.stop(); } catch(e) {}
    matiinUkurVolume();
    emberFinal = "";
    teksFinal = "";
    teksInterim = "";
    if (sedangPauseAwal) {
      console.log("Klik cepat <150ms saat PAUSE -> LANJUT cerita");
      lanjutBicara();
    } else if (baruSajaPause) {
      console.log("Disentuh <150ms saat bicara -> tetap PAUSE, tidak potong");
      panggilGantiMukaTelinga('diam');
    } else {
      console.log("Lepas <150ms saat diam -> kesenggol, dibuang.");
      panggilGantiMukaTelinga('diam');
    }
    baruSajaPause = false;
    return;
  }

  // ===== V20.3: Lepas >150ms = TAHAN, kirim. Sama buat semua kasus =====
  if (baruSajaPause || sedangPause) {
    console.log("Tahan >150ms -> POTONG dan dengar");
    potongLangsung();
  }
  baruSajaPause = false;

  sedangLepas = true;
  sedangDitahan = false;
  sedangMendengar = false;
  if (timerJedaDiam) clearTimeout(timerJedaDiam);

  setTimeout(function(){
    var teksBuatDikirim = "";
    var finalBersih = filterTelinga(emberFinal);
    var interimBersih = filterTelinga(teksInterim);

    if (finalBersih) {
      if (interimBersih && !finalBersih.includes(interimBersih)) {
        teksBuatDikirim = filterTelinga(finalBersih + " " + interimBersih);
      } else {
        teksBuatDikirim = finalBersih;
      }
    } else {
      teksBuatDikirim = interimBersih;
    }

    try { if (recognition) recognition.stop(); } catch(e) {}
    matiinUkurVolume();
    if (!window.MAVIX.sedangNgomong) panggilGantiMukaTelinga('diam');
    if (teksBuatDikirim) {
      kirimHasilKeOtak(teksBuatDikirim);
    } else {
      console.log("Tidak ada yang dikirim, kamu belum bicara.");
    }
    emberFinal = "";
    teksFinal = "";
    teksInterim = "";
    sedangLepas = false;
  }, 150);
}

// ===== POTONG BICARA =====
function potongBicara(autoDengerinLagi = false) {
  sedangPotong = true;
  sedangMendengar = false;
  sedangLepas = false;
  sedangDitahan = false;
  sedangPause = false;
  baruSajaPause = false;
  window.MAVIX.sedangPause = false;
  emberFinal = "";
  teksFinal = "";
  teksInterim = "";
  try { if (window.MAVIX.audioServer) { window.MAVIX.audioServer.pause(); window.MAVIX.audioServer = null; } } catch(e) {}
  if (typeof stopBicara === 'function') stopBicara();
  try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch(e) {}
  try { if (recognition) recognition.stop(); } catch(e) {}
  matiinUkurVolume();
  window.MAVIX.sedangNgomong = false;
  window.MAVIX.terakhirBicara = Date.now();
  panggilGantiMukaTelinga('diam');
  setTimeout(function() {
    sedangPotong = false;
    if (autoDengerinLagi) mulaiDengar();
  }, 150);
}

window.mulaiDengerin = mulaiDengar;
window.mulaiDengar = mulaiDengar;
window.berhentiDengerin = berhentiDengerin;
window.stopDengerin = berhentiDengerin;
window.MAVIX.mulaiTelinga = mulaiDengar;
window.MAVIX.potongBicara = potongBicara;
window.MAVIX.pauseBicara = pauseBicara;
window.MAVIX.lanjutBicara = lanjutBicara;

}
