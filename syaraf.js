// syaraf.js - ANAK BUAH OTAK KECIL - 20 PENJAGA - v8 - VERSI WINDOW
// Dipanggil Otak Kecil aja
// Offline 100%, no Fakta, no Live, no Groq
// Gak ada DB sendiri, DB-nya pake db-mesin.js lewat Otak Kecil
// BUDGET 500: Konteks 350 + Sisa 150 untuk jawab = 500
// gabungMalam 800 huruf = 130 token, nyambung ke otak-kecil 350 konteks

window.MAVIX = window.MAVIX || {};

// === 1. SIMPAN OTOMATIS ===
function simpanOtomatis(isi) {
  if (!isi || isi.length < 3) return null;
  return { isi, waktu: Date.now(), status: 'antrian' };
}

// === 2. TURUNIN YANG LAMA ===
function turuninYangLama(semua) {
  const sekarang = Date.now();
  return semua.map(item => {
    const umurHari = (sekarang - item.waktu) / (1000 * 60 * 60 * 24);
    if (umurHari > 30) item.skor = (item.skor || 1) * 0.5;
    return item;
  });
}

// === 3. SIMPAN TOPIK LAMA ===
function simpanTopikLama(topik) {
  return { topik, status: 'arsip', waktu: Date.now() };
}

// === 4. 3X JADI KEBIASAAN ===
function cekKebiasaan(semua, teksBaru) {
  let hitung = 0;
  for (const s of semua) {
    if (s.isi && teksBaru && s.isi.toLowerCase().includes(teksBaru.toLowerCase().slice(0, 6))) hitung++;
  }
  if (hitung >= 3) return { kebiasaan: true, teks: teksBaru, jumlah: hitung };
  return { kebiasaan: false };
}

// === 5. GABUNG MALAM ===
function gabungMalam(semuaHariIni) {
  if (!semuaHariIni || semuaHariIni.length === 0) return null;
  const gabung = semuaHariIni.map(s => s.isi || s.teks || "").filter(Boolean).join(' | ');
  return {
    ringkasan: gabung.slice(0, 800),
    jumlah: semuaHariIni.length,
    waktu: Date.now()
  };
}

// === 6. JANGAN ULANG ===
function janganUlang(jawabanBaru, jawabanTerakhir) {
  if (!jawabanTerakhir) return jawabanBaru;
  if (jawabanBaru.trim().toLowerCase() === jawabanTerakhir.trim().toLowerCase()) {
    return 'Itu udah aku bilang tadi, Bos.';
  }
  return jawabanBaru;
}

// === 7. PLUS MINUS 1-1 ===
function plusMinus(angka, operasi) {
  if (operasi === 'plus') return angka + 1;
  if (operasi === 'minus') return angka - 1;
  return angka;
}

// === 8. INGATKAN DEADLINE ===
function ingatkanDeadline(semuaJadwal) {
  const sekarang = Date.now();
  const besok = sekarang + 24 * 60 * 60 * 1000;
  return semuaJadwal.filter(j => j.deadline && j.deadline <= besok && j.deadline > sekarang);
}

// === 9. TUTUP HARI ===
function tutupHari(semuaHariIni) {
  return {
    total: semuaHariIni.length,
    belumSelesai: semuaHariIni.filter(s => !s.selesai),
    waktu: Date.now()
  };
}

// === 10. SIAPIN BESOK 3 ===
function siapinBesok3(semuaTugas) {
  const urut = [...semuaTugas].sort((a, b) => (a.deadline || 999999) - (b.deadline || 999999));
  return urut.slice(0, 3);
}

// === 11. SOP ===
function jalaninSOP(namaSOP, daftarSOP) {
  const sop = daftarSOP.find(s => s.nama === namaSOP);
  if (!sop) return null;
  return sop.langkah;
}

// === 12. RINGKAS YANG LAMA ===
function potongUntukRingkasan(teksPanjang) {
  if (!teksPanjang) return [];
  if (teksPanjang.length <= 800) return [teksPanjang];
  const potong = [];
  for (let i = 0; i < teksPanjang.length; i += 800) {
    potong.push(teksPanjang.slice(i, i + 800));
  }
  return potong;
}

// === 13. KASIH ALASAN 1 KALIMAT ===
function potongAlasan(jawaban) {
  if (!jawaban) return jawaban;
  const kalimat = jawaban.split('.').filter(s => s.trim().length > 0);
  if (kalimat.length <= 3) return jawaban;
  return kalimat.slice(0, 3).map(s => s.trim()).join('. ') + '.';
}

