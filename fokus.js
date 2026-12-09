// fokus.js - TUKANG KUNCI + LEMPAR - SATU JALAN
// Patokan: Router harus satu jalan keluar masuk dari sini.
// Alur: Telinga -> Router -> Fokus -> Router -> Otak Kecil / Otak Depan -> Router -> Fokus -> Router -> Mulut
// Fokus TIDAK mikir, TIDAK jawab sendiri. Dia cuma kunci + lempar ke sumber.
// Total 24 pintu, tidak ada Kelompok 3 lagi.
// Kelompok 1 - 17 Pengetahuan + Jadwal
// Kelompok 2 - 7 Live
// Semua sumber cuma URL, tidak pakai ID, tidak pakai key,
// kecuali yang memang punya Bos sendiri macam jadwal / lemari.
// File ini MODULE

let kunciSekarang = null; // null = normal, ada isi = terkunci di 1 pintu

// ================= PINTU KAKU =================
// Harus kata baku, tidak boleh nebak.
// Kata buka, Embedder tidak ikut campur.
const DAFTAR_PINTU = {
  // Kelompok 1 - 17 Pengetahuan + Jadwal
  "buka wikipedia": "wikipedia",
  "buka wikidata": "wikidata",
  "buka wiktionary": "wiktionary",
  "buka wikisource": "wikisource",
  "buka wikibooks": "wikibooks",
  "buka kbbi": "kbbi",
  "buka arxiv": "arxiv",
  "buka pubmed": "pubmed",
  "buka crossref": "crossref",
  "buka doaj": "crossref",
  "buka open library": "open-library",
  "buka gutenberg": "open-library",
  "buka open food facts": "open-food-facts",
  "buka rest countries": "rest-countries",
  "buka world bank": "world-bank",
  "buka themealdb": "themealdb",
  "buka gbif": "gbif",
  "buka wikivoyage": "wikivoyage",
  "buka jadwal": "jadwal",
  // Kelompok 2 - 7 Live
  "buka berita": "berita",
  "buka bmkg": "bmkg",
  "buka open-meteo": "open-meteo",
  "buka openstreetmap": "openstreetmap",
  "buka kurs": "kurs",
  "buka pesawat": "pesawat",
  "buka eonet": "eonet",
};

// Pintu keluar, kaku, cuma 1 saja
const DAFTAR_KELUAR = ["balik normal"];

const NAMA_PINTU = {
  "wikipedia": "Wikipedia",
  "wikidata": "Wikidata",
  "wiktionary": "Wiktionary",
  "wikisource": "Wikisource",
  "wikibooks": "Wikibooks",
  "kbbi": "KBBI",
  "arxiv": "arXiv",
  "pubmed": "PubMed",
  "crossref": "Crossref / DOAJ",
  "open-library": "Open Library / Gutenberg",
  "open-food-facts": "Open Food Facts",
  "rest-countries": "REST Countries",
  "world-bank": "World Bank",
  "themealdb": "TheMealDB",
  "gbif": "GBIF",
  "wikivoyage": "Wikivoyage",
  "jadwal": "Jadwal",
  "berita": "Berita",
  "bmkg": "BMKG",
  "open-meteo": "Open-Meteo",
  "openstreetmap": "OpenStreetMap",
  "kurs": "Kurs",
  "pesawat": "Pesawat",
  "eonet": "EONET",
};

