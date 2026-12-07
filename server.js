// =================================================
// MAVIX FINAL - OTAK + SUARA APIPedia Edge
// - Model GPT-OSS-120B via Groq
// - SUARA: APIPedia Edge gratis (Gadis / Ardi)
// - Server tau lagi Verra / Mavix yang jawab
// =================================================
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

const GROQ_KEY = process.env.GROQ_API_KEY || "";
const APIPEDIA_KEY = process.env.APIPEDIA_API_KEY || "";
const PORT = process.env.PORT || 3000;

// PERBAIKAN 1: kirim index.html, bukan suara.html yang gak ada
// Ini yang bikin Render kemarin gak bisa dibuka
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.use(express.static(__dirname));

// =================================================
// /chat - OTAK, Groq
// =================================================
app.post('/chat', async (req, res) => {
  try {
    if (!GROQ_KEY) {
      return res.json({ jawaban: "Maaf Bos, GROQ_API_KEY belum dipasang di Render." });
    }

    const { pesan, message, namaBos, kesukaan, perasaan, mode, riwayat, ringkasan, suara } = req.body || {};
    const pesanTeks = (pesan || message || "").toString().trim();
    if (!pesanTeks) return res.json({ jawaban: "Bos belum ngomong apa-apa." });

    const nama = (namaBos || "Bos").toString();
    const suka = (kesukaan || "").toString();
    const rasa = (perasaan || "").toString();
    const ringkasanTeks = (ringkasan || "").toString().trim();

    const persona = String(suara || "verra").toLowerCase().includes("mavix") ? "mavix" : "verra";
    const namaPersona = persona === "mavix" ? "MAVIX" : "VERRA";
    const gayaPersona = persona === "mavix"
      ? "Kamu adalah MAVIX, cowok tegas, santai, to the point, kayak sahabat cowok. Panggil dirimu Mavix kalau nyebut nama sendiri."
      : "Kamu adalah VERRA, cewek lembut, hangat, manja dikit, perhatian. Panggil dirimu Verra kalau nyebut nama sendiri.";

    let aturanMode = "";
    if (mode === "FOKUS") aturanMode = "Mode FOKUS. Jawab singkat, jelas, to the point, tanpa basa-basi.";
    else if (mode === "SANTAI") aturanMode = "Mode SANTAI. Jawab santai, ramah, boleh bercanda ringan.";
    else if (mode === "BACA") aturanMode = "Mode BACA. Jawab singkat, rapi, seperti membacakan buku.";
    else aturanMode = "Mode NGOBROL. Jawab santai, hangat, seperti teman dekat.";

    const infoBos = ringkasanTeks
      ? `Ini ingatan tentang Bos, pakai ini untuk menjawab, jangan tanya lagi yang sudah ada di sini: ${ringkasanTeks}`
      : `nama=${nama}, suka=${suka}, perasaan=${rasa}`;

    const aturanSistem = `${gayaPersona}
${aturanMode}
Aturan:
- Panggil user dengan sebutan Bos.
- Kalau Bos bilang lanjutkan, terus, lanjut, sambung dari CHAT TERAKHIR yang saya beri.
- Kalau Bos bertanya soal dirinya, jawab dari info: ${infoBos}.
- Jangan sebut dirimu AI, robot, atau model bahasa.
- Jangan sebut dirimu ${namaPersona === "MAVIX" ? "Verra" : "Mavix"}. Kamu sekarang ${namaPersona}.
- Bahasa Indonesia santai, jelas, tidak kaku.
- Jangan kasih jawaban panjang kalau tidak diminta.
- Jangan pakai emoji berlebihan.`;

    let historyRaw = Array.isArray(riwayat) ? riwayat.slice(-5) : [];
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

// =================================================
// /suara - APIPedia Edge gratis
// PERBAIKAN 2: /suara dibalikin lagi, yang tadi dihapus
// HP (mulut.js) manggil ke sini, server manggil APIPedia
// Verra = GadisNeural, Mavix = ArdiNeural, persis Edge
// =================================================
app.post('/suara', async (req, res) => {
  try {
    const teks = (req.body?.teks || "").toString().slice(0, 5000);
    const suara = req.body?.suara || "verra";
    if (!teks) return res.status(400).json({ error: "teks kosong" });
    if (!APIPEDIA_KEY) return res.status(500).json({ error: "APIPEDIA_API_KEY belum dipasang di Render." });

    const voice = String(suara).toLowerCase().includes("mavix") ? "id-ID-ArdiNeural" : "id-ID-GadisNeural";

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
