// OTAK - Yang fikir, ingat jadwal, tanya Groq + ingat obrolan + Orb Hidup
const SUPABASE_URL = "https://wffrfdbchcduufwaafpm.supabase.co";
const SUPABASE_KEY = "sb_publishable_lqUhFiFqnXZd6rdRFB7r0w_HD6xCJxM";
const GROQ_API_KEY = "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";
const GROQ_MODEL = "openai/gpt-oss-120b";
let semuaData = [];
let nungguKonfirmasiHapus = false;

// === FUNGSI ORB HIDUP - BARU ===
function setMavixState(state, teks){
  let orb = document.getElementById("orb");
  let s = document.getElementById("status");
  if(orb) orb.className = "orb " + state;
  if(s && teks) s.innerText = teks;
}
// otak.js — GANTI fungsi bicara lama dengan ini
function bicara(jawaban){
  setMavixstate("speaking", "Mavix lagi ngomong...");
  if(typeof window.bicara === "function" && window.bicara !== bicara){
    window.bicara(jawaban);
  } else {
    // fallback minimal
    if(window.speechSynthesis){
      const u = new SpeechSynthesisUtterance(jawaban);
      u.lang = "id-ID";
      window.speechSynthesis.speak(u);
    }
  }
}
async function ambilData(){
  try{
    const res = await fetch(SUPABASE_URL + "/rest/v1/jadwal?select=*&order=tanggal.asc", { headers:{ "apikey":SUPABASE_KEY, "Authorization":"Bearer "+SUPABASE_KEY } });
    const data = await res.json();
    semuaData = Array.isArray(data) ? data : [];
  }catch(e){ semuaData = []; }
}

function simpanKeIngatan(siapa, omongan){
  try{
    let ing = JSON.parse(localStorage.getItem('ingatanGadis') || '[]');
    ing.push({ siapa: siapa, omongan: omongan, waktu: Date.now() });
    if(ing.length > 200) ing.shift();
    localStorage.setItem('ingatanGadis', JSON.stringify(ing));
  }catch(e){}
}

