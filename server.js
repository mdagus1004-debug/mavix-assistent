// MAVIX FINAL - OTAK + SUARA 2 LAPIS DI SERVER
// - Model GPT-OSS-120B via Groq
// - SUARA: Lapis 1 Edge via node-edge-tts (gratis, tanpa kunci) -> Lapis 2 APIPedia Edge
// - Semua kunci di process.env, TIDAK ada kunci tulis terus-terang
// - File utama: suara.html
// UPDATE: Terima 6 obrolan + 2 ringkasan (ngobrol + fakta penting) dari otak depan
// UPDATE 2: + Tukang Catat Qwen + Tukang Sortir Aris via Hugging Face, 1 kunci HF_API_KEY
// UPDATE 3: + Petunjuk dari Otak Kecil dibaca di /chat
const express = require('express');
const cors = require('cors');
const path = require('path');
const { EdgeTTS } = require('node-edge-tts');

const app = express();
app.use(cors());
app.options('*', cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(__dirname));

const GROQ_KEY = process.env.GROQ_API_KEY || "";
const APIPEDIA_KEY = process.env.APIPEDIA_API_KEY || "";
const HF_KEY = process.env.HF_API_KEY || "";
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'suara.html'));
});

// /chat - OTAK, Groq
app.post('/chat', async (req, res) => {
  try {
    if (!GROQ_KEY) {
      return res.json({ jawaban: "Maaf Bos, GROQ_API_KEY belum dipasang di Render." });
    }
    const { pesan, message, namaBos, kesukaan, perasaan, mode, riwayat, ringkasan, ringkasanFakta, suara } = req.body || {};
    const pesanTeks = (pesan || message || "").toString().trim();
    if (!pesanTeks) return res.json({ jawaban: "Bos belum ngomong apa-apa." });
    const nama = (namaBos || "Bos").toString();
    const suka = (kesukaan || "").toString();
    const rasa = (perasaan || "").toString();
    const ringkasanTeks = (ringkasan || "").toString().trim();
    const ringkasanFaktaTeks = (ringkasanFakta || "").toString().trim();
    let suaraBersih = String(suara || "vera").toLowerCase();
    if (suaraBersih === 'verra') suaraBersih = 'vera';
    const persona = suaraBersih.includes("mavix") ? "mavix" : "vera";
    const namaPersona = persona === "mavix" ? "MAVIX" : "VERA";
    const gayaPersona = persona === "mavix"
      ? "Kamu adalah MAVIX, cowok tegas, santai, to the point, kayak sahabat cowok. Panggil dirimu Mavix kalau nyebut nama sendiri."
      : "Kamu adalah VERA, cewek lembut, hangat, manja dikit, perhatian. Panggil dirimu Vera kalau nyebut nama sendiri.";
    let aturanMode = "";
    if (mode === "FOKUS") aturanMode = "Mode FOKUS. Jawab singkat, jelas, to the point, tanpa basa-basi.";
    else if (mode === "SANTAI") aturanMode = "Mode SANTAI. Jawab santai, ramah, boleh bercanda ringan.";
    else if (mode === "BACA") aturanMode = "Mode BACA. Jawab singkat, rapi, seperti membacakan buku.";
    else aturanMode = "Mode NGOBROL. Jawab santai, hangat, seperti teman dekat.";
    let infoBos = `nama=${nama}, suka=${suka}, perasaan=${rasa}`;
    if (ringkasanFaktaTeks) {
      infoBos = `FAKTA PENTING TENTANG BOS (jangan dilanggar, jangan dilupakan): ${ringkasanFaktaTeks}`;
    }
    if (ringkasanTeks) {
      infoBos += `\nRINGKASAN NGOBROL TERAKHIR (buat nyambung saja): ${ringkasanTeks}`;
    }
    // BARU v9 - baca petunjuk dari Otak Kecil
    const petunjuk = req.body?.petunjuk || null;
    let teksPetunjuk = "";
    if (petunjuk) {
      teksPetunjuk = "\nPETUNJUK DARI OTAK KECIL (boleh salah, kamu yang putuskan akhir): arah=" + (petunjuk.arah || "umum") + ", skor=" + (petunjuk.skorTerdekat || 0) + ", dekat=" + JSON.stringify(petunjuk.dekat || []) + ", alasan=" + (petunjuk.alasanGagal || "");
    }
    const aturanSistem = `${gayaPersona}
${aturanMode}
${teksPetunjuk}
Aturan:
- Panggil user dengan sebutan Bos.
- Kalau Bos bilang lanjutkan, terus, lanjut, sambung dari CHAT TERAKHIR yang saya beri.
- Kalau Bos bertanya soal dirinya, jawab dari info: ${infoBos}.
- Jangan sebut dirimu AI, robot, atau model bahasa.
- Jangan sebut dirimu ${namaPersona === "MAVIX" ? "Vera" : "Mavix"}. Kamu sekarang ${namaPersona}.
- Bahasa Indonesia santai, jelas, tidak kaku.
- Jangan kasih jawaban panjang kalau tidak diminta.
- Jangan pakai emoji berlebihan.`;
    let historyRaw = Array.isArray(riwayat) ? riwayat.slice(-6) : [];
    if (historyRaw.length && String(historyRaw[historyRaw.length - 1].teks || "").trim() === pesanTeks) {
      historyRaw = historyRaw.slice(0, -1);
    }
    const history = historyRaw.map(x => ({ role: x.siapa === "user" ? "user" : "assistant", content: String(x.teks || "") }));
    const messages = [
      { role: "system", content: aturanSistem },
      ...history,
      { role: "user", content: pesanTeks }
    ];
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + GROQ_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        messages: messages,
        temperature: 0.7,
        max_tokens: mode === "BACA" ? 4000 : 1200
      })
    });
    if (!r.ok) {
      console.log("Groq error:", r.status, await r.text());
      return res.json({ jawaban: "Maaf Bos, otak besar lagi bingung." });
    }
    const d = await r.json();
    const jawaban = d?.choices?.[0]?.message?.content || "Maaf Bos, otak besar lagi bingung.";
    res.json({ jawaban });
  } catch (e) {
    console.log("Error /chat:", e);
    res.json({ jawaban: "Maaf Bos, Server lagi tidak bisa dihubungi." });
  }
});