// ================= AMBIL DARI SUMBER - CUMA URL =================
// Di dalam bebas, boleh embedder bantu cari arah pertanyaan.
// Di sini teks Bos jadi kata kunci untuk URL sumbernya.
// Kalau URL macet, balik "[Nama] terkendala."
// Kalau tidak ketemu, balik "" saja, nanti cekFokus yang tukar jadi "Di [Nama] tidak ketemu..."
async function ambilDariSumber(pintu, teks) {
  const kataKunci = encodeURIComponent(teks);
  const nama = NAMA_PINTU[pintu] || pintu;
  try {
    if (pintu === "wikipedia") {
      const jawab = await fetch(`https://id.wikipedia.org/api/rest_v1/page/summary/${kataKunci}`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const data = await jawab.json();
      if (data.extract) return data.extract;
      return "";
    }
    if (pintu === "wikidata") {
      const jawab = await fetch(`https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${kataKunci}&language=id&format=json&origin=*`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const data = await jawab.json();
      const ketemu = data.search && data.search[0];
      if (ketemu) return `${ketemu.label} - ${ketemu.description || ""} (${ketemu.id})`;
      return "";
    }
    if (pintu === "wiktionary") {
      const jawab = await fetch(`https://id.wiktionary.org/api/rest_v1/page/summary/${kataKunci}`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const data = await jawab.json();
      if (data.extract) return data.extract;
      return "";
    }
    if (pintu === "wikisource") {
      const jawab = await fetch(`https://id.wikisource.org/api/rest_v1/page/summary/${kataKunci}`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const data = await jawab.json();
      if (data.extract) return data.extract;
      return "";
    }
    if (pintu === "wikibooks") {
      const jawab = await fetch(`https://id.wikibooks.org/api/rest_v1/page/summary/${kataKunci}`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const data = await jawab.json();
      if (data.extract) return data.extract;
      return "";
    }
    if (pintu === "kbbi") {
      const jawab = await fetch(`https://kbbi.kemdikbud.go.id/entri/${kataKunci}`);
      if (!jawab.ok) return `${nama} terkendala.`;
      return `Bos, ini dari KBBI untuk "${teks}", Bos buka: https://kbbi.kemdikbud.go.id/entri/${kataKunci}`;
    }
    if (pintu === "arxiv") {
      const jawab = await fetch(`https://export.arxiv.org/api/query?search_query=all:${kataKunci}&max_results=1`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const tulisan = await jawab.text();
      const cocok = tulisan.match(/<title>([\s\S]*?)<\/title>/);
      if (cocok) return cocok[1].trim();
      return "";
    }
    if (pintu === "pubmed") {
      const jawab = await fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${kataKunci}&retmode=json`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const data = await jawab.json();
      const id = data.esearchresult && data.esearchresult.idlist && data.esearchresult.idlist[0];
      if (id) return `PubMed ketemu ID: ${id}. Bos buka: https://pubmed.ncbi.nlm.nih.gov/${id}/`;
      return "";
    }
    if (pintu === "crossref") {
      const jawab = await fetch(`https://api.crossref.org/works?query=${kataKunci}&rows=1`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const data = await jawab.json();
      const ketemu = data.message && data.message.items && data.message.items[0];
      if (ketemu) return `${ketemu.title ? ketemu.title[0] : ""} - DOI: ${ketemu.DOI || ""}`;
      return "";
    }
    if (pintu === "open-library") {
      const jawab = await fetch(`https://openlibrary.org/search.json?q=${kataKunci}&limit=1`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const data = await jawab.json();
      const ketemu = data.docs && data.docs[0];
      if (ketemu) return `${ketemu.title || ""} - ${ketemu.author_name ? ketemu.author_name.join(", ") : ""}`;
      return "";
    }
    if (pintu === "open-food-facts") {
      const jawab = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${kataKunci}&search_simple=1&action=process&json=1&page_size=1`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const data = await jawab.json();
      const ketemu = data.products && data.products[0];
      if (ketemu) return `${ketemu.product_name || ""} - ${ketemu.brands || ""}`;
      return "";
    }
    if (pintu === "rest-countries") {
      const jawab = await fetch(`https://restcountries.com/v3.1/name/${kataKunci}?fullText=true`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const data = await jawab.json();
      const ketemu = Array.isArray(data) ? data[0] : null;
      if (ketemu) return `${ketemu.name.common} - Ibu kota: ${ketemu.capital ? ketemu.capital[0] : "-"}, Penduduk: ${ketemu.population}`;
      return "";
    }
    if (pintu === "world-bank") {
      const jawab = await fetch(`https://api.worldbank.org/v2/country/${kataKunci}?format=json`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const data = await jawab.json();
      const ketemu = data[1] && data[1][0];
      if (ketemu) return `${ketemu.name} - Ibu kota: ${ketemu.capitalCity}, Wilayah: ${ketemu.region ? ketemu.region.value : "-"}`;
      return "";
    }
    if (pintu === "themealdb") {
      const jawab = await fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${kataKunci}`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const data = await jawab.json();
      const ketemu = data.meals && data.meals[0];
      if (ketemu) return `${ketemu.strMeal} - ${ketemu.strArea} - ${ketemu.strCategory}`;
      return "";
    }
    if (pintu === "gbif") {
      const jawab = await fetch(`https://api.gbif.org/v1/species/search?q=${kataKunci}&limit=1`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const data = await jawab.json();
      const ketemu = data.results && data.results[0];
      if (ketemu) return `${ketemu.scientificName || ""} - ${ketemu.rank || ""}`;
      return "";
    }
    if (pintu === "wikivoyage") {
      const jawab = await fetch(`https://id.wikivoyage.org/api/rest_v1/page/summary/${kataKunci}`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const data = await jawab.json();
      if (data.extract) return data.extract;
      return "";
    }
    // Berita: ada URLnya, gratis, tidak usah ke Otak Depan
    if (pintu === "berita") {
      const jawab = await fetch(`https://news.google.com/rss/search?q=${kataKunci}&hl=id&gl=ID&ceid=ID:id`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const tulisan = await jawab.text();
      const cocok = tulisan.match(/<item>[\s\S]*?<title>([\s\S]*?)<\/title>/);
      if (cocok) return cocok[1].trim();
      return "";
    }
    if (pintu === "bmkg") {
      const jawab = await fetch(`https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const data = await jawab.json();
      const ketemu = data.Infogempa && data.Infogempa.gempa;
      if (ketemu) return `Gempa terakhir BMKG: ${ketemu.Magnitude} - ${ketemu.Wilayah} - ${ketemu.Tanggal} ${ketemu.Jam}`;
      return "";
    }
    if (pintu === "open-meteo") {
      // Indonesia, Jakarta, Bahasa Indonesia
      const jawab = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=-6.2&longitude=106.84&current=temperature_2m,weather_code&timezone=Asia%2FJakarta`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const data = await jawab.json();
      if (data.current) return `Cuaca sekarang (Jakarta): ${data.current.temperature_2m}°C, kode cuaca: ${data.current.weather_code}`;
      return "";
    }
    if (pintu === "openstreetmap") {
      const jawab = await fetch(`https://nominatim.openstreetmap.org/search?q=${kataKunci}&format=json&limit=1`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const data = await jawab.json();
      const ketemu = data[0];
      if (ketemu) return `${ketemu.display_name} - Lat: ${ketemu.lat}, Lon: ${ketemu.lon}`;
      return "";
    }
    if (pintu === "kurs") {
      const jawab = await fetch(`https://open.er-api.com/v6/latest/USD`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const data = await jawab.json();
      if (data.rates) return `Kurs USD sekarang: IDR ${data.rates.IDR}, MYR ${data.rates.MYR}, SGD ${data.rates.SGD}`;
      return "";
    }
    // Pesawat: ada URLnya, gratis, tidak usah ke Otak Depan
    if (pintu === "pesawat") {
      const jawab = await fetch(`https://opensky-network.org/api/states/all`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const data = await jawab.json();
      const total = data.states ? data.states.length : 0;
      if (total > 0) return `Pesawat yang lagi terbang sekarang: ${total} pesawat. Bos cari kode pesawat, contoh "GIA", saya cekkan.`;
      return "";
    }
    if (pintu === "eonet") {
      const jawab = await fetch(`https://eonet.gsfc.nasa.gov/api/v3/events?limit=1`);
      if (!jawab.ok) return `${nama} terkendala.`;
      const data = await jawab.json();
      const ketemu = data.events && data.events[0];
      if (ketemu) return `${ketemu.title} - ${ketemu.categories ? ketemu.categories[0].title : ""}`;
      return "";
    }
  } catch (salah) {
    console.log("fokus: sumber salah:", salah);
    return `${NAMA_PINTU[pintu] || pintu} terkendala.`;
  }
  return "";
}

// ================= FUNGSI UTAMA - SATU JALAN =================
// Dipanggil Router paling pertama, dan Router balik lewat sini juga.
// Wajib balik ke Router, ada atau tidak ada, tidak boleh diam.
async function cekFokus(teksAsli) {
  if (!teksAsli) return null;
  const teks = String(teksAsli).trim();
  if (!teks) return null;
  const teksKecil = teks.toLowerCase().trim();

  // 1. Pintu keluar - kaku, cuma "balik normal"
  if (DAFTAR_KELUAR.includes(teksKecil)) {
    kunciSekarang = null;
    return { teks: `Balik normal.`, fokus: null };
  }

  // 2. Pintu masuk / pindah - kaku, langsung pindah, tidak perlu keluar dulu
  if (DAFTAR_PINTU[teksKecil]) {
    kunciSekarang = DAFTAR_PINTU[teksKecil];
    return { teks: `${NAMA_PINTU[kunciSekarang]} terbuka.`, fokus: kunciSekarang };
  }

  // 2b. Kalau Bos bilang "buka ..." tapi belakangnya bukan nama pintu
  // Ini perintah pindah yang gagal, bukan cari kata. Jangan dicari, jangan lepas kunci.
  if (teksKecil.startsWith("buka ")) {
    const kataPintu = teksKecil.slice(5).trim();
    if (kunciSekarang) {
      return { teks: `Tidak ada pintu '${kataPintu}', masih di ${NAMA_PINTU[kunciSekarang]}, Bos.`, fokus: kunciSekarang };
    }
    return { teks: `Tidak ada pintu '${kataPintu}', Bos.`, fokus: null };
  }

  // 3. Kalau sudah terkunci, kunci terus, tidak keluar sendiri, tidak lari ke mana-mana lagi
  if (kunciSekarang) {
    // Cuma Jadwal saja yang minta Router lempar ke Otak Depan.
    // Sebab Jadwal tidak ada URL luar, itu punya Bos sendiri.
    // Berita dan Pesawat ada URLnya, jadi sudah diambil di bawah, tidak ke Otak Depan.
    if (kunciSekarang === "jadwal") {
      return { teks: "", fokus: kunciSekarang, teruskanKe: "otak-depan" };
    }

    const hasil = await ambilDariSumber(kunciSekarang, teks);

    // Wajib balik ke Router, ada atau tidak ada, tidak boleh diam
    if (hasil) {
      return { teks: hasil, fokus: kunciSekarang };
    }
    return { teks: `Di ${NAMA_PINTU[kunciSekarang]} tidak ketemu "${teks}".`, fokus: kunciSekarang };
  }

  // 4. Kalau belum kunci + bukan pintu, baru boleh balik null ke Router
  // Null di sini saja yang artinya "bukan urusan Fokus, Router teruskan ke Otak Kecil".
  // Kalau sudah kunci, null tidak boleh lagi.
  return null;
}

function ambilKunciSekarang() {
  return kunciSekarang;
}

function keluarFokus() {
  kunciSekarang = null;
}

export { cekFokus, ambilKunciSekarang, keluarFokus };
