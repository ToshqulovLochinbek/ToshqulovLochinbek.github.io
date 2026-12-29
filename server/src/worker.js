/* Ishora tarjimon serveri (Cloudflare Worker)

   Nima uchun kerak: Azure va Claude kalitlari brauzerda tursa, ularni har kim ko'chirib olishi mumkin.
   Bu server kalitlarni o'zida (Cloudflare "secret" sifatida) saqlaydi, ilova esa faqat serverga murojaat qiladi.

   Yo'llar (endpoints):
     GET  /health    -> {app, tts, sentence}  qaysi xizmatlar yoqilgan
     POST /tts       {text, voice, rate}      -> audio/mpeg  (Azure o'zbekcha neyron ovoz)
     POST /sentence  {glosses:[...], draft}   -> {sentence}  (Claude: ishoralardan tabiiy gap)

   Himoya (kalitlar va hisobingizdagi pul uchun):
     - CORS: boshqa saytlarning sahifalari bu serverdan foydalana olmaydi. Lekin brauzersiz yozilgan skript Origin
       sarlavhasini soxtalashtira oladi, shuning uchun CORS'ning o'zi yetarli emas:
     - bitta manzil (IP) daqiqasiga cheklangan so'rov yuboradi. IPv6 da bitta uyga milliardlab manzil beriladi,
       shuning uchun ular /64 tarmoq bo'yicha bitta deb hisoblanadi;
     - hamma foydalanuvchilar uchun KUNLIK UMUMIY chegara: hujumchi minglab IP ishlatsa ham, xarajat shundan oshmaydi;
     - so'rov hajmi va matn uzunligi cheklangan, katta so'rov oxirigacha o'qilmaydi.
   Oxirgi himoya chizig'i: Azure va Anthropic hisoblaridagi xarajat chegarasi (server/README.md).
   Server foydalanuvchi ma'lumotini saqlamaydi va log'ga matn yozmaydi. */
import Anthropic from '@anthropic-ai/sdk';

const MAX_BODY = 4096;           // bayt
const MAX_TTS_CHARS = 400;
const MAX_GLOSSES = 30, MAX_GLOSS_CHARS = 60;
const VOICES = ['uz-UZ-MadinaNeural', 'uz-UZ-SardorNeural'];
const RATE = { windowMs: 60_000, tts: 40, sentence: 20 };   // bitta manzil, daqiqasiga (wrangler.toml dagi ratelimits bilan bir xil)
const DAILY = { tts: 100_000, sentence: 500 };              // hammaga birga, kuniga: tts - belgi, sentence - gap (wrangler.toml da o'zgartiriladi)
const MAX_KEYS = 5000;

