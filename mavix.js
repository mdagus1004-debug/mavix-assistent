const SUPABASE_URL = "https://wffrfdbchcduufwaafpm.supabase.co";
const SUPABASE_KEY = "sb_publishable_lqUhFiFqnXZd6rdRFB7r0w_HD6xCJxM";
const GROQ_API_KEY = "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";
const GROQ_MODEL = "openai/gpt-oss-120b";
let semuaData = [];
let nungguKonfirmasiHapus = false;

async function ambilData(){
  try{
    const res = await fetch(SUPABASE_URL + "/rest/v1/jadwal?select=*&order=tanggal.asc", { headers:{ "apikey":SUPABASE_KEY, "Authorization":"Bearer "+SUPABASE_KEY } });
    const data = await res.json();
    semuaData = Array.isArray(data) ? data : [];
  }catch(e){ semuaData = []; }
}
ambilData();
function formatIndo(tgl){
  if(!tgl) return "-";
  const bln = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
  const p = tgl.split("-"); return p[2] + " " + bln[parseInt(p[1])-1] + " " + p[0];
}
function buatLinkWA(nama, nohp){
  let no = String(nohp||"").replace(/[^0-9]/g,"");
  if(no.startsWith("0")){ if(no.startsWith("08")) no = "62" + no.slice(1); else no = "60" + no.slice(1); }
  return "https://wa.me/" + no;
}
function kartu(j){
  let wa = "", call = "";
  let nomor = j.wa || j.nohp || "";
  if(nomor){
    wa = `<a class="btn-wa" href="${buatLinkWA(j.nama, nomor)}" target="_blank">📱 WA ${j.nama}</a>`;
    let no = String(nomor).replace(/[^0-9]/g,"");
    if(no.startsWith("0")){ if(no.startsWith("08")) no = "62"+no.slice(1); else no = "60"+no.slice(1); }
    call = `<a class="btn-call" href="tel:+${no}">📞 Telpon</a>`;
  }
  return `<div class="kartu"><b>${j.nama}</b><br>📅 ${formatIndo(j.tanggal)}<br>🕐 Jam ${j.jam||"-"}<br>📍 ${j.lokasi||"-"}<br>${wa} ${call}</div>`;
}
function tampilList(list, judul){
  if(list.length===0) return "Kosong Bos 😅";
  return judul + list.map(j=>kartu(j)).join("");
}
function formatWA(text){
  return text.replace(/([+0-9][0-9\s\-()]{7,})/g, function(match){
    let n = match.replace(/[^0-9]/g,'');
    if(n.startsWith('0')){ if(n.startsWith('08')) n = '62' + n.slice(1); else n = '60' + n.slice(1); }
    let label = n.startsWith('62') ? '🇮🇩' : '🇲🇾';
    return `<a href="https://wa.me/${n}" target="_blank" style="color:#25D366; font-weight:bold; text-decoration:none;">${match} ${label}</a>`;
  });
}
window.tambahChat = function(teks, siapa){
  const chat = document.getElementById("chat");
  const div = document.createElement("div");
  div.className = "bubble " + siapa;
  if(teks.includes('kartu') || teks.includes('btn-wa') || teks.includes('<div')){ div.innerHTML = teks; }
  else { div.innerHTML = formatWA(teks); }
  chat.prepend(div);
  while(chat.children.length > 12){ chat.removeChild(chat.lastChild); }
  chat.scrollTop = 0;
  if(siapa === "bot"){
    let bersih = teks.replace(/<[^>]*>/g," ").replace(/✅|📋|⚠️|👀|😅|😁|🎉|🙏/g,"");
    bicara(bersih);
  }
  setTimeout(() => { div.style.opacity = "0"; setTimeout(() => { if(div.parentNode) div.remove(); }, 500); }, 180000);
}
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

