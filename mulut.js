async function tesSuara() {
  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: "Halo, ini suara SYNA, asisten MAVIX kamu.", reference_id: "a5c7a5c0-xxx-ganti-dengan-id-kamu" })
    });
    if (!res.ok) throw new Error("TTS gagal " + res.status);
    const blob = await res.blob();
    const audio = new Audio(URL.createObjectURL(blob));
    await audio.play();
  } catch (e) {
    console.error(e);
    alert("Suara gagal: " + e.message);
  }
}
window.tesSuara = tesSuara;
