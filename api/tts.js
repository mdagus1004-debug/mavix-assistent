export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  try {
    const { text, reference_id } = req.body;
    const fishRes = await fetch("https://api.fish.audio/v1/tts", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + process.env.FISH_API_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ text, reference_id, format: "mp3", normalize: true })
    });
    if (!fishRes.ok) {
      const errText = await fishRes.text();
      return res.status(fishRes.status).send(errText);
    }
    const buffer = Buffer.from(await fishRes.arrayBuffer());
    res.setHeader("Content-Type", "audio/mpeg");
    return res.status(200).send(buffer);
  } catch (e) {
    return res.status(500).json({ error: String(e) });
  }
}