/* ---------- Bitta manzil uchun chegara ---------- */
// IPv4 - to'liq manzil; IPv6 - birinchi 4 bo'lagi (/64)
export function ipKey(ip) {
  const v4 = /^(?:::ffff:)?(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(ip); if (v4) return v4[1];
  if (!ip.includes(':')) return ip;
  const [a, b = ''] = ip.toLowerCase().split('%')[0].split('::'), left = a ? a.split(':') : [], right = b ? b.split(':') : [];
  const full = ip.includes('::') ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right] : left;
  return full.slice(0, 4).map(x => x.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}
/* Zaxira hisob: shu Worker nusxasining xotirasida. Asosiysi - Cloudflare'ning ratelimits xizmati (LIMIT_TTS, LIMIT_SENTENCE).
   Xotira to'lsa, hammasi emas, eng uzoq vaqt so'rov yubormagan manzil unutiladi: aks holda hujumchi hisobni o'zi tozalab yuborardi */
const hits = new Map();   // ip|yo'l -> [vaqtlar], oxirgi so'rov bo'yicha tartiblangan
function limitedLocal(key, kind) {
  const now = Date.now(), list = (hits.get(key) || []).filter(t => now - t < RATE.windowMs), over = list.length >= RATE[kind];
  if (!over) list.push(now);
  hits.delete(key); hits.set(key, list);
  while (hits.size > MAX_KEYS) hits.delete(hits.keys().next().value);
  return over;
}
async function limited(env, ip, kind) {
  const key = ipKey(ip) + '|' + kind;
  if (limitedLocal(key, kind)) return true;
  const rl = kind === 'tts' ? env.LIMIT_TTS : env.LIMIT_SENTENCE;
  return rl ? !(await rl.limit({ key })).success : false;
}

/* ---------- Kunlik umumiy chegara ----------
   Durable Object: butun dunyoda bitta nusxa, shuning uchun hisob aniq va Worker qayta ishga tushsa ham yo'qolmaydi.
   Unda faqat ikkita son turadi: bugun nechta belgi o'qilgani va nechta gap tuzilgani. */
const today = () => new Date().toISOString().slice(0, 10);
async function spend(store, { kind, amount, max }) {
  let v = await store.get(kind); if (!v || v.day !== today()) v = { day: today(), n: 0 };
  if (v.n + amount > max) return false;
  v.n += amount; await store.put(kind, v); return true;
}
export class Kunlik {
  constructor(state) { this.storage = state.storage; }
  async fetch(req) { return Response.json({ ok: await spend(this.storage, await req.json()) }); }
}
const local = new Map(), localStore = { get: async k => local.get(k), put: async (k, v) => { local.set(k, v); } };
async function withinBudget(env, kind, amount) {
  const set = Number(kind === 'tts' ? env.DAILY_TTS_CHARS : env.DAILY_SENTENCES), max = Number.isFinite(set) && set >= 0 ? set : DAILY[kind];
  const q = { kind, amount, max };
  if (!env.KUNLIK) return spend(localStore, q);   // Durable Object ulanmagan: hech bo'lmasa shu nusxa ichida hisoblanadi
  const r = await env.KUNLIK.get(env.KUNLIK.idFromName('hammasi')).fetch('https://kunlik/', { method: 'POST', body: JSON.stringify(q) });
  return (await r.json()).ok === true;             // hisob ishlamasa, xato chiqadi va pullik xizmat chaqirilmaydi
}
const SPENT = { status: 429, data: { error: 'bugungi umumiy chegara tugadi, ertaga ochiladi' } };

const origins = env => String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
function cors(env, origin) {
  const h = { 'Vary': 'Origin' };
  if (origin && origins(env).includes(origin)) {
    h['Access-Control-Allow-Origin'] = origin;
    h['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    h['Access-Control-Allow-Headers'] = 'Content-Type';
    h['Access-Control-Max-Age'] = '86400';
  }
  return h;
}
const json = (data, status, headers) =>
  new Response(JSON.stringify(data), { status, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

// Tana bo'lak-bo'lak o'qiladi: chegaradan oshishi bilan to'xtaydi (60 MB yuborilsa ham, xotiraga 4 KB dan ko'pi tushmaydi)
async function readJson(req) {
  const fail = (msg, status) => { throw Object.assign(new Error(msg), { status }); };
  if (Number(req.headers.get('Content-Length')) > MAX_BODY) fail('too large', 413);
  const reader = req.body?.getReader(); if (!reader) fail('bad json', 400);
  const buf = new Uint8Array(MAX_BODY); let n = 0;
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    if (n + value.byteLength > MAX_BODY) { reader.cancel().catch(() => {}); fail('too large', 413); }
    buf.set(value, n); n += value.byteLength;
  }
  let body; try { body = JSON.parse(new TextDecoder().decode(buf.subarray(0, n))); } catch { fail('bad json', 400); }
  if (!body || typeof body !== 'object') fail('bad json', 400);
  return body;
}

const uzNorm = s => String(s).replace(/[ʻʼ‘’`´]/g, "'").replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
const xmlEsc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/* ---------- Ovoz: Azure Speech ---------- */
async function tts(body, env) {
  const text = uzNorm(body.text || '').slice(0, MAX_TTS_CHARS);
  if (!text) return { status: 400, data: { error: 'text kerak' } };
  const voice = VOICES.includes(body.voice) ? body.voice : VOICES[0];
  const rate = Math.max(0.5, Math.min(2, Number(body.rate) || 1));
  if (!await withinBudget(env, 'tts', text.length)) return SPENT;
  const region = String(env.AZURE_REGION).toLowerCase().replace(/[^a-z0-9]/g, '');
  const r = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST', signal: AbortSignal.timeout(15_000),
    headers: {
      'Ocp-Apim-Subscription-Key': env.AZURE_KEY,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
      'User-Agent': 'ishora-tarjimon',
    },
    body: `<speak version="1.0" xml:lang="uz-UZ"><voice name="${voice}"><prosody rate="${Math.round((rate - 1) * 100)}%">${xmlEsc(text)}</prosody></voice></speak>`,
  });
  if (!r.ok) { console.warn('azure status', r.status); return { status: 502, data: { error: 'ovoz xizmati ishlamadi' } }; }
  return { audio: r.body };
}

/* ---------- Gap tuzish: Claude ---------- */
const SYSTEM = `You help a person who is deaf, hard of hearing, or unable to speak talk with Uzbek speakers. An app recognizes their Uzbek Sign Language signs and gives you the glosses (one word per sign, in the order signed). Turn them into one natural, grammatical Uzbek sentence in Latin script, the way a hearing Uzbek speaker would say it.

Sign language usually leaves out case endings, tense, person endings and copulas, and its word order can differ from spoken Uzbek, so add and reorder these where the meaning is clear. Keep the signer's meaning: don't add facts, names or details that are not in the glosses. If no subject is signed, the signer is most likely speaking about themselves (first person). A gloss of "?" or "SAVOL" marks a question; "YO'Q" or "EMAS" marks negation. You also get a draft from simple grammar rules; it may be wrong, so use it only as a hint.

Reply with only the sentence, without quotes or explanation. If the glosses make no sense together, reply with them joined as a plain phrase.`;

let client = null;
async function sentence(body, env) {
  const glosses = Array.isArray(body.glosses) ? body.glosses.map(uzNorm).filter(Boolean) : [];
  if (!glosses.length || glosses.length > MAX_GLOSSES || glosses.some(g => g.length > MAX_GLOSS_CHARS))
    return { status: 400, data: { error: `1..${MAX_GLOSSES} ta ishora kerak` } };
  const draft = uzNorm(body.draft || '').slice(0, 300);
  if (!await withinBudget(env, 'sentence', 1)) return SPENT;
  client ??= new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 20_000 });

  let msg;
  try {
    msg = await client.beta.messages.create({
      model: env.CLAUDE_MODEL || 'claude-opus-5-5',
      max_tokens: 2048,
      output_config: { effort: 'low' },            // qisqa, oddiy vazifa: tez va arzon
      betas: ['server-side-fallback-2026-07-01'],   // xavfsizlik filtri rad etsa, boshqa model davom ettiradi
      fallbacks: 'default',
      system: SYSTEM,
      messages: [{ role: 'user', content: `Glosses: ${glosses.join(' | ')}\nRule-based draft: ${draft || '(none)'}` }],
    });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return { status: 429, data: { error: 'AI band, keyinroq urinib ko\'ring' } };
    if (e instanceof Anthropic.APIError) { console.warn('claude status', e.status); return { status: 502, data: { error: 'AI xizmati ishlamadi' } }; }
    throw e;
  }
  if (msg.stop_reason === 'refusal') return { status: 422, data: { error: 'AI bu gapni tuzmadi' } };
  const text = msg.content.filter(b => b.type === 'text').map(b => b.text).join(' ');
  const out = uzNorm(text).replace(/^["'«“]+|["'»”]+$/g, '').slice(0, 300);
  if (!out) return { status: 502, data: { error: 'AI bo\'sh javob berdi' } };
  return { status: 200, data: { sentence: out } };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin') || '';
    const h = cors(env, origin);
    const allowed = !!h['Access-Control-Allow-Origin'];
    if (req.method === 'OPTIONS') return new Response(null, { status: allowed ? 204 : 403, headers: h });

    const ttsOn = !!(env.AZURE_KEY && env.AZURE_REGION), sentOn = !!env.ANTHROPIC_API_KEY;
    if (url.pathname === '/health' && req.method === 'GET')
      return json({ app: 'ishora-tarjimon', tts: ttsOn, sentence: sentOn }, 200, h);

    const kind = url.pathname === '/tts' ? 'tts' : url.pathname === '/sentence' ? 'sentence' : null;
    if (!kind) return json({ error: 'topilmadi' }, 404, h);
    if (req.method !== 'POST') return json({ error: 'POST kerak' }, 405, h);
    // Boshqa saytlarning sahifalari foydalana olmaydi. Origin'ni soxtalashtirgan skriptni quyidagi ikki chegara to'xtatadi
    if (!allowed) return json({ error: 'bu sayt uchun ruxsat yo\'q' }, 403, h);
    if (kind === 'tts' ? !ttsOn : !sentOn) return json({ error: 'xizmat yoqilmagan' }, 503, h);
    const ip = req.headers.get('CF-Connecting-IP') || 'local';
    if (await limited(env, ip, kind)) return json({ error: 'juda ko\'p so\'rov, bir daqiqa kuting' }, 429, { ...h, 'Retry-After': '60' });

    try {
      const body = await readJson(req);
      const r = kind === 'tts' ? await tts(body, env) : await sentence(body, env);
      if (r.audio) return new Response(r.audio, { status: 200, headers: { ...h, 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
      return json(r.data, r.status, h);
    } catch (e) {
      if (e.status) return json({ error: e.message }, e.status, h);
      console.warn('server error', e && e.name);
      return json({ error: 'server xatosi' }, 500, h);
    }
  },
};
