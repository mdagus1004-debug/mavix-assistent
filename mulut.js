// ================= SAKLAR =================
let PAKAI_DATABASE = false;
let MODE = "KERJA";
// ===============================================

function gantiMode(modeBaru){
  modeBaru = modeBaru.toUpperCase();
  if(modeBaru === "KERJA" || modeBaru === "NGOBROL"){
    MODE = modeBaru;
    if(MODE === "KERJA"){
      bicara("Siap Bos, mode kerja aktif. Aku jawab pendek aja ya, langsung ke intinya.");
    } else {
      bicara("Asik, mode ngobrol aktif Bos. Sini cerita aja, aku temenin, nggak bakal aku potong-potong.");
    }
  }
}
window.gantiMode = gantiMode;

(function() {
  let PROXY_GADIS = "https://mavix-speech.mdagus1004.workers.dev";
  let audioMulut = null;
  let antrianMulut = [];
  let lagiNgomong = false;
  let sesiBicara = 0;

  // INI YANG BETUL BOS - JANGAN HAPUS
  // Telinga akan panggil ini
  window.mavixNgomong = function(ngomong){
    window.sedangBicara = ngomong;
    // Kasih tau telinga.js
    if(window.setGadisNgomong) window.setGadisNgomong(ngomong);
  };

  function buatId(){
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c){
      var r = Math.random()*16|0, v = c=='x'?r:(r&0x3|0x8); return v.toString(16);
    });
  }

  function escapeSSML(s){
    return String(s)
      .replace(/&/g,"&amp;")
      .replace(/</g,"&lt;")
      .replace(/>/g,"&gt;")
      .replace(/"/g,"&quot;")
      .replace(/'/g,"&apos;");
  }

  function bicaraEdgeViaProxy(teks, selesai){
    window.mavixNgomong(true);
    return new Promise((resolve)=>{
      if(!teks || typeof teks !== "string"){ selesai(false); resolve(); return; }
      let connectionId = buatId();
      let wsUrl = PROXY_GADIS.replace("https://","wss://") + "?ConnectionId=" + connectionId;
      let ws;
      try{ ws = new WebSocket(wsUrl); }catch(e){ selesai(false); resolve(); return; }
      ws.binaryType = "arraybuffer";
      let audioChunks = [];
      let sudahSelesai = false;

      function tutup(ok){
        window.mavixNgomong(false);
        if(sudahSelesai) return;
        sudahSelesai = true;
        try{ ws.close(); }catch(e){}
        ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
        selesai(ok);
        resolve();
      }

      ws.onopen = function(){
        let config = "X-Timestamp:" + new Date().toISOString() +
          "\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n" +
          "{\"context\":{\"synthesis\":{\"audio\":{\"metadataOptions\":{\"sentenceBoundaryEnabled\":false,\"wordBoundaryEnabled\":false},\"outputFormat\":\"audio-24khz-48kbitrate-mono-mp3\"}}}}";
        try{ ws.send(config); }catch(e){ tutup(false); return; }
        let ssml = "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='id-ID'>" +
          "<voice name='id-ID-GadisNeural'><prosody rate='+0%' pitch='+0Hz'>" +
          escapeSSML(teks) +
          "</prosody></voice></speak>";
        let msg = "X-RequestId:" + connectionId +
          "\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:" + new Date().toISOString() +
          "\r\nPath:ssml\r\n\r\n" + ssml;
        try{ ws.send(msg); }catch(e){ tutup(false); }
      };

      ws.onmessage = function(e){
        if(typeof e.data === "string"){
          if(e.data.includes("Path:turn.end")){
            if(audioChunks.length === 0){ tutup(false); return; }
            let blob = new Blob(audioChunks, {type:"audio/mpeg"});
            let url = URL.createObjectURL(blob);
            if(audioMulut){
              audioMulut.onended = null;
              audioMulut.onerror = null;
              try{ audioMulut.pause(); }catch(_){}
            }
            audioMulut = new Audio(url);
            audioMulut.onended = ()=>{ URL.revokeObjectURL(url); tutup(true); };
            audioMulut.onerror = ()=>{ URL.revokeObjectURL(url); tutup(false); };
            audioMulut.play().catch(()=> tutup(false));
          }
        } else {
          let bytes = new Uint8Array(e.data);
          let headerEnd = -1;
          for(let i=0;i<bytes.length-3;i++){
            if(bytes[i]===13 && bytes[i+1]===10 && bytes[i+2]===13 && bytes[i+3]===10){
              headerEnd = i+4; break;
            }
          }
          if(headerEnd !== -1 && bytes.length > headerEnd + 2){
            let teksHeader = new TextDecoder().decode(bytes.slice(0, headerEnd));
            if(teksHeader.includes("Path:audio")) audioChunks.push(e.data.slice(headerEnd));
          }
        }
      };
      ws.onerror = ()=> tutup(false);
      ws.onclose = ()=> tutup(false);
    });
  }

  // MATI - JANGAN PAKAI LAGI BOS, INI YANG BUAT TUMPANG TINDIH
  // function bicaraHP(teks){ ... }

  function potongAyat(teks){
    let hasil = [];
    let potongan = teks.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [teks];
    for(let p of potongan){
      p = p.trim(); if(!p) continue;
      if(p.length <= 250) hasil.push(p);
      else {
        let kata = p.split(" ");
        let temp = "";
        for(let k of kata){
          if((temp + " " + k).length > 240){ hasil.push(temp.trim()); temp = k; }
          else temp += " " + k;
        }
        if(temp.trim()) hasil.push(temp.trim());
      }
    }
    return hasil;
  }

  async function mainAntrian(){
    if(lagiNgomong) return;
    if(antrianMulut.length === 0){ window.sedangBicara = false; return; }
    lagiNgomong = true;
    const sesiSaatIni = sesiBicara;
    while(antrianMulut.length > 0 && sesiSaatIni === sesiBicara){
      let teks = antrianMulut.shift();
      if(!teks || typeof teks !== "string") continue;
      // Cuma Gadis saja Bos, tak ada fallback HP lagi
      await bicaraEdgeViaProxy(teks, ()=>{});
      if(sesiSaatIni !== sesiBicara) break;
    }
    if(sesiSaatIni === sesiBicara){
      lagiNgomong = false;
      if(antrianMulut.length === 0) window.sedangBicara = false;
    }
  }

  function cuciTeks(teks){
    return String(teks || "")
      .replace(/\*\*/g, "").replace(/\*/g, "")
      .replace(/###/g, "").replace(/##/g, "").replace(/#/g, "")
      .replace(/---/g, "").replace(/___/g, "").replace(/```/g, "")
      .replace(/\s+/g, " ").trim();
  }

  function bicara(teks){
    teks = cuciTeks(teks || "")
      .replace(/\bWA Kak[^\n]*/gi, "").replace(/\bWA\b[^\n]*/gi, "")
      .replace(/\bTelpon[^\n]*/gi, "").replace(/\bTelepon[^\n]*/gi, "")
      .replace(/https?:\/\/wa\.me\/\S+/gi, "")
      .replace(/\+62[\d\s\-()]+/g, "")
      .replace(/\b08\d{8,13}\b/g, "")
      .replace(/\s+/g, " ").trim();
    if(!teks) return;

    let maxKata = (typeof MODE !== "undefined" && MODE === "NGOBROL") ? 400 : 150;
    let kataKata = teks.split(" ");
    if(kataKata.length > maxKata){
      if(MODE === "NGOBROL"){
        let potong = kataKata.slice(0, 400).join(" ");
        let titikTerakhir = potong.lastIndexOf(".");
        if(titikTerakhir > 100) potong = potong.slice(0, titikTerakhir + 1);
        teks = potong + " ... Lanjut nggak Bos ceritanya?";
      } else {
        teks = kataKata.slice(0, 150).join(" ") + "... Udah, segitu aja dulu Bos, sisanya tanya lagi ya.";
      }
    }
    window.sedangBicara = true;
    sesiBicara++;
    if(audioMulut){
      audioMulut.onended = null;
      audioMulut.onerror = null;
      try{ audioMulut.pause(); }catch(_){}
    }
    antrianMulut = potongAyat(teks);
    lagiNgomong = false;
    mainAntrian();
  }

  window.tesSuara = function(){
    bicara("Halo Bos, kenalin aku Gadis lewat proxy. Sekarang aku udah bisa ngomong di Chrome, gratis pula Bos.");
  };
  window.bicara = bicara;
})();