// ===== OTAK - AUTO WHISPER =====
let autoWhisperJalan = false;
let mediaRecorderWhisper = null;
let audioChunksWhisper = [];
let audioContextMic = null;
let analyserMic = null;
let timerDiam = null;
let lagiProsesWhisper = false;
async function mulaAutoWhisper(){
  if(autoWhisperJalan) return;
  autoWhisperJalan = true;
  document.getElementById("btnMic").textContent = "🟢 AUTO";
  document.getElementById("btnMic").classList.add("on");
  document.getElementById("status").innerText = "Auto dengar... ngomong aja Bos, aku balas sendiri.";
  rakamSatuPusingan();
}
async function rakamSatuPusingan(){
  if(!autoWhisperJalan) return;
  try{
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioContextMic = new (window.AudioContext || window.webkitAudioContext)();
    const source = audioContextMic.createMediaStreamSource(stream);
    analyserMic = audioContextMic.createAnalyser();
    analyserMic.fftSize = 512;
    source.connect(analyserMic);
    audioChunksWhisper = [];
    mediaRecorderWhisper = new MediaRecorder(stream);
    mediaRecorderWhisper.ondataavailable = e => { if(e.data.size > 0) audioChunksWhisper.push(e.data); };
    mediaRecorderWhisper.onstop = () => {
      stream.getTracks().forEach(t => t.stop());
      if(audioContextMic) audioContextMic.close();
      if(audioChunksWhisper.length > 0) kirimKeWhisper();
      else if(autoWhisperJalan) setTimeout(rakamSatuPusingan, 300);
    };
    mediaRecorderWhisper.start();
    cekDiam();
  }catch(e){ document.getElementById("status").innerText = "Mic tak dapat izin Bos, tekan Allow ya."; }
}
function cekDiam(){
  if(!autoWhisperJalan || !mediaRecorderWhisper) return;
  if(mediaRecorderWhisper.state !== "recording") return;
  const data = new Uint8Array(analyserMic.fftSize);
  analyserMic.getByteTimeDomainData(data);
  let kuat = 0;
  for(let i=0;i<data.length;i++){ let v = (data[i]-128)/128; kuat += v*v; }
  kuat = Math.sqrt(kuat/data.length);
  if(kuat > 0.02){
    clearTimeout(timerDiam);
    timerDiam = setTimeout(()=>{ if(mediaRecorderWhisper && mediaRecorderWhisper.state === "recording") mediaRecorderWhisper.stop(); }, 1200);
  }
  if(autoWhisperJalan && mediaRecorderWhisper && mediaRecorderWhisper.state === "recording") requestAnimationFrame(cekDiam);
}
async function kirimKeWhisper(){
  if(lagiProsesWhisper) return;
  lagiProsesWhisper = true;
  const blob = new Blob(audioChunksWhisper, { type: "audio/webm" });
  if(blob.size < 3000){
    lagiProsesWhisper = false;
    if(autoWhisperJalan){ document.getElementById("status").innerText = "Auto dengar... ngomong aja Bos."; setTimeout(rakamSatuPusingan, 300); }
    return;
  }
  const form = new FormData();
  form.append("file", blob, "suara.webm");
  form.append("model", "whisper-large-v3-turbo");
  form.append("language", "id");
  try{
    document.getElementById("status").innerText = "🎧 Sebentar Bos, aku dengerin...";
    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { "Authorization": "Bearer " + GROQ_API_KEY }, body: form });
    const data = await res.json();
    let teks = (data.text || "").trim();
    let rendah = teks.toLowerCase();
    if(!teks || rendah === "terima kasih." || rendah === "terima kasih" || rendah.includes("terima kasih telah menonton")){
      document.getElementById("status").innerText = "Auto dengar... ngomong aja Bos.";
    } else {
      document.getElementById("cari").value = teks;
      kirim();
    }
  }catch(e){ document.getElementById("status").innerText = "Mic error Bos, coba lagi."; }
  lagiProsesWhisper = false;
  if(autoWhisperJalan){ document.getElementById("status").innerText = "Auto dengar... ngomong aja Bos."; setTimeout(rakamSatuPusingan, 500); }
}
function toggleMic(){
  if(autoWhisperJalan){
    autoWhisperJalan = false;
    clearTimeout(timerDiam);
    if(mediaRecorderWhisper && mediaRecorderWhisper.state === "recording") mediaRecorderWhisper.stop();
    document.getElementById("btnMic").textContent = "🎤";
    document.getElementById("btnMic").classList.remove("on");
    document.getElementById("status").innerText = "Siap Bos...";
  } else { mulaAutoWhisper(); }
}
window.addEventListener("load", ()=>{ setTimeout(mulaAutoWhisper, 1000); });

