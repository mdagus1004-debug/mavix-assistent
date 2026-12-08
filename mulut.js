<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>MAVIXINTESIX - SUARA</title>
<style>
* { margin:0; padding:0; box-sizing:border-box; font-family:sans-serif; }
body { height:100vh; overflow:hidden; background:#000; }
#layar-suara{ position:fixed; top:0; left:0; width:100%; height:100%; overflow:hidden; cursor:pointer; background:#000; display:flex; justify-content:center; align-items:center; touch-action:none; -webkit-user-select:none; user-select:none; }
#muka-robot, #muka-robot-2, #video-diam, #video-ngomong{
  width:100%; height:100%; object-fit:cover; position:absolute; top:0; left:0;
  opacity:0; transition:opacity 0.18s ease; pointer-events:none;
  background:#000;
}
#muka-robot.on, #muka-robot-2.on, #video-diam.on, #video-ngomong.on{ opacity:1; }
#layar-suara.nahan{ filter:brightness(1.2); }
#petunjuk{ position:absolute; bottom:20px; left:0; width:100%; text-align:center; color:#fff; font-size:14px; text-shadow:0 0 10px #000; opacity:0.8; pointer-events:none; z-index:10; }
#layarJadwal{
  position:absolute; top:0; left:0; width:100%; height:100%; z-index:20;
  background:#E8ECEF; color:#0A1220;
  padding:24px 16px; display:none; overflow:auto;
}
#layarJadwal.muncul{ display:block; }
#layarJadwal button{
  -webkit-touch-callout:none;
  -webkit-user-select:none;
  user-select:none;
  touch-action:none;
}
#bannerTahan{
  display:none; text-align:center; padding:12px; border-radius:12px;
  margin-bottom:12px; font-weight:bold; color:#0A1220;
}
@media (min-width:768px) and (orientation:landscape){
  #muka-robot, #muka-robot-2, #video-diam, #video-ngomong{
    width:auto;
    height:100%;
    aspect-ratio:9/16;
    left:50%;
    transform:translateX(-50%);
    object-fit:cover;
  }
}
</style>
</head>
<body>
<div id="layar-suara">
  <video id="video-diam" src="verra-diam.mp4" poster="verra-diam.jpg" autoplay muted loop playsinline preload="auto" class="on"></video>
  <video id="video-ngomong" src="verra-ngomong.mp4" poster="verra-diam.jpg" muted loop playsinline preload="none"></video>
  <img id="muka-robot" src="verra-diam.jpg">
  <img id="muka-robot-2" src="verra-diam.jpg">
  <img id="gambar-satelit" style="display:none; position:absolute; top:0; left:0; width:100%; height:100%; object-fit:contain; z-index:5; background:#000;">
  <div id="layarJadwal" onclick="event.stopPropagation()" onpointerdown="event.stopPropagation()" onpointerup="event.stopPropagation()" onpointercancel="event.stopPropagation()"></div>
  <div id="petunjuk">Tahan untuk bicara | Sentuh cepat untuk lanjut</div>
