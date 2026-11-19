// otak.js - BARU BOS, TANPA SUPABASE, JADWAL SIMPAN DALAM HP SAJA
var GROQ_PROXY = "https://mavix-groq.mdagus1004.workers.dev";
var GROQ_MODEL = "openai/gpt-oss-120b";
var semuaData = [];
var nungguKonfirmasiHapus = false;

// === LOAD JADWAL DARI HP BOS SAJA ===
function loadJadwal(){
  try{
    semuaData = JSON.parse(localStorage.getItem('jadwalBos') || '[]');
    if(!Array.isArray(semuaData)) semuaData = [];
  }catch(e){ semuaData = []; }
}
function simpanJadwal(){
  try{ localStorage.setItem('jadwalBos', JSON.stringify(semuaData)); }catch(e){}
}
loadJadwal();

function setMavixState(state, teks){
  var orb = document.getElementById("orb");
  var s = document.getElementById("status");
  if(orb) orb.className = "orb " + state;
  if(s && teks) s.innerText = teks;
}
function ngomongGadis(teks){ if(window.bicara) window.bicara(teks); }
function tanggalLokal(d){
  var y = d.getFullYear();
  var m = String(d.getMonth()+1).padStart(2,"0");
  var day = String(d.getDate()).padStart(2,"0");
  return y + "-" + m + "-" + day;
}
function formatIndo(tgl){
  try{
    var p = tgl.split("-");
    var namaBulan = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
    return parseInt(p[2]) + " " + namaBulan[parseInt(p[1])-1] + " " + p[0];
  }catch(e){ return tgl; }
}

// === TAMBAH JADWAL BARU - CAKAP SAJA BOS ===
// Contoh Bos cakap: "Tambah jadwal ketemu Budi besok jam 2"
// Dia akan simpan sendiri Bos
function tambahJadwalDariTeks(k, kataAsal){
  // Cari nama: lepas "ketemu" / "dengan" / "jadwal"
  var nama = "";
  var mNama = k.match(/(?:ketemu|dengan|jadwal)\s+([a-z ]+)/);
  if(mNama) nama = mNama[1].trim();
  if(!nama) return false;
  var parsed = parseTanggal(k);
  var tgl = parsed ? parsed.tgl : tanggalLokal(new Date());
  // Cari jam: "jam 2", "jam 14", "jam 2 siang"
  var jam = "-";
  var mJam = k.match(/jam\s+(\d{1,2})(?:[:.](\d{2}))?\s*(siang|sore|malam|pagi)?/);
  if(mJam){
    var j = parseInt(mJam[1]);
    if(mJam[3] === "siang" || mJam[3] === "sore" || mJam[3] === "malam"){
      if(j < 12) j = j + 12;
    }
    jam = String(j).padStart(2,"0") + ":" + (mJam[2] || "00");
  }
  var baru = { id: Date.now(), nama: nama, tanggal: tgl, jam: jam };
  semuaData.push(baru);
  simpanJadwal();
  updateBesokDanPengingat();
  return baru;
}

function simpanKeIngatan(siapa, omongan){
  if(window.simpanIngatan) window.simpanIngatan(siapa, omongan);
}

async function tanyaGroqAI(pertanyaan){
  setMavixState("thinking", "Mavix lagi mikir...");
  try{
    var ringkasan = "";
    var tanya = pertanyaan.toLowerCase();
    if(tanya.indexOf("jadwal") !== -1 || tanya.indexOf("hari ini") !== -1 || tanya.indexOf("besok") !== -1){
      ringkasan = semuaData.slice(0,20).map(function(j){ return "- " + j.nama + " tanggal " + j.tanggal + " jam " + (j.jam || "-"); }).join("\n");
    }
    var ingatanLama = [];
    try{ ingatanLama = JSON.parse(localStorage.getItem('ingatanGadis') || '[]'); }catch(e){ ingatanLama = []; }
    var potong = ingatanLama.slice(-20);
    var riwayat = potong.map(function(r){ return { role: r.siapa === 'Bos' ? 'user' : 'assistant', content: String(r.omongan).replace(/<[^>]*>/g, "") }; });
    var perintahTxt = "";
    try{
      var pBos = JSON.parse(localStorage.getItem('perintahBos') || '[]');
      if(pBos.length > 0) perintahTxt = "\n\nPERINTAH DARI BOS YANG WAJIB KAMU IKUTI:\n" + pBos.map(function(p,i){ return (i+1)+". "+p.perintah; }).join("\n");
    }catch(e){}
    var systemTxt = "Kamu adalah Mavix, asisten Bos yang ramah, pakai Bahasa Indonesia, panggil user 'Bos'. Kamu INGAT semua obrolan sebelumnya. Kalau Bos pernah bilang tanggal lahir, nama, kerja, dll, kamu pakai info itu untuk jawab dan hitung. Contoh: kalau Bos bilang lahir 1990 dan tanya umur, kamu hitung 2026 - 1990. Jangan bilang tidak tahu kalau info sudah ada di riwayat." + perintahTxt + "\nJadwal sekarang:\n" + ringkasan;
    var semuaPesan = [{ role: "system", content: systemTxt }].concat(riwayat).concat([{ role: "user", content: pertanyaan }]);
    var res = await fetch(GROQ_PROXY, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: GROQ_MODEL, messages: semuaPesan, temperature: 0.7, max_tokens: 800 })
    });
    var data = await res.json();
    if(data.error) { setMavixState("idle", "Siap Bos..."); return "Waduh Bos, AI-nya eror: " + data.error.message; }
    return data.choices[0].message.content;
  }catch(e){ setMavixState("idle", "Siap Bos..."); return "Waduh Bos, nggak bisa nyambung ke AI: " + e.message; }
}

