// otak-kecil.js - V6 Bersih
// Alur: Sapaan -> Singkat -> Live -> Nalar -> Fakta -> NULL (Groq)
// Aturan: Tidak boleh bicara, cuma return.

async function fikirKecil(teks) {
  if (!teks) return null;

  // 1. SAPAAN - dari sapaan.js
  if (typeof otakSapaan === "function") {
    const s = otakSapaan(teks);
    if (s) {
      if (!s.sisaPerintah) return s.teks;

      const isi = await cariIsi(s.sisaPerintah);
      if (!isi) return { teks: s.teks, sisaPerintah: s.sisaPerintah, isSapaan: true };

      if (typeof isi === "object" && isi.gambar) {
        return { teks: s.teks + ", " + isi.teks, gambar: isi.gambar };
      }
      return s.teks + " " + (typeof isi === "string" ? isi : isi.teks);
    }
  }

  return cariIsi(teks);
}

async function cariIsi(teks) {
  if (!teks) return null;
  const t = teks.toLowerCase().trim();
  const tNempel = t.replace(/\s+/g, "");
  const pertama = t.split(/\s+/)[0] || "";

  // 2. SINGKAT
  if (pertama === "ok" || pertama === "oke" || pertama === "siap" || tNempel.includes("okedeh")) {
    return "Siap Bos.";
  }
  if (tNempel === "baik" || tNempel === "baiklah") return "Siap Bos.";
  if (tNempel.includes("haha") || tNempel.includes("hehe") || tNempel.includes("lucu")) {
    return "Hehe iya Bos.";
  }
  if (tNempel.includes("kamusiapa") || tNempel.includes("namakamu") || (tNempel.includes("siapa") && tNempel.includes("kamu"))) {
    return "Saya MAVIX Bos, asisten Bos.";
  }
  if (tNempel.includes("lagiapa") || (tNempel.includes("lagi") && tNempel.includes("ngapain"))) {
    return "Lagi siap-siap bantu Bos.";
  }

  // 3. LIVE
  if (typeof otakLive === "function") {
    try {
      const live = await otakLive(teks);
      if (live) {
        if (typeof live === "object" && live.gambar) return live;
        return typeof live === "string" ? live : live.teks;
      }
    } catch (e) {}
  }

  // 4. NALAR
  if (typeof fikirNalar === "function") {
    try {
      const nalar = await fikirNalar(teks);
      if (nalar) return nalar;
    } catch (e) {}
  }

  // 5. FAKTA
  if (typeof otakFakta === "function") {
    try {
      const fakta = await otakFakta(teks);
      if (fakta && fakta.jawaban && fakta.sumber !== "Tidak ada") {
        let jawab = fakta.jawaban.split(". ").slice(0, 2).join(". ");
        if (!jawab.endsWith(".")) jawab += ".";
        return jawab + " Menurut " + fakta.sumber + " ya Bos?";
      }
    } catch (e) {}
  }

  return null;
}

window.fikirKecil = fikirKecil;
window.otakKecil = fikirKecil;
window.otakKecilFinal = fikirKecil;