// === 14. PECAH CHECKLIST ===
function kunciUrutanChecklist(daftarAcak) {
  return [...daftarAcak].sort((a, b) => (a.nomor || 0) - (b.nomor || 0));
}

// === 15. BENTROK TANYA MANA BENER ===
function cekBentrok(ingatanA, ingatanB) {
  if (!ingatanA || !ingatanB) return null;
  if (ingatanA.isi === ingatanB.isi) return null;
  const baru = ingatanA.waktu > ingatanB.waktu ? ingatanA : ingatanB;
  const lama = ingatanA.waktu > ingatanB.waktu ? ingatanB : ingatanA;
  return { bentrok: true, baru, lama, tanya: 'Yang bener yang mana, Bos? Yang baru atau yang lama?' };
}

// === 16. KASIH SUMBER ===
function formatSumber(pilihanReranker) {
  if (!pilihanReranker || pilihanReranker.length === 0) return '';
  return pilihanReranker.map(p => `Dari: ${new Date(p.waktu).toLocaleDateString('id-ID')} - ${p.isi.slice(0, 40)}`).join('\n');
}

// === 17. TARGET MAX 3 ===
function potongMax3(daftar) {
  return daftar.slice(0, 3);
}

// === 18. PRIVASI DI HP AJA ===
function cekPrivasi(data) {
  const sensitif = ['password', 'kata sandi', 'pin', 'ktp', 'rekening', 'rahasia'];
  const teks = JSON.stringify(data).toLowerCase();
  for (const k of sensitif) {
    if (teks.includes(k)) return { boleh: false, alasan: 'sensitif' };
  }
  return { boleh: true };
}

// === 19. KOREKSI BELAJAR ===
function simpanKoreksi(koreksiBos) {
  return { isi: koreksiBos, jenis: 'koreksi', waktu: Date.now(), ganti: true };
}

// === 20. JAM + TRIGGER ===
function cekJam() {
  const jam = new Date().getHours();
  return { jam, malam: jam >= 21, pagi: jam >= 6 && jam < 10 };
}

window.simpanOtomatis = simpanOtomatis;
window.turuninYangLama = turuninYangLama;
window.simpanTopikLama = simpanTopikLama;
window.cekKebiasaan = cekKebiasaan;
window.gabungMalam = gabungMalam;
window.janganUlang = janganUlang;
window.plusMinus = plusMinus;
window.ingatkanDeadline = ingatkanDeadline;
window.tutupHari = tutupHari;
window.siapinBesok3 = siapinBesok3;
window.jalaninSOP = jalaninSOP;
window.potongUntukRingkasan = potongUntukRingkasan;
window.potongAlasan = potongAlasan;
window.kunciUrutanChecklist = kunciUrutanChecklist;
window.cekBentrok = cekBentrok;
window.formatSumber = formatSumber;
window.potongMax3 = potongMax3;
window.cekPrivasi = cekPrivasi;
window.simpanKoreksi = simpanKoreksi;
window.cekJam = cekJam;

window.MAVIX.simpanOtomatis = simpanOtomatis;
window.MAVIX.turuninYangLama = turuninYangLama;
window.MAVIX.simpanTopikLama = simpanTopikLama;
window.MAVIX.cekKebiasaan = cekKebiasaan;
window.MAVIX.gabungMalam = gabungMalam;
window.MAVIX.janganUlang = janganUlang;
window.MAVIX.plusMinus = plusMinus;
window.MAVIX.ingatkanDeadline = ingatkanDeadline;
window.MAVIX.tutupHari = tutupHari;
window.MAVIX.siapinBesok3 = siapinBesok3;
window.MAVIX.jalaninSOP = jalaninSOP;
window.MAVIX.potongUntukRingkasan = potongUntukRingkasan;
window.MAVIX.potongAlasan = potongAlasan;
window.MAVIX.kunciUrutanChecklist = kunciUrutanChecklist;
window.MAVIX.cekBentrok = cekBentrok;
window.MAVIX.formatSumber = formatSumber;
window.MAVIX.potongMax3 = potongMax3;
window.MAVIX.cekPrivasi = cekPrivasi;
window.MAVIX.simpanKoreksi = simpanKoreksi;
window.MAVIX.cekJam = cekJam;