function parseTanggal(k){
  var blnMap = {januari:"01",februari:"02",maret:"03",april:"04",mei:"05",juni:"06",juli:"07",agustus:"08",september:"09",oktober:"10",november:"11",desember:"12",jan:"01",feb:"02",mar:"03",apr:"04",jun:"06",jul:"07",agu:"08",sep:"09",okt:"10",nov:"11",des:"12"};
  var m = k.match(/(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|jan|feb|mar|apr|jun|jul|agu|sep|okt|nov|des)/);
  if(m){ var thn = new Date().getFullYear(); var mthn = k.match(/20\d{2}/); if(mthn) thn = parseInt(mthn[0]); var tgl = thn + "-" + blnMap[m[2]] + "-" + String(m[1]).padStart(2,"0"); return {tgl:tgl, label:formatIndo(tgl)}; }
  var m2 = k.match(/tanggal\s+(\d{1,2})/);
  if(m2){ var d = new Date(); var tgl2 = d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(m2[1]).padStart(2,"0"); return {tgl:tgl2, label:formatIndo(tgl2)}; }
  if(k.indexOf("lusa") !== -1){ var dl = new Date(); dl.setDate(dl.getDate()+2); var tgll = tanggalLokal(dl); return {tgl:tgll, label:"lusa, "+formatIndo(tgll)}; }
  if(k.indexOf("besok") !== -1){ var d2=new Date(); d2.setDate(d2.getDate()+1); var tglb=tanggalLokal(d2); return {tgl:tglb, label:"besok, "+formatIndo(tglb)}; }
  if(k.indexOf("hari ini")!==-1 || k.indexOf("sekarang")!==-1){ var d3 = new Date(); var tgl3 = tanggalLokal(d3); return {tgl:tgl3, label:"hari ini, "+formatIndo(tgl3)}; }
  if(k.indexOf("kemarin")!==-1 || k.indexOf("semalam")!==-1){ var d4=new Date(); d4.setDate(d4.getDate()-1); var tgl4=tanggalLokal(d4); return {tgl:tgl4, label:"kemarin, "+formatIndo(tgl4)}; }
  var m3 = k.match(/(\d{1,2})/);
  if(m3 && k.indexOf("tanggal")!==-1) return {tglDoang:String(m3[1]).padStart(2,"0"), label:"tanggal "+m3[1]};
  return null;
}
function tambahChat(teks, siapa){
  var chat = document.getElementById("chat");
  if(!chat) return;
  var div = document.createElement("div");
  div.className = "bubble " + (siapa === "me" ? "me" : "bot");
  div.innerHTML = teks;
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
}
function kartu(j){
  return "<div class='kartu'>📌 <b>" + (j.nama||"") + "</b><br>📅 " + (j.tanggal||"") + " jam " + (j.jam||"-") + "</div>";
}
function tampilList(list, judul){
  if(!list || list.length===0) return judul + "Kosong Bos.";
  return judul + list.map(function(j){ return kartu(j); }).join("");
}