// /catat - TUKANG CATAT Qwen via Hugging Face - Mesin pencari nomor 1
app.post('/catat', async (req, res) => {
  try {
    if (!HF_KEY) return res.json({ error: "HF_API_KEY belum dipasang di Render." });
    const teks = (req.body?.teks || req.body?.pesan || "").toString().trim();
    if (!teks) return res.json({ error: "teks kosong" });
    const r = await fetch("https://router.huggingface.co/hf-inference/models/Alibaba-NLP/gte-Qwen2-1.5B-instruct", {
      method: "POST",
      headers: { "Authorization": "Bearer " + HF_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ inputs: teks })
    });
    if (!r.ok) {
      console.log("HF catat error:", r.status, await r.text());
      return res.json({ error: "HF catat gagal" });
    }
    const data = await r.json();
    res.json({ angka: data });
  } catch (e) {
    console.log("Error /catat:", e);
    res.json({ error: "catat error" });
  }
});

// /sortir - TUKANG SORTIR Aris via Hugging Face
app.post('/sortir', async (req, res) => {
  try {
    if (!HF_KEY) return res.json({ error: "HF_API_KEY belum dipasang di Render." });
    const pertanyaanBos = (req.body?.pertanyaan || req.body?.pesan || "").toString().trim();
    const daftarFile = Array.isArray(req.body?.daftarFile) ? req.body.daftarFile : [];
    if (!pertanyaanBos || !daftarFile.length) return res.json({ error: "pertanyaan / daftarFile kosong" });
    const r = await fetch("https://router.huggingface.co/hf-inference/models/madebyaris/rerank-indonesia", {
      method: "POST",
      headers: { "Authorization": "Bearer " + HF_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ inputs: { source_sentence: pertanyaanBos, sentences: daftarFile } })
    });
    if (!r.ok) {
      console.log("HF sortir error:", r.status, await r.text());
      return res.json({ error: "HF sortir gagal" });
    }
    const skor = await r.json();
    const hasil = daftarFile.map((file, i) => ({ file, skor: skor[i] }))
      .sort((a, b) => b.skor - a.skor)
      .slice(0, 5);
    res.json({ hasil });
  } catch (e) {
    console.log("Error /sortir:", e);
    res.json({ error: "sortir error" });
  }
});

// /suara - 2 LAPIS DI SERVER, kunci tidak bocor ke HP
// HP (mulut.js) manggil ke sini saja, server yang urus kunci
// Vera = GadisNeural, Mavix = ArdiNeural
app.post('/suara', async (req, res) => {
  try {
    const teks = (req.body?.teks || "").toString().slice(0, 5000);
    let suara = String(req.body?.suara || "vera").toLowerCase();
    if (suara === 'verra') suara = 'vera';
    if (!teks) return res.status(400).json({ error: "teks kosong" });
    const voice = String(suara).toLowerCase().includes("mavix") ? "id-ID-ArdiNeural" : "id-ID-GadisNeural";

    // LAPIS 1 DI SERVER: Edge via node-edge-tts, gratis, tanpa kunci
    try {
      const tts = new EdgeTTS({
        voice: voice,
        lang: "id-ID",
        outputFormat: "audio-24khz-48kbitrate-mono-mp3"
      });
      const chunks = [];
      for await (const chunk of tts.streamAudio(teks)) {
        if (Buffer.isBuffer(chunk)) chunks.push(chunk);
      }
      const bufEdge = Buffer.concat(chunks);
      if (bufEdge && bufEdge.length > 500) {
        res.setHeader("Content-Type", "audio/mpeg");
        return res.send(bufEdge);
      }
      throw new Error("Edge audio kosong");
    } catch (eEdge) {
      console.log("Edge server gagal, jatuh ke APIPedia:", eEdge.message);
    }

    // LAPIS 2 DI SERVER: APIPedia, pakai kunci dari Render
    if (!APIPEDIA_KEY) return res.status(500).json({ error: "Edge gagal dan APIPEDIA_API_KEY belum dipasang di Render." });
    const r = await fetch("https://api.apipedia.id/v1/tts", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + APIPEDIA_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ text: teks, voice: voice })
    });
    if (!r.ok) {
      const t = await r.text().catch(() => "");
      console.log("APIPedia TTS gagal:", r.status, t.slice(0, 200));
      return res.status(502).json({ error: "APIPedia gagal" });
    }
    const buf = Buffer.from(await r.arrayBuffer());
    if (!buf || buf.length < 500) return res.status(502).json({ error: "audio kosong" });
    res.setHeader("Content-Type", "audio/mpeg");
    res.send(buf);
  } catch (e) {
    console.log("Error /suara:", e.message);
    res.status(500).json({ error: "suara error" });
  }
});

app.listen(PORT, () => console.log("MAVIX jalan di " + PORT));