async function tanyaGroqAI(pertanyaan){
  setMavixState("thinking", "Mavix lagi mikir...");
  let tanya = pertanyaan.toLowerCase();
  if(tanya.includes("jadwal") || tanya.includes("hari ini")){
    await ambilData();
  }
  try{
    let ringkasan = "";
    if(tanya.includes("jadwal") || tanya.includes("hari ini") || tanya.includes("besok")){
      ringkasan = semuaData.slice(0,20).map(j=> `- ${j.nama} tanggal ${j.tanggal} jam ${j.jam||"-"}`).join("\n");
    }
    let ingatanLama = [];
    try{ ingatanLama = JSON.parse(localStorage.getItem('ingatanGadis') || '[]'); }catch(e){ ingatanLama = []; }
    let potong = ingatanLama.slice(-20);
    let riwayat = potong.map(r => {
      return { role: r.siapa === 'Bos' ? 'user' : 'assistant', content: r.omongan };
    });
    let perintahTxt = "";
    try{
      let pBos = JSON.parse(localStorage.getItem('perintahBos') || '[]');
      if(pBos.length > 0) perintahTxt = "\n\nPERINTAH DARI BOS YANG WAJIB KAMU IKUTI:\n" + pBos.map((p,i)=>(i+1)+". "+p.perintah).join("\n");
    }catch(e){}
    let systemTxt = "Kamu adalah Mavix, asisten Bos yang ramah, pakai Bahasa Indonesia, panggil user 'Bos'. Kamu INGAT semua obrolan sebelumnya. Kalau Bos pernah bilang tanggal lahir, nama, kerja, dll, kamu pakai info itu untuk jawab dan hitung. Contoh: kalau Bos bilang lahir 1990 dan tanya umur, kamu hitung 2026 - 1990. Jangan bilang tidak tahu kalau info sudah ada di riwayat." + perintahTxt + "\nJadwal sekarang:\n" + ringkasan;
    let semuaPesan = [{ role: "system", content: systemTxt }, ...riwayat, { role: "user", content: pertanyaan }];
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": "Bearer " + GROQ_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ model: GROQ_MODEL, messages: semuaPesan, temperature: 0.7, max_tokens: 800 })
    });
    const data = await res.json();
    if(data.error) { setMavixState("idle", "Siap Bos..."); return "Waduh Bos, AI-nya eror: " + data.error.message; }
    return data.choices[0].message.content;
  }catch(e){ setMavixState("idle", "Siap Bos..."); return "Waduh Bos, nggak bisa nyambung ke AI: " + e.message; }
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
  setMavixState("listening", "Mavix dengerin Bos...");
  tambahChat(kata, "me"); input.value = "";
  simpanKeIngatan('Bos', kata);
  const k = kata.toLowerCase();
  if(nungguKonfirmasiHapus){
    if(k.includes("ya hapus") || k.includes("iya hapus") || k.includes("yakin hapus")){
      tambahChat("Oke Bos, lagi aku hapus semua ya... ⏳", "bot");
      for(let j of semuaData){ if(j.id) { await fetch(SUPABASE_URL + "/rest/v1/jadwal?id=eq." + j.id, { method:"DELETE", headers:{ "apikey":SUPABASE_KEY, "Authorization":"Bearer "+SUPABASE_KEY } }); } }
      semuaData = []; nungguKonfirmasiHapus = false;
      tambahChat("✅ Udah bersih Bos, semua jadwal udah aku hapus.", "bot"); setMavixState("idle", "Siap Bos..."); return;
    } else { nungguKonfirmasiHapus = false; tambahChat("Oke Bos, batal ya, nggak jadi dihapus. Aman. 😅", "bot"); setMavixState("idle", "Siap Bos..."); return; }
  }
  if(k.includes("hapus semua") || k.includes("hapus yang ada") || k.includes("hapus semua yang")){
    nungguKonfirmasiHapus = true;
    tambahChat(`⚠️ <b>Yakin Bos mau hapus semua?</b><br>Ini ada <b>${semuaData.length} jadwal</b> loh.<br><br>Ngomong <b>"YA HAPUS"</b> kalau yakin, atau <b>"NGGAK JADI"</b> kalau batal.`, "bot"); setMavixState("idle", "Siap Bos..."); return;
  }
  if(k.includes("cuma satu") || k.includes("cuma 1") || k.includes("satu aja")){ tambahChat("Iya Bos, bener, <b>cuma 1 aja</b> kok jadwalnya. 😁", "bot"); setMavixState("idle", "Siap Bos..."); return; }
  if(k.includes("banyak kali") || k.includes("kok banyak") || k.includes("kenapa banyak") || k.includes("apanya")){ tambahChat("Eh nggak banyak kok Bos, <b>cuma 1 aja</b> itu. 😅<br>Maaf ya tadi aku nampilinnya berulang-ulang, makanya keliatan banyak.", "bot"); setMavixState("idle", "Siap Bos..."); return; }
  if(k.includes("halo")||k.includes("hai")||k==="hi"){ let j="Halo juga Bos! 😁 Mau cek jadwal apa nih?"; tambahChat(j, "bot"); simpanKeIngatan('Gadis', j); bicara(j); return; }
  if(k.includes("makasih")||k.includes("thanks")){ let j="Siap Bos, sama-sama! 🙏"; tambahChat(j, "bot"); simpanKeIngatan('Gadis', j); bicara(j); return; }
  if(k.includes("berapa") && (k.includes("jadwal")||k.includes("ada"))){ let j=`Total ada <b>${semuaData.length} jadwal</b> di database Bos. 📊`; tambahChat(j, "bot"); simpanKeIngatan('Gadis', j); bicara(j); return; }
  const parsed = parseTanggal(k);
  if(parsed){
    let hasil = [];
    if(parsed.tgl) hasil = semuaData.filter(j=> (j.tanggal||"").startsWith(parsed.tgl));
    else if(parsed.tglDoang) hasil = semuaData.filter(j=> (j.tanggal||"").split("-")[2]===parsed.tglDoang);
    if(hasil.length>0){ let j=tampilList(hasil, `Nih Bos, buat <b>${parsed.label}</b> ada <b>${hasil.length} jadwal</b>:<br>`); tambahChat(j, "bot"); simpanKeIngatan('Gadis', j); bicara(j); return; }
    else { let j=`Wah, buat <b>${parsed.label}</b> kayaknya kosong Bos. 😅`; tambahChat(j, "bot"); simpanKeIngatan('Gadis', j); bicara(j); return; }
  }
  let namaKetemu = null;
  let best = semuaData.filter(j => (j.nama||"").toLowerCase().includes(k));
  if(best.length > 0) namaKetemu = {data: best, tebakan: best[0], skor: 100};
  if(namaKetemu){
    let pesan = `Ketemu nih Bos! 👀`;
    if(namaKetemu.skor < 90) pesan = `Maksud Bos <b>${namaKetemu.tebakan.nama}</b> ya? Ini ketemu nih:`;
    let j=`${pesan}<br>${namaKetemu.data.map(j=>kartu(j)).join("")}`; tambahChat(j, "bot"); simpanKeIngatan('Gadis', j); bicara(j); return;
  }
  if(k.includes("semua")||k.includes("tampilin")||k.includes("list")||k.includes("jadwal")){ let j=tampilList(semuaData, `Ini semua jadwal Bos, total <b>${semuaData.length}</b>:<br>`); tambahChat(j, "bot"); simpanKeIngatan('Gadis', j); bicara(j); return; }
  const kataJadwal = ["jadwal", "besok", "hari ini", "lusa", "ada yang", "booking", "janji", "ketemu", "klien", "tampilin", "list", "semua", "tanggal", "senin", "selasa", "rabu", "kamis", "jumat", "sabtu", "minggu"];
  let iniPertanyaanJadwal = kataJadwal.some(kataKunci => k.includes(kataKunci));
  if(iniPertanyaanJadwal){
    if(parsed){
      let hasil = [];
      if(parsed.tgl) hasil = semuaData.filter(j=> (j.tanggal||"").startsWith(parsed.tgl));
      else if(parsed.tglDoang) hasil = semuaData.filter(j=> (j.tanggal||"").split("-")[2]===parsed.tglDoang);
      if(hasil.length>0){ let j=tampilList(hasil, `Nih Bos, buat <b>${parsed.label}</b> ada <b>${hasil.length} jadwal</b>:<br>`); tambahChat(j, "bot"); simpanKeIngatan('Gadis', j); bicara(j); return; }
      else { let j=`Wah, buat <b>${parsed.label}</b> kayaknya kosong Bos. 😅`; tambahChat(j, "bot"); simpanKeIngatan('Gadis', j); bicara(j); return; }
    }
    if(k.includes("besok")){
      let d = new Date(); d.setDate(d.getDate()+1);
      let tglBesok = d.toISOString().slice(0,10);
      let hasil = semuaData.filter(j=> (j.tanggal||"").startsWith(tglBesok));
      if(hasil.length>0){ let j=tampilList(hasil, `Nih Bos, buat <b>besok</b> ada <b>${hasil.length} jadwal</b>:<br>`); tambahChat(j, "bot"); simpanKeIngatan('Gadis', j); bicara(j); return; }
      else { let j=`Besok kosong Bos, aman, bisa santai. 😎`; tambahChat(j, "bot"); simpanKeIngatan('Gadis', j); bicara(j); return; }
    }
    let j=tampilList(semuaData, `Ini semua jadwal Bos, total <b>${semuaData.length}</b>:<br>`);
    tambahChat(j, "bot"); simpanKeIngatan('Gadis', j); bicara(j); return;
  }
  tambahChat("⏳ Sebentar Bos, aku tanya AI pintar dulu ya...", "bot");
  const jawabanAI = await tanyaGroqAI(kata);
  tambahChat(jawabanAI, "bot");
  simpanKeIngatan('Gadis', jawabanAI);
  bicara(jawabanAI);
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