</div>
<script>
window.MAVIX = window.MAVIX || {};
window.MAVIX.sedangNgomong = false;
window.MAVIX.sedangJeda = false;
window.MAVIX.mode = localStorage.getItem('modeMavix') || "NGOBROL";
window.MAVIX.suaraAktif = localStorage.getItem('suaraAktif') || "verra";
window.MAVIX.ekspresi = "diam";
window.MAVIX.sedangKedip = false;
['senang','sedih','kaget','marah','takut','mikir','diam','ngantuk','tidur'].forEach(n=>{
  const a = new Image(); a.src = 'mavix-' + n + '.jpg';
  const b = new Image(); b.src = 'verra-' + n + '.jpg';
});
</script>
<script src="otak-ingatan.js"></script>
<script src="sapaan.js"></script>
<script src="otak-nalar.js"></script>
<script src="otak-fakta.js"></script>
<script src="otak-live.js"></script>
<script src="otak-kecil.js"></script>
<script src="mulut.js"></script>
<script src="telinga.js"></script>
<script src="otak-depan.js"></script>
<script>
const mukaEl = document.getElementById('muka-robot');
const mukaEl2 = document.getElementById('muka-robot-2');
const videoDiam = document.getElementById('video-diam');
const videoBicara = document.getElementById('video-ngomong');
let mukaAktif = mukaEl;
let timerBersih = null;
function prefixKarakter(){
  const s = (window.MAVIX && window.MAVIX.suaraAktif) || 'verra';
  if (String(s).toLowerCase().includes('mavix') || String(s).toLowerCase().includes('mavis') || String(s).toLowerCase().includes('mavik')) return 'mavix';
  return 'verra';
}
function fileKarakter(nama){
  return prefixKarakter() + '-' + nama + '.jpg';
}
function videoKarakter(nama){
  return prefixKarakter() + '-' + nama + '.mp4';
}
function setVideoKarakter(videoEl, nama){
  const srcBaru = videoKarakter(nama);
  const srcLama = videoEl.getAttribute('src') || '';
  if (!srcLama.endsWith(srcBaru)){
    videoEl.pause();
    videoEl.setAttribute('src', srcBaru);
    videoEl.setAttribute('poster', prefixKarakter() + '-diam.jpg');
    try { videoEl.load(); } catch(e) {}
  }
}
// NEMPEL TERUS: bungkus setSuara dari mulut.js biar kesimpen di HP
(function(){
  const asli = window.setSuara || (window.MAVIX && window.MAVIX.setSuara);
  if (!asli) return;
  const bungkus = function(nama){
    const hasil = asli(nama);
    try {
      const s = String(nama || '').toLowerCase();
      const fix = s.includes('mavix') || s.includes('mavis') ? 'mavix' : 'verra';
      window.MAVIX.suaraAktif = fix;
      localStorage.setItem('suaraAktif', fix);
    } catch(e) {}
    return hasil;
  };
  window.setSuara = bungkus;
  if (window.MAVIX) window.MAVIX.setSuara = bungkus;
})();
// Samain video awal sama suara yang kesimpen
try {
  const p = prefixKarakter();
  videoDiam.setAttribute('src', p + '-diam.mp4');
  videoDiam.setAttribute('poster', p + '-diam.jpg');
  videoBicara.setAttribute('src', p + '-ngomong.mp4');
  videoBicara.setAttribute('poster', p + '-diam.jpg');
  mukaEl.src = p + '-diam.jpg';
  mukaEl2.src = p + '-diam.jpg';
  videoDiam.load();
} catch(e) {}
videoDiam.addEventListener('error', ()=>{ tampilGambar(fileKarakter('diam')); });
videoBicara.addEventListener('error', ()=>{ tampilGambar(fileKarakter('diam')); });
function bersihinYangLama(kecuali){
  clearTimeout(timerBersih);
  timerBersih = setTimeout(()=>{
    [mukaEl, mukaEl2, videoDiam, videoBicara].forEach(el=>{
      if (el !== kecuali) el.classList.remove('on');
    });
    if (videoDiam !== kecuali) videoDiam.pause();
    if (videoBicara !== kecuali) videoBicara.pause();
  }, 200);
}
function tampilGambar(src){
  const baru = (mukaAktif === mukaEl) ? mukaEl2 : mukaEl;
  const imgCek = new Image();
  imgCek.onload = ()=>{
    if (baru.getAttribute('src') !== src) baru.src = src;
    mukaAktif = baru;
    baru.classList.add('on');
    bersihinYangLama(baru);
  };
  imgCek.onerror = ()=>{
    if (src !== 'mavix-diam.jpg' && src !== 'verra-diam.jpg') tampilGambar(fileKarakter('diam'));
  };
  imgCek.src = src;
  if (imgCek.complete && imgCek.naturalWidth > 0) imgCek.onload();
}
function tampilVideo(video){
  video.play().catch(()=>{ tampilGambar(fileKarakter('diam')); });
  video.classList.add('on');
  bersihinYangLama(video);
}
function gantiMuka(nama){
  window.MAVIX.ekspresi = nama;
  mulaiHitungTidur();
  if (nama === 'diam'){ setVideoKarakter(videoDiam, 'diam'); tampilVideo(videoDiam); return; }
  if (nama === 'ngomong'){ setVideoKarakter(videoBicara, 'ngomong'); tampilVideo(videoBicara); return; }
  if (nama === 'diam-gambar'){ tampilGambar(fileKarakter('diam')); return; }
  tampilGambar(fileKarakter(nama));
}
const gambarSatelitEl = document.getElementById('gambar-satelit');
let timerGambarSatelit = null;
function tampilkanGambar(url){
  if(!url || !gambarSatelitEl) return;
  clearTimeout(timerGambarSatelit);
  gambarSatelitEl.src = url;
  gambarSatelitEl.style.display = 'block';
  timerGambarSatelit = setTimeout(()=>{
    gambarSatelitEl.style.display = 'none';
    gambarSatelitEl.src = '';
  }, 15000);
}
window.tampilkanGambar = tampilkanGambar;
if(gambarSatelitEl){
  gambarSatelitEl.addEventListener('click', (e)=>{
    e.stopPropagation();
    clearTimeout(timerGambarSatelit);
    gambarSatelitEl.style.display = 'none';
    gambarSatelitEl.src = '';
    gantiMuka('diam');
  });
}
window.MAVIX.jagaMuka = function(nama){
  if (nama === 'diam' && window.MAVIX.sedangNgomong && window.MAVIX.sedangJeda){
    gantiMuka('diam-gambar');
    return;
  }
  if (nama === 'diam' && window.MAVIX.sedangNgomong && !window.MAVIX.sedangJeda) return;
  gantiMuka(nama);
};
function deteksiEkspresi(teks, emosiSuaraKamu){
  if (!teks) return 'senang';
  const t = teks.toLowerCase();
  if (t.includes('sedih') || t.includes('meninggal') || t.includes('sakit') || t.includes('capek') || t.includes('kecewa') || t.includes('nangis')) return 'sedih';
  if (t.includes('marah') || t.includes('kesal') || t.includes('bodo') || t.includes('nyebelin')) return 'marah';
  if (t.includes('kaget') || t.includes('wow') || t.includes('masyaallah') || t.includes('serius') || t.includes('hah') || t.includes('astaga')) return 'kaget';
  if (t.includes('takut') || t.includes('bahaya') || t.includes('hati-hati') || t.includes('hati hati') || t.includes('serem')) return 'takut';
  if (t.includes('mikir') || t.includes('bentar') || t.includes('tunggu') || t.includes('hmm') || t.includes('sebentar')) return 'mikir';
  if (t.includes('senang') || t.includes('hebat') || t.includes('mantap') || t.includes('asyik') || t.includes('haha') || t.includes('luc')) return 'senang';
  if (emosiSuaraKamu === 'sedih' || emosiSuaraKamu === 'marah' || emosiSuaraKamu === 'kaget' || emosiSuaraKamu === 'takut') return emosiSuaraKamu;
  return 'senang';
}
let timerMulut = null;
setTimeout(()=>{ videoBicara.preload = 'auto'; videoBicara.load(); }, 2000);
let timerNgantuk = null;
let timerTidur = null;
function lagiNahanLayar(){
  const layarCek = document.getElementById('layar-suara');
  return layarCek && layarCek.classList.contains('nahan');
}
function mulaiHitungTidur(){
  clearTimeout(timerNgantuk);
  clearTimeout(timerTidur);
  timerNgantuk = setTimeout(jadiNgantuk, 55000);
  timerTidur = setTimeout(jadiTidur, 60000);
}
function jadiNgantuk(){
  if (window.MAVIX.sedangNgomong || lagiNahanLayar()) { mulaiHitungTidur(); return; }
  if (window.MAVIX.ekspresi === 'tidur') return;
  window.MAVIX.ekspresi = 'ngantuk';
  tampilGambar(fileKarakter('ngantuk'));
}
function jadiTidur(){
  if (window.MAVIX.sedangNgomong || lagiNahanLayar()) { mulaiHitungTidur(); return; }
  window.MAVIX.ekspresi = 'tidur';
  tampilGambar(fileKarakter('tidur'));
}
function resetTidur(){
  if (window.MAVIX.ekspresi === 'tidur' || window.MAVIX.ekspresi === 'ngantuk'){ gantiMuka('diam'); return true; }
  mulaiHitungTidur();
  return false;
}
document.addEventListener('mousemove', ()=>{ if (window.MAVIX.ekspresi !== 'tidur' && window.MAVIX.ekspresi !== 'ngantuk') mulaiHitungTidur(); });
mulaiHitungTidur();
</script>
<script>
const URL_ROBOT = "https://mavix-assistant.onrender.com";
function banguninRobot(){
  fetch(URL_ROBOT).then(()=>console.log("Robot masih bangun")).catch(()=>console.log("Robot lagi dibangunin..."));
}
banguninRobot();
setInterval(banguninRobot, 5 * 60 * 1000);
</script>
<script>
const layar = document.getElementById('layar-suara');
const petunjuk = document.getElementById('petunjuk');
let sudahDisapa = false;
let idBicaraTerbaru = 0;
async function sapaBicara(teks){
  if (!teks) return;
  idBicaraTerbaru++;
  const idSaya = idBicaraTerbaru;
  const emosiTerakhir = window.MAVIX.emosiSuaraTerakhir || null;
  const eks = deteksiEkspresi(teks, emosiTerakhir);
  gantiMuka('mikir');
  try {
    if (typeof bicara === "function") await bicara(teks);
  } catch(e) { console.log("sapaBicara error:", e); }
  if (idSaya !== idBicaraTerbaru) return;
  clearInterval(timerMulut);
  gantiMuka(eks);
  setTimeout(()=>{ if (idSaya === idBicaraTerbaru) gantiMuka('diam'); }, 2000);
}
async function kirimKeOtak(teks){
  if (!teks) return;
  if (typeof tanyaKeMAVIX !== 'function') return;
  const jawaban = await tanyaKeMAVIX(teks);
  if (jawaban) {
    const eks = deteksiEkspresi(jawaban, window.MAVIX.emosiSuaraTerakhir);
    gantiMuka(eks);
    setTimeout(()=>{ gantiMuka('diam'); }, 2000);
  } else {
    if (!window.MAVIX.sedangNgomong) gantiMuka('diam');
  }
}
window.kirimKeOtak = kirimKeOtak;
function berhentiBicara(){
  idBicaraTerbaru++;
  if (typeof stopBicara === "function") stopBicara();
  window.MAVIX.sedangNgomong = false;
  window.MAVIX.sedangJeda = false;
  clearInterval(timerMulut);
  window.MAVIX.terakhirBicara = Date.now();
  gantiMuka('diam');
}
function sapaAwal(){
  if (sudahDisapa) return;
  sudahDisapa = true;
  if (petunjuk) petunjuk.style.display = 'none';
  sapaBicara("Assalamualaikum warohmatullohi wa barokatuh, semoga Aulloh memasukkan kita kedalam surga, amiin");
}
function bangunTidurDanSapa(){
  if (window.MAVIX.ekspresi !== 'tidur' && window.MAVIX.ekspresi !== 'ngantuk') return false;
  const lagiTidur = window.MAVIX.ekspresi === 'tidur';
  resetTidur();
  if (!sudahDisapa){
    sudahDisapa = true;
    if (petunjuk) petunjuk.style.display = 'none';
  }
  if (lagiTidur) setTimeout(()=>{ sapaBicara("Maaf, tadi ketiduran"); }, 350);
  return true;
}
layar.addEventListener('pointerdown', (e) => {
  if (window.MAVIX.ekspresi === 'tidur' || window.MAVIX.ekspresi === 'ngantuk'){
    bangunTidurDanSapa();
    return;
  }
  if (!sudahDisapa) { sapaAwal(); return; }
  mulaiHitungTidur();
  layar.classList.add('nahan');
  if (window.mulaiDengerin) window.mulaiDengerin();
});
function lepasTahan(){
  layar.classList.remove('nahan');
  mulaiHitungTidur();
  if (!sudahDisapa) return;
  if (window.berhentiDengerin) window.berhentiDengerin();
}
layar.addEventListener('pointerup', lepasTahan);
layar.addEventListener('pointercancel', lepasTahan);
layar.addEventListener('contextmenu', (e) => e.preventDefault());
</script>
</body>
</html>
