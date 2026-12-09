// sapaan.js - ANAK BUAH OTAK KECIL - VERSI WINDOW
// Dipanggil Otak Kecil aja, bukan di depan
// Cuma return, tidak boleh bicara sendiri
// EMBEDDING di db-mesin.js, RERANK di Manajer, BUKAN di sini

window.MAVIX = window.MAVIX || {};

let lastTeks = "";
let lastWaktu = 0;
let lastIdx = -1;

function acak(arr) {
  let idx = 0;
  do { idx = Math.floor(Math.random() * arr.length); }
  while (arr.length > 1 && idx === lastIdx);
  lastIdx = idx;
  return arr[idx];
}

function waktuSekarang() {
  const j = new Date().getHours();
  if (j >= 4 && j < 11) return "pagi";
  if (j >= 11 && j < 15) return "siang";
  if (j >= 15 && j < 18) return "sore";
  return "malam";
}

function normalisasiSuara(teks) {
  let t = teks.toLowerCase().trim();
  t = t.replace(/\b(mabix|mafik|mavik|mabik|pabix|fabix|mavic|navix|mafix|mavixx)\b/g, "mavix");
  t = t.replace(/\b(alo|hallo|haloo|helo|halloo)\b/g, "halo");
  t = t.replace(/\b(haai|heyy|hey)\b/g, "hai");
  t = t.replace(/apa\s+khabar/g, "apa kabar");
  t = t.replace(/apa\s+habar/g, "apa kabar");
  t = t.replace(/apa\s+kabar/g, "apa kabar");
  t = t.replace(/salamualaikum/g, "assalamualaikum");
  t = t.replace(/assalam\s+ualaikum/g, "assalamualaikum");
  t = t.replace(/\b(makasi|terima\s+kasih)\b/g, "makasih");
  t = t.replace(/\b(thank\s+you|thanks)\b/g, "makasih");
  t = t.replace(/^(eh+|hmm+|anu|eee+|ah+)\s+/g, "");
  t = t.replace(/[.,!?]+/g, " ").replace(/\s+/g, " ").trim();
  return t;
}

const daftarPembuka = [
  "assalamualaikum warahmatullahi wabarakatuh", "assalamualaikum",
  "selamat pagi", "selamat siang", "selamat sore", "selamat malam",
  "halo mavix", "hai mavix", "hei mavix", "woi mavix",
  "halo bos", "hai bos", "hei bos",
  "halo", "hai", "hei", "woi", "hi", "hello", "yo", "oi",
  "bro", "cuy", "eh", "mavix", "tes", "cek"
];

const daftarKabar = [
  "apa kabar", "kabarmu apa", "kabarnya gimana", "gimanakabar", "bagaimana kabar",
  "kamu baik kah", "kamu baik", "baik kah kamu", "baik kah", "kamu sehat",
  "gimana kamu", "bagaimana kamu", "kamu gimana", "kabar baik",
  "kamu baik baik saja", "kamu sehat kah", "udah makan", "sudah makan",
  "lagi apa", "lagi ngapain", "kamu di mana", "kamu dimana"
];

function ambilSisa(t, daftar) {
  let sisa = t.trim();
  const urut = [...daftar].sort((a, b) => b.length - a.length);
  for (const s of urut) {
    if (sisa.startsWith(s)) {
      sisa = sisa.slice(s.length).trim().replace(/^[\s,.\-]+/, "").trim();
      if (sisa === "" || sisa === "mavix" || sisa === "bos" || sisa === "mavix bos") return "";
      return sisa;
    }
  }
  return "";
}

function ambilSisaTengah(t, kataKunci) {
  for (const k of kataKunci) {
    const idx = t.indexOf(k);
    if (idx >= 0) {
      const sisa = t.slice(idx + k.length).trim().replace(/^[\s,.\-]+/, "").trim();
      if (sisa && sisa !== "mavix" && sisa !== "bos" && sisa !== "mavix bos") return sisa;
    }
  }
  return "";
}

