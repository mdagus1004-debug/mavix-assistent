import { pipeline } from '@xenova/transformers';

let EMBEDDER = null;
let RERANKER = null;
let QWEN = null;

export async function loadOtakKecil() {
  if (EMBEDDER) return true;
  EMBEDDER = await pipeline('feature-extraction', 'Xenova/multilingual-e5-small');
  RERANKER = await pipeline('text-classification', 'Xenova/reranker-indonesia');
  QWEN = await pipeline('text-generation', 'Xenova/Qwen2.5-0.5B-Instruct');
  return true;
}

function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-8);
}

export async function otakKecil(teks, ambilDariLemari) {
  if (!teks) return null;

  const vec = await EMBEDDER(teks, { pooling: 'mean', normalize: true });
  const semua = await ambilDariLemari();
  if (!semua || semua.length === 0) return null;

  const scored = semua.map(item => ({
    ...item,
    skor: cosine(vec.data, item.vec || vec.data)
  })).sort((a, b) => b.skor - a.skor).slice(0, 5);

  const top2 = [];
  for (const s of scored) {
    const r = await RERANKER([[teks, s.isi]]);
    top2.push({ ...s, skorRerank: r[0].score });
  }
  top2.sort((a, b) => b.skorRerank - a.skorRerank);
  const pilih2 = top2.slice(0, 2);

  if (pilih2[0].skorRerank < 0.35) {
    return { tanyaBalik: 'Maksud Bos yang mana?' };
  }

  const konteks = pilih2.map(p => p.isi).join('\n');
  const prompt = `Kamu Mavix. Jawab dari ingatan ini saja, jangan ngarang. Kata simpel, kasih info utuh, jangan dipotong. Kalau ada deadline / janji, sebut dulu. Kasih alasan kalau perlu.\nIngatan:\n${konteks}\nBos: ${teks}\nMavix:`;
  const out = await QWEN(prompt, { max_new_tokens: 300, temperature: 0.3 });
  let jawaban = out[0].generated_text.replace(prompt, '').trim();

  if (!jawaban) return null;
  const j = jawaban.toLowerCase();
  const b = pilih2.map(p => p.isi).join(' ').toLowerCase();
  const kataPenting = j.split(' ').filter(w => w.length > 4).slice(0, 3);
  if (!kataPenting.some(k => b.includes(k))) return null;

  if (j.includes('password') || j.includes('rahasia') || j.includes('pin') || j.includes('rekening')) return null;

  return jawaban;
}
