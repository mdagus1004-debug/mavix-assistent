async function ucapkan(teks) {
  if (!teks) return;
  // buang HTML <b> dll + simbol supaya suara sedap
  teks = String(teks).replace(/<[^>]*>/g, " ").replace(/[*#_`>]/g, "").replace(/\s+/g, " ").trim().slice(0, 600);
  if (!teks) return;
  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: teks })
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const audio = new Audio(URL.createObjectURL(blob));
    await audio.play();
  } catch (e) { console.error(e); }
}

// INI YANG OTAK PANGGIL
window.bicara = ucapkan;

async function tesSuara() {
  await ucapkan("Halo, ini suara SYNA, asisten MAVIX kamu.");
}
window.tesSuara = tesSuara;
