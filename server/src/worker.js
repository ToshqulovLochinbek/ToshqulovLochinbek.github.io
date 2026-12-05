/* Ishora tarjimon serveri (Cloudflare Worker)

   Nima uchun kerak: Azure va Claude kalitlari brauzerda tursa, ularni har kim ko'chirib olishi mumkin.
   Bu server kalitlarni o'zida (Cloudflare "secret" sifatida) saqlaydi, ilova esa faqat serverga murojaat qiladi.

   Yo'llar (endpoints):
     GET  /health    -> {app, tts, sentence}  qaysi xizmatlar yoqilgan
     POST /tts       {text, voice, rate}      -> audio/mpeg  (Azure o'zbekcha neyron ovoz)
     POST /sentence  {glosses:[...], draft}   -> {sentence}  (Claude: ishoralardan tabiiy gap)

   Himoya:
     - faqat ALLOWED_ORIGINS dagi saytlardan kelgan so'rovlar qabul qilinadi (CORS);
     - so'rov hajmi va matn uzunligi cheklangan;
     - har bir IP uchun daqiqasiga cheklangan so'rov (oddiy, har bir Worker nusxasida alohida).
   Server foydalanuvchi ma'lumotini saqlamaydi va log'ga matn yozmaydi. */
import Anthropic from '@anthropic-ai/sdk';

const MAX_BODY = 4096;           // bayt
const MAX_TTS_CHARS = 400;
const MAX_GLOSSES = 30, MAX_GLOSS_CHARS = 60;
const VOICES = ['uz-UZ-MadinaNeural', 'uz-UZ-SardorNeural'];
const RATE = { windowMs: 60_000, tts: 40, sentence: 20 };

const hits = new Map();   // ip|yo'l -> [vaqtlar]
function limited(ip, kind) {
  const now = Date.now(), key = ip + '|' + kind;
  const list = (hits.get(key) || []).filter(t => now - t < RATE.windowMs);
  if (list.length >= RATE[kind]) { hits.set(key, list); return true; }
  list.push(now); hits.set(key, list);
  if (hits.size > 5000) hits.clear();   // xotira o'smasligi uchun
  return false;
}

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
  new Response(JSON.stringify(data), { status, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

async function readJson(req) {
  const text = await req.text();
  if (text.length > MAX_BODY) throw Object.assign(new Error('too large'), { status: 413 });
  try { return JSON.parse(text); } catch { throw Object.assign(new Error('bad json'), { status: 400 }); }
}

const uzNorm = s => String(s).replace(/[ʻʼ‘’`´]/g, "'").replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
const xmlEsc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/* ---------- Ovoz: Azure Speech ---------- */
async function tts(body, env) {
  const text = uzNorm(body.text || '').slice(0, MAX_TTS_CHARS);
  if (!text) return { status: 400, data: { error: 'text kerak' } };
  const voice = VOICES.includes(body.voice) ? body.voice : VOICES[0];
  const rate = Math.max(0.5, Math.min(2, Number(body.rate) || 1));
  const region = String(env.AZURE_REGION).toLowerCase().replace(/[^a-z0-9]/g, '');
  const r = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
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
    // Boshqa saytlar (va Origin yubormaydigan skriptlar) kalitlaringizni sarflay olmaydi
    if (!allowed) return json({ error: 'bu sayt uchun ruxsat yo\'q' }, 403, h);
    if (kind === 'tts' ? !ttsOn : !sentOn) return json({ error: 'xizmat yoqilmagan' }, 503, h);
    const ip = req.headers.get('CF-Connecting-IP') || 'local';
    if (limited(ip, kind)) return json({ error: 'juda ko\'p so\'rov, bir daqiqa kuting' }, 429, { ...h, 'Retry-After': '60' });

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
