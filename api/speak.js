export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
  try {
    const r = await fetch("https://api.fish.audio/v1/tts", {
      method: "POST",
      headers: { "Authorization": "Bearer " + process.env.FISH_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ text: req.body.text, reference_id: "c9809eef636c4251a09b5621adadc8cd", format: "mp3", normalize: true })
    });
    if (!r.ok) return res.status(r.status).send(await r.text());
    const buf = Buffer.from(await r.arrayBuffer());
    res.setHeader("Content-Type", "audio/mpeg");
    res.send(buf);
  } catch (e) { res.status(500).send("Gagal Bos"); }
}
