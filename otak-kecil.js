import { pipeline } from '@xenova/transformers';

let EMBEDDER = null;
let RERANKER = null;
let QWEN = null;

export async function loadOtakKecil() {
  if (EMBEDDER) return true;
  EMBEDDER = await pipeline('feature-extraction', 'Xenova/multilingual-e5-small');
  RERANKER = await pipeline('text-classification', 'Xenova/ms-marco-MiniLM-L-6-v2');
  QWEN = await pipeline('text-generation', 'Xenova/Qwen2.5-0.5B-Instruct');
  return true;
}

export async function embeddingTeks(teks) {
  if (!EMBEDDER) await loadOtakKecil();
  const out = await EMBEDDER(teks, { pooling: 'mean', normalize: true });
  return Array.from(out.data);
}

function cosine(a, b) {
  if (!a || !b) return 0;
  let dot = 0, na = 0, nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-8);
}

export async function otakKecil(teks, ambilDariLemari) {
  if (!teks) return null;
  if (!EMBEDDER) await loadOtakKecil();

  const vec = await embeddingTeks(teks);
  const semua = await ambilDariLemari();
  if (!semua || semua.length === 0) return null;

  const scored = semua.map(item => ({
    ...item,
    skor: item.vec ? cosine(vec, item.vec) : 0
  })).sort((a, b) => b.skor - a.skor).slice(0, 5);

  if (!scored.length || scored[0].skor < 0.3) {
    return { tanyaBalik: 'Maksud Bos yang mana?' };
  }

  const top2 = [];
  for (const s of scored) {
    const r = await RERANKER(teks + ' [SEP] ' + (s.ringkasan || s.isi));
    const skorRerank = Array.isArray(r) ? (r[0].score || 0) : 0;
    top2.push({ ...s, skorRerank });
  }
  top2.sort((a, b) => b.skorRerank - a.skorRerank);
  const pilih2 = top2.slice(0, 2);

  if (pilih2[0].skorRerank < 0.35) {
    return { tanyaBalik: 'Maksud Bos yang mana?' };
  }

  const konteks = pilih2.map(p => '[' + (p.sumber || '') + ' | ' + (p.topik || '') + '] ' + (p.ringkasan || p.isi)).join('\n');
  const prompt = `Kamu Mavix. Jawab dari ingatan ini saja, jangan ngarang. Kata simpel, kasih info utuh, jangan dipotong. Kalau ada deadline / janji, sebut dulu. Kasih alasan kalau perlu.\nIngatan:\n${konteks}\nBos: ${teks}\nMavix:`;
  const out = await QWEN(prompt, { max_new_tokens: 300, temperature: 0.3 });
  let jawaban = out[0].generated_text.replace(prompt, '').trim();

  if (!jawaban) return null;
  const j = jawaban.toLowerCase();
  const b = pilih2.map(p => (p.ringkasan || p.isi)).join(' ').toLowerCase();
  const kataPenting = j.split(' ').filter(w => w.length > 4).slice(0, 3);
  if (!kataPenting.some(k => b.includes(k))) return null;

  if (j.includes('password') || j.includes('rahasia') || j.includes('pin') || j.includes('rekening')) return null;

  return jawaban;
}
