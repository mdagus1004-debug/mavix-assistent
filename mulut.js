// MULUT GADIS VIA PROXY
let PROXY_GADIS = "https://mavix-speech.mdagus1004.workers.dev";
let audioMulut = null;
let antrianMulut = [];
let lagiNgomong = false;
function buatId(){ return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c){ var r = Math.random()*16|0, v = c=='x'?r:(r&0x3|0x8); return v.toString(16); }); }
function bicaraEdgeViaProxy(teks, selesai){
  return new Promise((resolve)=>{
    let connectionId = buatId();
    let wsUrl = PROXY_GADIS.replace("https://","wss://") + "?ConnectionId=" + connectionId;
    let ws; try{ ws = new WebSocket(wsUrl); }catch(e){ selesai(false); resolve(); return; }
    ws.binaryType = "arraybuffer"; let audioChunks = []; let sudahSelesai = false;
    function tutup(ok){ if(sudahSelesai) return; sudahSelesai = true; try{ ws.close(); }catch(e){} selesai(ok); resolve(); }
    ws.onopen = function(){
      let config = "X-Timestamp:" + new Date().toISOString() + "\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n{\"context\":{\"synthesis\":{\"audio\":{\"metadataOptions\":{\"sentenceBoundaryEnabled\":false,\"wordBoundaryEnabled\":false},\"outputFormat\":\"audio-24khz-48kbitrate-mono-mp3\"}}}}";
      ws.send(config);
      let ssml = "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='id-ID'><voice name='id-ID-GadisNeural'><prosody rate='+0%' pitch='+0Hz'>" + teks.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;") + "</prosody></voice></speak>";
      let msg = "X-RequestId:" + connectionId + "\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:" + new Date().toISOString() + "\r\nPath:ssml\r\n\r\n" + ssml;
      ws.send(msg);
    };
    ws.onmessage = function(e){
      if(typeof e.data === "string"){ if(e.data.includes("Path:turn.end")){ if(audioChunks.length > 0){ let blob = new Blob(audioChunks, {type:"audio/mpeg"}); let url = URL.createObjectURL(blob); if(audioMulut) audioMulut.pause(); audioMulut = new Audio(url); audioMulut.onended = ()=> tutup(true); audioMulut.onerror = ()=> tutup(false); audioMulut.play().catch(()=> tutup(false)); } else tutup(false); } }
      else { let bytes = new Uint8Array(e.data); let headerEnd = -1; for(let i=0;i<bytes.length-3;i++){ if(bytes[i]===13 && bytes[i+1]===10 && bytes[i+2]===13 && bytes[i+3]===10){ headerEnd = i+4; break; } } if(headerEnd !== -1 && bytes.length > headerEnd + 2){ let teksHeader = new TextDecoder().decode(bytes.slice(0, headerEnd)); if(teksHeader.includes("Path:audio")) audioChunks.push(e.data.slice(headerEnd)); } }
    };
    ws.onerror = ()=> tutup(false); setTimeout(()=>{ if(!sudahSelesai) tutup(false); }, 10000);
  });
}
function bicaraHP(teks){ if(!("speechSynthesis" in window)) return; window.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(teks); const voices = window.speechSynthesis.getVoices(); let pilih = voices.find(v => v.lang === "id-ID" && v.name.toLowerCase().includes("google")) || voices.find(v => v.lang.startsWith("id")); if(pilih) u.voice = pilih; u.lang = "id-ID"; u.rate = 1.0; window.speechSynthesis.speak(u); }
function potongAyat(teks){ let hasil = []; let potongan = teks.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [teks]; for(let p of potongan){ p = p.trim(); if(!p) continue; if(p.length <= 250) hasil.push(p); else { let kata = p.split(" "); let temp = ""; for(let k of kata){ if((temp + " " + k).length > 240){ hasil.push(temp.trim()); temp = k; } else temp += " " + k; } if(temp.trim()) hasil.push(temp.trim()); } } return hasil; }
async function mainAntrian(){ if(lagiNgomong) return; if(antrianMulut.length === 0) return; lagiNgomong = true; let teks = antrianMulut.shift(); let ok = false; await bicaraEdgeViaProxy(teks, (h)=>{ ok = h; }); if(!ok) bicaraHP(teks); lagiNgomong = false; setTimeout(mainAntrian, 200); }
function bicara(teks){ teks = String(teks || "").replace(/\bWA Kak[^\n]*/gi, "").replace(/\bWA\b[^\n]*/gi, "").replace(/\bTelpon[^\n]*/gi, "").replace(/\bTelepon[^\n]*/gi, "").replace(/https?:\/\/wa\.me\/\S+/gi, "").replace(/\+62[\d\s\-()]+/g, "").replace(/\b08\d{8,13}\b/g, "").replace(/\s+/g, " ").trim(); if(!teks) return; if(audioMulut) audioMulut.pause(); if("speechSynthesis" in window) window.speechSynthesis.cancel(); antrianMulut = []; lagiNgomong = false; antrianMulut = potongAyat(teks); mainAntrian(); }
window.tesSuara = function(){ bicara("Halo Bos, kenalin aku Gadis lewat proxy. Sekarang aku udah bisa ngomong di Chrome, gratis pula Bos. Pening dikit tapi worth it kan?"); }