async function tanyaGroqAI(pertanyaan){
  try{
    const ringkasan = semuaData.slice(0,20).map(j=> `- ${j.nama} tanggal ${j.tanggal} jam ${j.jam||"-"}`).join("\n");
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": "Bearer " + GROQ_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ model: GROQ_MODEL, messages: [ { role: "system", content: "Kamu adalah Mavix, asisten Bos yang ramah, pakai Bahasa Indonesia campur Melayu, panggil user 'Bos'. Jadwal sekarang:\n" + ringkasan }, { role: "user", content: pertanyaan } ], temperature: 0.7, max_tokens: 800 })
    });
    const data = await res.json();
    if(data.error) return "Waduh Bos, AI-nya eror: " + data.error.message;
    return data.choices[0].message.content;
  }catch(e){ return "Waduh Bos, nggak bisa nyambung ke AI: " + e.message; }
}
function parseTanggal(k){
  const blnMap = {januari:"01",februari:"02",maret:"03",april:"04",mei:"05",juni:"06",juli:"07",agustus:"08",september:"09",oktober:"10",november:"11",desember:"12",jan:"01",feb:"02",mar:"03",apr:"04",jun:"06",jul:"07",agu:"08",sep:"09",okt:"10",nov:"11",des:"12"};
  let m = k.match(/(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|jan|feb|mar|apr|jun|jul|agu|sep|okt|nov|des)/);
  if(m){ let thn = new Date().getFullYear(); let mthn = k.match(/20\d{2}/); if(mthn) thn = mthn[0]; let tgl = thn + "-" + blnMap[m[2]] + "-" + String(m[1]).padStart(2,"0"); return {tgl:tgl, label:formatIndo(tgl)}; }
  let m2 = k.match(/tanggal\s+(\d{1,2})/);
  if(m2){ let d = new Date(); let tgl = d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(m2[1]).padStart(2,"0"); return {tgl:tgl, label:formatIndo(tgl)}; }
  if(k.includes("besok")){ let d=new Date(); d.setDate(d.getDate()+1); let tgl=d.toISOString().slice(0,10); return {tgl:tgl, label:"besok, "+formatIndo(tgl)}; }
  if(k.includes("hari ini")||k.includes("sekarang")){ let d = new Date(); let tgl = d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0"); return {tgl:tgl, label:"hari ini, "+formatIndo(tgl)}; }
  if(k.includes("senin depan")||k.includes("selasa depan")||k.includes("rabu depan")||k.includes("kamis depan")||k.includes("jumat depan")||k.includes("sabtu depan")||k.includes("minggu depan")){
    const hariMap={senin:1,selasa:2,rabu:3,kamis:4,jumat:5,sabtu:6,minggu:0};
    let target=null; for(let h in hariMap){ if(k.includes(h)) target=hariMap[h]; }
    let d=new Date(); let selisih=(target - d.getDay() + 7)%7; if(selisih===0) selisih=7;
    d.setDate(d.getDate()+selisih); let tgl=d.toISOString().slice(0,10); return {tgl:tgl, label:formatIndo(tgl)};
  }
  let m3 = k.match(/(\d{1,2})/);
  if(m3 && k.includes("tanggal")) return {tglDoang:String(m3[1]).padStart(2,"0"), label:"tanggal "+m3[1]};
  return null;
}
window.kirim = async function(){
  const input = document.getElementById("cari");
  let kata = input.value.trim(); if(!kata) return;
  tambahChat(kata, "me"); input.value = "";
  if(semuaData.length===0){ tambahChat("⏳ Sebentar Bos, aku ambil dulu datanya...", "bot"); await ambilData(); }
  const k = kata.toLowerCase();
  if(nungguKonfirmasiHapus){
    if(k.includes("ya hapus") || k.includes("iya hapus") || k.includes("yakin hapus")){
      tambahChat("Oke Bos, lagi aku hapus semua ya... ⏳", "bot");
      for(let j of semuaData){ if(j.id) { await fetch(SUPABASE_URL + "/rest/v1/jadwal?id=eq." + j.id, { method:"DELETE", headers:{ "apikey":SUPABASE_KEY, "Authorization":"Bearer "+SUPABASE_KEY } }); } }
      semuaData = []; nungguKonfirmasiHapus = false;
      tambahChat("✅ Udah bersih Bos, semua jadwal udah aku hapus.", "bot"); return;
    } else { nungguKonfirmasiHapus = false; tambahChat("Oke Bos, batal ya, nggak jadi dihapus. Aman. 😅", "bot"); return; }
  }
  if(k.includes("hapus semua") || k.includes("hapus yang ada") || k.includes("hapus semua yang")){
    nungguKonfirmasiHapus = true;
    tambahChat(`⚠️ <b>Yakin Bos mau hapus semua?</b><br>Ini ada <b>${semuaData.length} jadwal</b> loh.<br><br>Ngomong <b>"YA HAPUS"</b> kalau yakin, atau <b>"NGGAK JADI"</b> kalau batal.`, "bot"); return;
  }
  if(k.includes("cuma satu") || k.includes("cuma 1") || k.includes("satu aja")){ tambahChat("Iya Bos, bener, <b>cuma 1 aja</b> kok jadwalnya. 😁", "bot"); return; }
  if(k.includes("banyak kali") || k.includes("kok banyak") || k.includes("kenapa banyak") || k.includes("apanya")){ tambahChat("Eh nggak banyak kok Bos, <b>cuma 1 aja</b> itu. 😅<br>Maaf ya tadi aku nampilinnya berulang-ulang, makanya keliatan banyak.", "bot"); return; }
  if(k.includes("halo")||k.includes("hai")||k==="hi"){ tambahChat("Halo juga Bos! 😁 Mau cek jadwal apa nih?", "bot"); return; }
  if(k.includes("makasih")||k.includes("thanks")){ tambahChat("Siap Bos, sama-sama! 🙏", "bot"); return; }
  if(k.includes("berapa") && (k.includes("jadwal")||k.includes("ada"))){ tambahChat(`Total ada <b>${semuaData.length} jadwal</b> di database Bos. 📊`, "bot"); return; }
  const parsed = parseTanggal(k);
  if(parsed){
    let hasil = [];
    if(parsed.tgl) hasil = semuaData.filter(j=> (j.tanggal||"").startsWith(parsed.tgl));
    else if(parsed.tglDoang) hasil = semuaData.filter(j=> (j.tanggal||"").split("-")[2]===parsed.tglDoang);
    if(hasil.length>0){ tambahChat(tampilList(hasil, `Nih Bos, buat <b>${parsed.label}</b> ada <b>${hasil.length} jadwal</b>:<br>`), "bot"); return; }
    else { tambahChat(`Wah, buat <b>${parsed.label}</b> kayaknya kosong Bos. 😅`, "bot"); return; }
  }
  let namaKetemu = null;
  let best = semuaData.filter(j => (j.nama||"").toLowerCase().includes(k));
  if(best.length > 0) namaKetemu = {data: best, tebakan: best[0], skor: 100};
  if(namaKetemu){
    let pesan = `Ketemu nih Bos! 👀`;
    if(namaKetemu.skor < 90) pesan = `Maksud Bos <b>${namaKetemu.tebakan.nama}</b> ya? Ini ketemu nih:`;
    tambahChat(`${pesan}<br>${namaKetemu.data.map(j=>kartu(j)).join("")}`, "bot"); return;
  }
  if(k.includes("semua")||k.includes("tampilin")||k.includes("list")||k.includes("jadwal")){ tambahChat(tampilList(semuaData, `Ini semua jadwal Bos, total <b>${semuaData.length}</b>:<br>`), "bot"); return; }
  tambahChat("⏳ Sebentar Bos, aku tanya AI pintar dulu ya...", "bot");
  const jawabanAI = await tanyaGroqAI(kata);
  tambahChat(jawabanAI, "bot");
}
async function updateBesokDanPengingat(){
  try{
    const besok = new Date(); besok.setDate(besok.getDate() + 1);
    const tglBesok = besok.toISOString().slice(0,10);
    const res = await fetch(SUPABASE_URL + "/rest/v1/jadwal?select=*&tanggal=eq."+tglBesok, { headers:{ "apikey":SUPABASE_KEY, "Authorization":"Bearer "+SUPABASE_KEY } });
    const data = await res.json();
    const box = document.getElementById('besokBox');
    if(!data || data.length === 0){ box.innerHTML = "📅 <b>BESOK (" +formatIndo(tglBesok) + "):</b> Kosong Bos. 😎"; return; }
    let list = data.map(d => {
      let nama = d.nama || d.nama_klien || 'Klien';
      let jam = d.jam || '-';
      let hp = d.no_hp || d.phone || d.whatsapp || d.telepon || d.telp || d.nomor || d.hp || d.no_telepon || d.wa || d.nohp || '';
      let linkWA = '';
      if(hp){
        let n = String(hp).replace(/[^0-9]/g, '');
        if(n.startsWith('0')){ if(n.startsWith('08')) n = '62' + n.slice(1); else n = '60' + n.slice(1); }
        let bendera = n.startsWith('62') ? '🇮🇩' : '🇲🇾';
        linkWA = ` <a href="https://wa.me/${n}" target="_blank" style="color:#25D366; font-weight:bold; text-decoration:none;">📱 ${hp} ${bendera}</a>`;
      }
      return "• " + nama + " jam " + jam + linkWA;
    }).join('<br>');
    box.innerHTML = "📋 <b>BESOK (" + tglBesok + "): " + data.length + " Klien</b><br>" + list;
  }catch(e){ console.log("Besok skip dulu", e); }
}
setTimeout(updateBesokDanPengingat, 1000);