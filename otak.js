// OTAK - Yang fikir, ingat jadwal, tanya Groq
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
// ambilData();
  async function tanyaGroqAI(pertanyaan){
  let tanya = pertanyaan.toLowerCase();
  if(tanya.includes("jadwal") || tanya.includes("hari ini")){
    await ambilData();
  }
  try{
    let ringkasan = "";
if(tanya.includes("jadwal") || tanya.includes("hari ini") || tanya.includes("besok")){
  ringkasan = semuaData.slice(0,20).map(j=> `- ${j.nama} tanggal ${j.tanggal} jam ${j.jam||"-"}`).join("\n");
}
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
  // jangan ambil data otomatis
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
  // === PENJAGA HEMAT TOKEN - JAWAB DARI DATABASE, JANGAN KE GROQ ===
const kataJadwal = ["jadwal", "besok", "hari ini", "lusa", "siapa", "ada yang", "booking", "janji", "ketemu", "klien", "tampilin", "list", "semua", "tanggal", "senin", "selasa", "rabu", "kamis", "jumat", "sabtu", "minggu"];

let iniPertanyaanJadwal = kataJadwal.some(kataKunci => k.includes(kataKunci));

if(iniPertanyaanJadwal){
  // Kalau sudah ada tanggalnya, tampilkan yang tanggal itu
  if(parsed){
    let hasil = [];
    if(parsed.tgl) hasil = semuaData.filter(j=> (j.tanggal||"").startsWith(parsed.tgl));
    else if(parsed.tglDoang) hasil = semuaData.filter(j=> (j.tanggal||"").split("-")[2]===parsed.tglDoang);
    if(hasil.length>0){ tambahChat(tampilList(hasil, `Nih Bos, buat <b>${parsed.label}</b> ada <b>${hasil.length} jadwal</b>:<br>`), "bot"); return; }
    else { tambahChat(`Wah, buat <b>${parsed.label}</b> kayaknya kosong Bos. 😅`, "bot"); return; }
  }

  // Kalau tidak ada tanggal, tapi nanya "besok" atau "hari ini", atau "semua"
  if(k.includes("besok")){
    let d = new Date(); d.setDate(d.getDate()+1);
    let tglBesok = d.toISOString().slice(0,10);
    let hasil = semuaData.filter(j=> (j.tanggal||"").startsWith(tglBesok));
    if(hasil.length>0){ tambahChat(tampilList(hasil, `Nih Bos, buat <b>besok</b> ada <b>${hasil.length} jadwal</b>:<br>`), "bot"); return; }
    else { tambahChat(`Besok kosong Bos, aman, bisa santai. 😎`, "bot"); return; }
  }

  // Kalau nanya semua / list, tampilkan semua
  tambahChat(tampilList(semuaData, `Ini semua jadwal Bos, total <b>${semuaData.length}</b>:<br>`), "bot");
  return;
}
// === AKHIR PENJAGA ===
  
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
// setTimeout(updateBesokDanPengingat, 1000);
