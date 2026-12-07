// =================================================
// MAVIX FINAL - OTAK BARU + MULUT HP AJA
// - Model GPT-OSS-120B via Groq
// - SUARA PAKE HP AJA, EDGE TTS UDAH DIHAPUS
// - UPDATE: Server tau lagi Verra / Mavix yang jawab
// =================================================
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

const GROQ_KEY = process.env.GROQ_API_KEY || "";
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'suara.html'));
});

app.use(express.static(__dirname));

app.post('/chat', async (req, res) => {
  try {
    if (!GROQ_KEY) {
      return res.json({ jawaban: "Maaf Bos, GROQ_API_KEY belum dipasang di Render." });
    }

    // UBAH 1: tambah ringkasan + suara
    const { pesan, message, namaBos, kesukaan, perasaan, mode, riwayat, ringkasan, suara } = req.body || {};
    const pesanTeks = (pesan || message || "").toString().trim();
    if (!pesanTeks) return res.json({ jawaban: "Bos belum ngomong apa-apa." });

    const nama = (namaBos || "Bos").toString();
    const suka = (kesukaan || "").toString();
    const rasa = (perasaan || "").toString();
    const ringkasanTeks = (ringkasan || "").toString().trim();

    // UBAH 2: persona dari suara yang kekunci di HP
    // 'verra' = Gadis, 'mavix' = Ardi. Kalau gak dikirim, default verra biar aman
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

// EDGE TTS UDAH DIHAPUS BOS, GAK ADA /suara LAGI

app.listen(PORT, () => console.log("MAVIX jalan di " + PORT));
