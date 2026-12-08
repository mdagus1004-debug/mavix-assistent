// OTAK NALAR - MAVIX V3.4 - CUMA FIKIR, TIDAK BICARA
// ATURAN BARU: File ini cuma punya fikirNalar. Tidak ada lagi otakKecil di sini.
// otakKecil yang betul cuma ada di otak-kecil.js V5. Kalau duplikat di sini, ketimpa lagi.

function teksLaci(v) {
  if (!v) return "";
  if (Array.isArray(v)) return v.join(", ");
  return String(v);
}

async function ambilTadiSayaBilang(teksSekarang) {
  try {
    const teksSekarangBersih = (teksSekarang || "").toLowerCase().trim();
    const isPertanyaanTadi = (t) => {
      const x = (t || "").toLowerCase();
      return x.includes("tadi saya bilang") || x.includes("tadi aku bilang") || x.includes("tadi gue bilang");
    };
    if (typeof ambilSemuaObrolan === 'function') {
      const semua = await ambilSemuaObrolan();
      const userOnly = semua.filter(c =>
        c.siapa === "user" &&
        c.teks.toLowerCase().trim() !== teksSekarangBersih &&
        !isPertanyaanTadi(c.teks)
      );
      if (userOnly.length) return userOnly[userOnly.length - 1].teks;
      return null;
    }
    if (typeof ambilLimaTerakhir === 'function') {
      const lima = await ambilLimaTerakhir();
      const userOnly = lima.filter(c =>
        c.siapa === "user" &&
        c.teks.toLowerCase().trim() !== teksSekarangBersih &&
        !isPertanyaanTadi(c.teks)
      );
      if (userOnly.length) return userOnly[userOnly.length - 1].teks;
    }
  } catch(e) {}
  return null;
}

async function fikirNalar(teks) {
  if (!teks) return null;
  const tAsli = teks.toLowerCase().trim();
  const t = tAsli.replace(/\s+/g, "");

  if (tAsli.includes("tadi saya bilang") || tAsli.includes("tadi aku bilang") || tAsli.includes("tadi gue bilang")) {
    const terakhir = await ambilTadiSayaBilang(teks);
    if (terakhir) return "Tadi Bos bilang: " + terakhir;
    return "Bos belum bilang apa-apa tadi.";
  }

  const tanyaNama = t.includes("siapanamaku") || t.includes("siapanamasaya") || t.includes("siapasaya") || t.includes("namasayasiapa");
  const tanyaSuka = t.includes("apasayasukai") || t.includes("apayangsayasukai");
  const tanyaHobi = t.includes("apahobisaya") || t.includes("hobisayaapa");
  const tanyaKota = tAsli.includes("saya tinggal di") || t.includes("sayatinggaldimana") || t.includes("dimanatinggalsaya") || t.includes("kotatinggalsaya");
  const tanyaKerja = t.includes("apakerjasaya") || t.includes("kerjasayaapa") || t.includes("pekerjaansayaapa");
  const tanyaPerasaan = tAsli.includes("apa kabar") && tAsli.includes("saya");
  const tanyaSemua = t.includes("apayangkamutahu") || t.includes("tentangsaya");

  const isTanya = tAsli.includes("?") || t.startsWith("apa") || tAsli.includes(" apa ") || t.includes("siapa") || t.includes("berapa") || t.includes("dimana") || t.includes("kapan") || t.includes("kenapa") || t.includes("bagaimana") || t.includes("gimana");
  if (!isTanya) return null;

  if (tanyaNama) {
    const nama = teksLaci(await ambilCatatan("nama"));
    if (nama) return "Nama Bos adalah " + nama + ".";
    return "Bos belum pernah bilang nama Bos ke saya.";
  }
  if (tanyaSuka) {
    const suka = teksLaci(await ambilCatatan("suka"));
    if (suka) return "Bos suka " + suka + ".";
    return "Bos belum pernah bilang Bos suka apa.";
  }
  if (tanyaHobi) {
    const hobi = teksLaci(await ambilCatatan("hobi"));
    if (hobi) return "Hobi Bos adalah " + hobi + ".";
    return "Bos belum pernah bilang hobi Bos.";
  }
  if (tanyaKota) {
    const kota = teksLaci(await ambilCatatan("kota"));
    if (kota) return "Bos tinggal di " + kota + ".";
    return "Bos belum pernah bilang Bos tinggal di mana.";
  }
  if (tanyaKerja) {
    const kerja = teksLaci(await ambilCatatan("pekerjaan"));
    if (kerja) return "Kerja Bos adalah " + kerja + ".";
    return "Bos belum pernah bilang kerja Bos apa.";
  }
  if (tanyaPerasaan) {
    const rasa = teksLaci(await ambilCatatan("perasaan"));
    if (rasa) return "Tadi Bos bilang Bos lagi " + rasa + ". Semoga cepat membaik ya Bos.";
    return "Saya baik Bos. Bos sendiri gimana?";
  }
  if (tanyaSemua) {
    const nama = teksLaci(await ambilCatatan("nama"));
    const suka = teksLaci(await ambilCatatan("suka"));
    const hobi = teksLaci(await ambilCatatan("hobi"));
    const kota = teksLaci(await ambilCatatan("kota"));
    const kerja = teksLaci(await ambilCatatan("pekerjaan"));
    const rasa = teksLaci(await ambilCatatan("perasaan"));
    const mentah = teksLaci(await ambilCatatan("catatan_mentah"));
    let out = "Ini yang saya ingat tentang Bos. ";
    if (nama) out += "Namanya " + nama + ". ";
    if (suka) out += "Sukanya " + suka + ". ";
    if (hobi) out += "Hobinya " + hobi + ". ";
    if (kota) out += "Tinggal di " + kota + ". ";
    if (kerja) out += "Kerjanya " + kerja + ". ";
    if (rasa) out += "Tadi bilangnya lagi " + rasa + ". ";
    if (mentah) out += "Catatan lainnya, " + mentah + ". ";
    if (!nama && !suka && !hobi && !kota && !kerja && !rasa && !mentah) return "Saya belum ingat apa-apa tentang Bos. Ceritakan dulu ya Bos.";
    return out;
  }
  return null;
}

// V3.4: Hanya fikirNalar yang diekspos. Tidak ada lagi otakKecil di sini.
window.fikirNalar = fikirNalar;