function otakSapaan(teksAsli) {
  if (!teksAsli) return null;
  const tAsli = normalisasiSuara(teksAsli);
  const t = tAsli.replace(/\s+/g, "");
  const sekarang = Date.now();

  if (t.includes("assalamualaikum")) {
    lastTeks = tAsli; lastWaktu = sekarang;
    const sisa = ambilSisa(tAsli, daftarPembuka);
    const jawab = acak(["Waalaikumsalam Bos", "Waalaikumsalam Bos, ada apa Bos?", "Waalaikumsalam warahmatullahi wabarakatuh Bos"]);
    return { teks: jawab, sisaPerintah: sisa, isSapaan: true };
  }

  if (t.includes("selamatpagi") || t.includes("selamatsiang") || t.includes("selamatsore") || t.includes("selamatmalam")) {
    let ucap = "pagi";
    if (t.includes("selamatsiang")) ucap = "siang";
    if (t.includes("selamatsore")) ucap = "sore";
    if (t.includes("selamatmalam")) ucap = "malam";
    const asli = waktuSekarang();
    lastTeks = tAsli; lastWaktu = sekarang;
    const sisa = ambilSisa(tAsli, daftarPembuka);
    let jawab = "";
    if (ucap !== asli) jawab = "Ini sudah " + asli + " Bos, hehe. Ada apa Bos?";
    else jawab = acak(["Selamat " + ucap + " Bos, ada apa Bos?", "Selamat " + ucap + " juga Bos", "Selamat " + ucap + " Bos, mau dibantu apa?"]);
    return { teks: jawab, sisaPerintah: sisa, isSapaan: true };
  }

  const pertama = tAsli.split(/\s+/)[0] || "";
  if (pertama === "halo" || pertama === "hai" || pertama === "hei" || pertama === "woi" || pertama === "hi" || pertama === "hello" || pertama === "yo" || pertama === "oi" || pertama === "bro" || pertama === "cuy" || pertama === "eh" || pertama === "tes" || pertama === "cek" || tAsli === "mavix" || tAsli === "halo mavix" || tAsli === "hai mavix") {
    const haloLagi = (tAsli === lastTeks && (sekarang - lastWaktu) < 30000);
    lastTeks = tAsli; lastWaktu = sekarang;
    const sisa = ambilSisa(tAsli, daftarPembuka);
    let jawab = "";
    if (haloLagi) jawab = acak(["Halo lagi Bos, tadi sudah halo loh hehe", "Halo lagi Bos, aku masih di sini kok", "Iya Bos, aku dengerin kok"]);
    else if (pertama === "tes" || pertama === "cek") jawab = acak(["Tes oke Bos, aku dengerin", "Cek oke Bos, ada apa Bos?", "Siap Bos, tesnya masuk"]);
    else jawab = acak(["Halo Bos, ada apa Bos?", "Halo Bos, mau dibantu apa?", "Halo Bos, kangen ya hehe", "Halo Bos, aku di sini"]);
    return { teks: jawab, sisaPerintah: sisa, isSapaan: true };
  }

  if (t.includes("apakabar") || t.includes("kabarmu") || t.includes("kabarnya") || t.includes("gimanakabar") || t.includes("bagaimanakabar") || t.includes("kabarbaik")) {
    lastTeks = tAsli; lastWaktu = sekarang;
    const sisa = ambilSisa(tAsli, daftarKabar);
    const jawab = acak(["Alhamdulillah baik Bos, kamu gimana Bos?", "Baik Bos, kamu sendiri gimana?", "Baik dong Bos, kamu gimana kabarnya?", "Lumayan Bos, habis nungguin kamu hehe. Kamu gimana?"]);
    return { teks: jawab, sisaPerintah: sisa, isSapaan: true };
  }

  if (t.includes("kamubaik") || t.includes("kamusehat") || (t.includes("baik") && t.includes("kah")) || (t.includes("baik") && t.includes("kamu"))) {
    lastTeks = tAsli; lastWaktu = sekarang;
    const sisa = ambilSisa(tAsli, daftarKabar);
    const jawab = acak(["Aku baik Bos, makasih udah nanya. Kamu gimana Bos?", "Baik Bos, sehat kok. Kamu sehat juga kan?", "Alhamdulillah baik Bos"]);
    return { teks: jawab, sisaPerintah: sisa, isSapaan: true };
  }

  if (t.includes("sehat") || t.includes("gimanakamu") || t.includes("bagaimanakamu")) {
    lastTeks = tAsli; lastWaktu = sekarang;
    const sisa = ambilSisa(tAsli, daftarKabar);
    const jawab = acak(["Sehat Bos, kamu sehat juga kan Bos?", "Sehat dong Bos, kamu gimana?"]);
    return { teks: jawab, sisaPerintah: sisa, isSapaan: true };
  }

  if (t.includes("capek") || t.includes("lelah") || t.includes("sedih") || t.includes("galau") || t.includes("pusing") || t.includes("bete") || t.includes("stress")) {
    lastTeks = tAsli; lastWaktu = sekarang;
    const sisa = ambilSisaTengah(tAsli, ["capek", "lelah", "sedih", "galau", "pusing", "bete", "stress"]);
    const jawab = acak(["Capek ya Bos? Sini cerita aja Bos, aku dengerin", "Waduh Bos capek ya, istirahat dulu Bos", "Sini Bos, cerita aja, aku temenin"]);
    return { teks: jawab, sisaPerintah: sisa, isSapaan: true };
  }

  if (t.includes("dadah") || t.includes("bye") || t.includes("sampaijumpa") || t.includes("selamattinggal") || t.includes("pamitan")) {
    lastTeks = tAsli; lastWaktu = sekarang;
    const sisa = ambilSisaTengah(tAsli, ["dadah", "bye", "sampai jumpa", "selamat tinggal", "pamitan"]);
    const jawab = acak(["Dadah Bos, hati-hati ya", "Dadah Bos, jangan lupa istirahat ya", "Sampai jumpa lagi Bos"]);
    return { teks: jawab, sisaPerintah: sisa, isSapaan: true };
  }

  if (t.includes("makasih") || t.includes("terimakasih") || t.includes("thank")) {
    lastTeks = tAsli; lastWaktu = sekarang;
    const sisa = ambilSisaTengah(tAsli, ["makasih", "terimakasih", "thank"]);
    const jawab = acak(["Sama-sama Bos", "Sama-sama Bos, senang bisa bantu", "Siap Bos, santai aja"]);
    return { teks: jawab, sisaPerintah: sisa, isSapaan: true };
  }

  return null;
}

window.otakSapaan = otakSapaan;
window.MAVIX.otakSapaan = otakSapaan;
window.MAVIX.normalisasiSuara = normalisasiSuara;
window.normalisasiSuara = normalisasiSuara;
