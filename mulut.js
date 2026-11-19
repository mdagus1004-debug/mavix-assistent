// mulut.js - BARU BOS, GADIS SAJA, ROBOT MATI
var PAKAI_DATABASE = false;
var MODE = "KERJA";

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
  var PROXY_GADIS = "https://mavix-speech.mdagus1004.workers.dev";
  var audioMulut = null;
  var antrianMulut = [];
  var lagiNgomong = false;
  var sesiBicara = 0;

  function buatId(){
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c){
      var r = Math.random()*16|0, v = c=='x'?r:(r&0x3|0x8); return v.toString(16);
    });
  }
  function escapeSSML(s){
    return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
  }
  function bicaraEdgeViaProxy(teks, selesai){
    if(window.mavixNgomong) window.mavixNgomong(true);
    if(window.setGadisNgomong) window.setGadisNgomong(true, teks);
    return new Promise(function(resolve){
      if(!teks || typeof teks !== "string"){ selesai(false); resolve(); return; }
      var connectionId = buatId();
      var wsUrl = PROXY_GADIS.replace("https://","wss://") + "?ConnectionId=" + connectionId;
      var ws;
      try{ ws = new WebSocket(wsUrl); }catch(e){ selesai(false); resolve(); return; }
      ws.binaryType = "arraybuffer";
      var audioChunks = [];
      var sudahSelesai = false;
      function tutup(ok){
        if(sudahSelesai) return;
        sudahSelesai = true;
        if(window.mavixNgomong) window.mavixNgomong(false);
        if(window.setGadisNgomong) window.setGadisNgomong(false);
        try{ ws.close(); }catch(e){}
        ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
        selesai(ok);
        resolve();
      }
      ws.onopen = function(){
        var config = "X-Timestamp:" + new Date().toISOString() + "\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n" + "{\"context\":{\"synthesis\":{\"audio\":{\"metadataOptions\":{\"sentenceBoundaryEnabled\":false,\"wordBoundaryEnabled\":false},\"outputFormat\":\"audio-24khz-48kbitrate-mono-mp3\"}}}}";
        try{ ws.send(config); }catch(e){ tutup(false); return; }
        var ssml = "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='id-ID'><voice name='id-ID-GadisNeural'><prosody rate='+0%' pitch='+0Hz'>" + escapeSSML(teks) + "</prosody></voice></speak>";
        var msg = "X-RequestId:" + connectionId + "\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:" + new Date().toISOString() + "\r\nPath:ssml\r\n\r\n" + ssml;
        try{ ws.send(msg); }catch(e){ tutup(false); }
      };
      ws.onmessage = function(e){
        if(typeof e.data === "string"){
          if(e.data.indexOf("Path:turn.end") !== -1){
            if(audioChunks.length === 0){ tutup(false); return; }
            var blob = new Blob(audioChunks, {type:"audio/mpeg"});
            var url = URL.createObjectURL(blob);
            if(audioMulut){
              audioMulut.onended = null;
              audioMulut.onerror = null;
              try{ audioMulut.pause(); }catch(_){}
            }
            audioMulut = new Audio(url);
            audioMulut.onended = function(){ URL.revokeObjectURL(url); tutup(true); };
            audioMulut.onerror = function(){ URL.revokeObjectURL(url); tutup(false); };
            audioMulut.play().catch(function(){ tutup(false); });
          }
        } else {
          var bytes = new Uint8Array(e.data);
          var headerEnd = -1;
          for(var i=0;i<bytes.length-3;i++){
            if(bytes[i]===13 && bytes[i+1]===10 && bytes[i+2]===13 && bytes[i+3]===10){ headerEnd = i+4; break; }
          }
          if(headerEnd !== -1 && bytes.length > headerEnd + 2){
            var teksHeader = new TextDecoder().decode(bytes.slice(0, headerEnd));
            if(teksHeader.indexOf("Path:audio") !== -1) audioChunks.push(e.data.slice(headerEnd));
          }
        }
      };
      ws.onerror = function(){ tutup(false); };
      ws.onclose = function(){ tutup(false); };
    });
  }
  function potongAyat(teks){
    var hasil = [];
    var potongan = teks.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [teks];
    for(var i=0;i<potongan.length;i++){
      var p = potongan[i].trim(); if(!p) continue;
      if(p.length <= 250) hasil.push(p);
      else {
        var kata = p.split(" ");
        var temp = "";
        for(var k=0;k<kata.length;k++){
          if((temp + " " + kata[k]).length > 240){ hasil.push(temp.trim()); temp = kata[k]; }
          else temp += " " + kata[k];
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
    var sesiSaatIni = sesiBicara;
    while(antrianMulut.length > 0 && sesiSaatIni === sesiBicara){
      var teks = antrianMulut.shift();
      if(!teks || typeof teks !== "string") continue;
      await bicaraEdgeViaProxy(teks, function(){});
      if(sesiSaatIni !== sesiBicara) break;
    }
    if(sesiSaatIni === sesiBicara){
      lagiNgomong = false;
      if(antrianMulut.length === 0) window.sedangBicara = false;
    }
  }
  function cuciTeks(teks){
    return String(teks || "").replace(/\*\*/g, "").replace(/\*/g, "").replace(/###/g, "").replace(/##/g, "").replace(/#/g, "").replace(/---/g, "").replace(/___/g, "").replace(/```/g, "").replace(/\s+/g, " ").trim();
  }
  function bicara(teks){
    teks = cuciTeks(teks || "")
      .replace(/https?:\/\/wa\.me\/\S+/gi, "")
      .replace(/\+62[\d\s\-()]+/g, "")
      .replace(/\b08\d{8,13}\b/g, "")
      .replace(/\s+/g, " ").trim();
    if(!teks) return;
    var maxKata = (typeof MODE !== "undefined" && MODE === "NGOBROL") ? 400 : 150;
    var kataKata = teks.split(" ");
    if(kataKata.length > maxKata){
      if(MODE === "NGOBROL"){
        var potong = kataKata.slice(0, 400).join(" ");
        var titikTerakhir = potong.lastIndexOf(".");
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
      try{ audioMulut.pause(); }catch(e){}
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
