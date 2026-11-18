// MULUT EDGE GADIS - FREE, Suara Perempuan Indonesia, Macam Manusia
// Voice: id-ID-GadisNeural - Microsoft Edge TTS
let audioMulut = null;
let antrianMulut = [];
let lagiNgomong = false;

function buatId(){
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c){
    var r = Math.random()*16|0, v = c=='x'?r:(r&0x3|0x8);
    return v.toString(16);
  });
}

function bicaraEdge(teks, selesai){
  return new Promise((resolve)=>{
    let connectionId = buatId();
    let token = "6A5AA1D4EAFF4E9FB9E7F9D5C68D38FD";
    let wsUrl = "wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=" + token + "&ConnectionId=" + connectionId;
    let ws;
    try{ ws = new WebSocket(wsUrl); }catch(e){ selesai(false); resolve(); return; }
    ws.binaryType = "arraybuffer";
    let audioChunks = [];
    let sudahSelesai = false;

    function tutup(ok){
      if(sudahSelesai) return;
      sudahSelesai = true;
      try{ ws.close(); }catch(e){}
      selesai(ok);
      resolve();
    }

    ws.onopen = function(){
      // 1. Kirim Config
      let config = "X-Timestamp:" + new Date().toISOString() + "\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n{\"context\":{\"synthesis\":{\"audio\":{\"metadataOptions\":{\"sentenceBoundaryEnabled\":false,\"wordBoundaryEnabled\":false},\"outputFormat\":\"audio-24khz-48kbitrate-mono-mp3\"}}}}";
      ws.send(config);

      // 2. Kirim SSML - GADIS INDONESIA
      let ssml = "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='id-ID'><voice name='id-ID-GadisNeural'><prosody rate='+0%' pitch='+0Hz'>" + teks.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;") + "</prosody></voice></speak>";
      let msg = "X-RequestId:" + connectionId + "\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:" + new Date().toISOString() + "\r\nPath:ssml\r\n\r\n" + ssml;
      ws.send(msg);
    };

    ws.onmessage = function(e){
      if(typeof e.data === "string"){
        if(e.data.includes("Path:turn.end")){
          // Dah habis, gabung audio
          if(audioChunks.length > 0){
            let blob = new Blob(audioChunks, {type:"audio/mpeg"});
            let url = URL.createObjectURL(blob);
            if(audioMulut) audioMulut.pause();
            audioMulut = new Audio(url);
            audioMulut.onended = ()=>{ tutup(true); };
            audioMulut.onerror = ()=>{ tutup(false); };
            audioMulut.play().catch(()=> tutup(false));
          } else {
            tutup(false);
          }
        }
      } else {
        // Data binary audio
        let data = e.data;
        let bytes = new Uint8Array(data);
        // Cari header \r\n\r\n - lepas tu baru audio
        let headerEnd = -1;
        for(let i=0;i<bytes.length-3;i++){
          if(bytes[i]===13 && bytes[i+1]===10 && bytes[i+2]===13 && bytes[i+3]===10){ headerEnd = i+4; break; }
        }
        if(headerEnd !== -1 && bytes.length > headerEnd + 2){
          let teksHeader = new TextDecoder().decode(bytes.slice(0, headerEnd));
          if(teksHeader.includes("Path:audio")){
            audioChunks.push(data.slice(headerEnd));
          }
        }
      }
    };

    ws.onerror = ()=> tutup(false);
    // Timeout 8 detik kalau Edge tidur
    setTimeout(()=>{ if(!sudahSelesai) tutup(false); }, 8000);
  });
}

// Fallback Google kalau Edge gagal - biar tak diam
function bicaraGoogle(teks, selesai){
  let url = "https://translate.google.com/translate_tts?ie=UTF-8&tl=id&client=tw-ob&q=" + encodeURIComponent(teks);
  if(audioMulut) audioMulut.pause();
  audioMulut = new Audio(url);
  audioMulut.onended = ()=> selesai(true);
  audioMulut.onerror = ()=> selesai(false);
  audioMulut.play().catch(()=> selesai(false));
}

function potongAyat(teks){
  let hasil = [];
  let potongan = teks.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [teks];
  for(let p of potongan){
    p = p.trim();
    if(!p) continue;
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
  if(antrianMulut.length === 0) return;
  lagiNgomong = true;
  let teks = antrianMulut.shift();
  let ok = false;
  // Cuba Edge Gadis dulu
  await bicaraEdge(teks, (hasil)=>{ ok = hasil; });
  if(!ok){
    // Kalau Edge gagal, pakai Google
    await new Promise(res=> bicaraGoogle(teks, ()=>res()));
  }
  lagiNgomong = false;
  setTimeout(mainAntrian, 200);
}

function bicara(teks){
  teks = String(teks || "").replace(/\bWA Kak[^\n]*/gi, "").replace(/\bWA\b[^\n]*/gi, "").replace(/\bTelpon[^\n]*/gi, "").replace(/\bTelepon[^\n]*/gi, "").replace(/https?:\/\/wa\.me\/\S+/gi, "").replace(/\+62[\d\s\-()]+/g, "").replace(/\b08\d{8,13}\b/g, "").replace(/\s+/g, " ").trim();
  if(!teks) return;
  if(audioMulut) audioMulut.pause();
  if("speechSynthesis" in window) window.speechSynthesis.cancel();
  antrianMulut = [];
  lagiNgomong = false;
  antrianMulut = potongAyat(teks);
  mainAntrian();
}

window.tesSuara = function(){ bicara("Halo Bos, kenalin aku Gadis. Aku asistennya Bos sekarang. Suaraku udah kayak orang Indonesia beneran kan Bos?"); }
