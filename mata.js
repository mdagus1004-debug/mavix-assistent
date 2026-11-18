// MATA - Yang nampilin chat, kartu, link WA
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