window.kirim = async function(){
  var input = document.getElementById("cari");
  var kata = input.value.trim(); if(!kata) return;
  setMavixState("listening", "Mavix dengerin Bos...");
  tambahChat(kata, "me"); input.value = "";
  if(!window._dariTelinga){ simpanKeIngatan('Bos', kata); }
  window._dariTelinga = false;
  var k = kata.toLowerCase();

  // HAPUS SEMUA - SEKARANG HAPUS DALAM HP SAJA BOS, TAK PAYAH SUPABASE
  if(nungguKonfirmasiHapus){
    if(k.indexOf("ya hapus")!==-1 || k.indexOf("iya hapus")!==-1 || k.indexOf("yakin hapus")!==-1){
      semuaData = []; simpanJadwal(); nungguKonfirmasiHapus = false;
      updateBesokDanPengingat();
      tambahChat("✅ Udah bersih Bos, semua jadwal udah aku hapus.", "bot"); setMavixState("idle", "Siap Bos..."); return;
    } else { nungguKonfirmasiHapus = false; tambahChat("Oke Bos, batal ya, nggak jadi dihapus. Aman.", "bot"); setMavixState("idle", "Siap Bos..."); return; }
  }
  if(k.indexOf("hapus semua")!==-1 || k.indexOf("hapus yang ada")!==-1){
    nungguKonfirmasiHapus = true;
    tambahChat("⚠️ <b>Yakin Bos mau hapus semua?</b><br>Ini ada <b>"+semuaData.length+" jadwal</b> loh.<br><br>Ngomong <b>\"YA HAPUS\"</b> kalau yakin, atau <b>\"NGGAK JADI\"</b> kalau batal.", "bot"); setMavixState("idle", "Siap Bos..."); return;
  }

  // TAMBAH JADWAL - BARU BOS, GANTI SUPABASE
  if(k.indexOf("tambah jadwal")!==-1 || k.indexOf("tambahin jadwal")!==-1 || k.indexOf("buat jadwal")!==-1){
    var baru = tambahJadwalDariTeks(k, kata);
    if(baru){
      var jBaru = "Siap Bos, udah aku simpan. <b>" + baru.nama + "</b> tanggal <b>" + formatIndo(baru.tanggal) + "</b> jam <b>" + baru.jam + "</b>.";
      tambahChat(jBaru, "bot"); simpanKeIngatan('Gadis', jBaru); ngomongGadis("Siap Bos, udah aku simpan. " + baru.nama + " tanggal " + formatIndo(baru.tanggal) + " jam " + baru.jam); return;
    }
  }

  if(k.indexOf("halo")!==-1 || k.indexOf("hai")!==-1 || k==="hi"){ var j1="Halo juga Bos! Mau cek jadwal apa nih?"; tambahChat(j1, "bot"); simpanKeIngatan('Gadis', j1); ngomongGadis(j1); return; }
  if(k.indexOf("makasih")!==-1 || k.indexOf("thanks")!==-1){ var j2="Siap Bos, sama-sama!"; tambahChat(j2, "bot"); simpanKeIngatan('Gadis', j2); ngomongGadis(j2); return; }
  if(k.indexOf("berapa")!==-1 && (k.indexOf("jadwal")!==-1 || k.indexOf("ada")!==-1)){ var j3="Total ada <b>"+semuaData.length+" jadwal</b> di HP Bos."; tambahChat(j3, "bot"); simpanKeIngatan('Gadis', j3); ngomongGadis(j3); return; }
  var parsed = parseTanggal(k);
  if(parsed){
    var hasil = [];
    if(parsed.tgl) hasil = semuaData.filter(function(j){ return (j.tanggal||"").indexOf(parsed.tgl)===0; });
    else if(parsed.tglDoang) hasil = semuaData.filter(function(j){ return (j.tanggal||"").split("-")[2]===parsed.tglDoang; });
    if(hasil.length>0){ var j4=tampilList(hasil, "Nih Bos, buat <b>"+parsed.label+"</b> ada <b>"+hasil.length+" jadwal</b>:<br>"); tambahChat(j4, "bot"); simpanKeIngatan('Gadis', j4); ngomongGadis(j4.replace(/<[^>]*>/g, "")); return; }
    else { var j5="Wah, buat <b>"+parsed.label+"</b> kayaknya kosong Bos."; tambahChat(j5, "bot"); simpanKeIngatan('Gadis', j5); ngomongGadis(j5.replace(/<[^>]*>/g, "")); return; }
  }
  var best = semuaData.filter(function(j){ return (j.nama||"").toLowerCase().indexOf(k)!==-1; });
  if(best.length > 0){
    var j6="Ketemu nih Bos!<br>"+best.map(function(j){ return kartu(j); }).join(""); tambahChat(j6, "bot"); simpanKeIngatan('Gadis', j6); ngomongGadis("Ketemu nih Bos, " + best[0].nama); return;
  }
  if(k.indexOf("semua")!==-1 || k.indexOf("tampilin")!==-1 || k.indexOf("list")!==-1 || k.indexOf("jadwal")!==-1){ var j7=tampilList(semuaData, "Ini semua jadwal Bos, total <b>"+semuaData.length+"</b>:<br>"); tambahChat(j7, "bot"); simpanKeIngatan('Gadis', j7); ngomongGadis("Ini semua jadwal Bos, total " + semuaData.length); return; }
  tambahChat("Sebentar Bos, aku tanya AI pintar dulu ya...", "bot");
  var jawabanAI = await tanyaGroqAI(kata);
  tambahChat(jawabanAI, "bot");
  simpanKeIngatan('Gadis', jawabanAI);
  ngomongGadis(jawabanAI);
};

function updateBesokDanPengingat(){
  var besok = new Date(); besok.setDate(besok.getDate() + 1);
  var tglBesok = tanggalLokal(besok);
  var data = semuaData.filter(function(j){ return (j.tanggal||"") === tglBesok; });
  var box = document.getElementById('besokBox');
  if(!box) return;
  if(!data || data.length === 0){ box.innerHTML = "📅 <b>BESOK (" + formatIndo(tglBesok) + "):</b> Kosong Bos."; return; }
  var list = data.map(function(d){
    return "• " + (d.nama||'Klien') + " jam " + (d.jam||'-');
  }).join('<br>');
  box.innerHTML = "📋 <b>BESOK (" + tglBesok + "): " + data.length + " Klien</b><br>" + list;
}
document.addEventListener("DOMContentLoaded", function(){
  loadJadwal();
  updateBesokDanPengingat();
});
