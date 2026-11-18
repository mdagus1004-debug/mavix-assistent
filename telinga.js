// TELINGA - Yang dengar aja, dengar -> kasih ke OTAK
const GROQ_API_KEY_TELINGA = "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";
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
    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { "Authorization": "Bearer " + GROQ_API_KEY_TELINGA }, body: form });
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