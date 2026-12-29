// Serverni haqiqiy kalitlarsiz sinash: Azure va Claude javoblari soxta (mock) qilinadi.
import assert from 'node:assert/strict';
const calls = [];
let claudeReply = { stop_reason: 'end_turn', text: 'Men maktabga boraman.' };
globalThis.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : input.url;
  const body = init.body ?? (input.text ? await input.text() : '');
  const headers = new Headers(init.headers || input.headers);
  calls.push({ url, body: String(body), headers });
  if (url.includes('tts.speech.microsoft.com')) return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'Content-Type': 'audio/mpeg' } });
  if (url.includes('api.anthropic.com')) return new Response(JSON.stringify({
    id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_reason: claudeReply.stop_reason,
    content: claudeReply.text ? [{ type: 'text', text: claudeReply.text }] : [], usage: { input_tokens: 1, output_tokens: 1 } }),
    { status: 200, headers: { 'Content-Type': 'application/json' } });
  throw new Error('unexpected fetch ' + url);
};
const { default: worker, Kunlik, ipKey } = await import('../src/worker.js');
const env = { ALLOWED_ORIGINS: 'https://app.test', AZURE_KEY: 'k', AZURE_REGION: 'westeurope', ANTHROPIC_API_KEY: 'sk-test' };
const O = 'https://app.test';
const req = (path, { method = 'POST', body, origin = O, ip = '1.1.1.1' } = {}) => worker.fetch(new Request('https://srv.test' + path,
  { method, body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)),
    headers: { ...(origin ? { Origin: origin } : {}), 'Content-Type': 'application/json', 'CF-Connecting-IP': ip } }), env);

let r = await req('/health', { method: 'GET' }); let j = await r.json();
assert.deepEqual(j, { app: 'ishora-tarjimon', tts: true, sentence: true }); assert.equal(r.headers.get('Access-Control-Allow-Origin'), O);
r = await worker.fetch(new Request('https://srv.test/health'), {}); j = await r.json(); assert.equal(j.tts, false); assert.equal(j.sentence, false);
r = await req('/tts', { method: 'OPTIONS' }); assert.equal(r.status, 204);
r = await req('/tts', { method: 'OPTIONS', origin: 'https://evil.test' }); assert.equal(r.status, 403);
console.log('OK health + CORS preflight');

r = await req('/tts', { body: { text: 'Salom <b>&', voice: 'uz-UZ-SardorNeural', rate: 1.2 } });
assert.equal(r.status, 200); assert.equal(r.headers.get('Content-Type'), 'audio/mpeg'); assert.equal((await r.arrayBuffer()).byteLength, 3);
let c = calls.at(-1); assert.match(c.url, /^https:\/\/westeurope\.tts/); assert.equal(c.headers.get('Ocp-Apim-Subscription-Key'), 'k');
assert.ok(c.body.includes('Salom &lt;b&gt;&amp;') && c.body.includes('uz-UZ-SardorNeural') && c.body.includes('rate="20%"'));
r = await req('/tts', { body: { text: 'x', voice: '"><evil/>' } }); assert.equal(r.status, 200); assert.ok(calls.at(-1).body.includes('uz-UZ-MadinaNeural'));
console.log('OK /tts (kalit serverda, SSML xavfsiz, ovoz faqat ro\'yxatdan)');

r = await req('/tts', { body: { text: 'x' }, origin: 'https://evil.test' }); assert.equal(r.status, 403);
r = await req('/tts', { body: { text: 'x' }, origin: null }); assert.equal(r.status, 403);
r = await req('/tts', { body: 'x'.repeat(5000) }); assert.equal(r.status, 413);
r = await req('/tts', { body: '{bad' }); assert.equal(r.status, 400);
r = await req('/tts', { body: { text: '' } }); assert.equal(r.status, 400);
r = await req('/nope', { body: {} }); assert.equal(r.status, 404);
console.log('OK begona sayt, katta/noto\'g\'ri so\'rov rad etildi');

const n = calls.length;
r = await req('/sentence', { body: { glosses: ['MEN', 'MAKTAB', 'BORMOQ'], draft: 'Men maktabga boraman.' } }); j = await r.json();
assert.equal(r.status, 200); assert.equal(j.sentence, 'Men maktabga boraman.');
c = calls.at(-1); const sent = JSON.parse(c.body);
assert.match(c.url, /api\.anthropic\.com\/v1\/messages/); assert.ok(c.headers.get('x-api-key') === 'sk-test' || c.headers.get('authorization') === 'Bearer sk-test');
assert.match(c.headers.get('anthropic-beta'), /server-side-fallback-2026-07-01/);
assert.equal(sent.model, 'claude-opus-5-5'); assert.equal(sent.fallbacks, 'default'); assert.equal(sent.output_config.effort, 'low');
assert.ok(sent.messages[0].content.includes('MEN | MAKTAB | BORMOQ'));
console.log('OK /sentence so\'rov shakli:', JSON.stringify({ model: sent.model, max_tokens: sent.max_tokens, effort: sent.output_config.effort, fallbacks: sent.fallbacks }));
claudeReply = { stop_reason: 'end_turn', text: '"Men maktabga boraman."\n' };
j = await (await req('/sentence', { body: { glosses: ['MEN'] } })).json(); assert.equal(j.sentence, 'Men maktabga boraman.');
claudeReply = { stop_reason: 'refusal', text: '' };
r = await req('/sentence', { body: { glosses: ['MEN'] } }); assert.equal(r.status, 422);
r = await req('/sentence', { body: { glosses: [] } }); assert.equal(r.status, 400);
r = await req('/sentence', { body: { glosses: Array(31).fill('A') } }); assert.equal(r.status, 400);
console.log('OK qo\'shtirnoq tozalandi, rad etish (refusal) va noto\'g\'ri ma\'lumot');

r = await worker.fetch(new Request('https://srv.test/sentence', { method: 'POST', body: '{"glosses":["A"]}', headers: { Origin: O } }), { ALLOWED_ORIGINS: O });
assert.equal(r.status, 503);
let last; for (let i = 0; i < 25; i++) last = await req('/sentence', { body: { glosses: ['A'] }, ip: '9.9.9.9' });
assert.equal(last.status, 429); assert.equal(last.headers.get('Retry-After'), '60');
console.log('OK kalit yo\'q -> 503, daqiqasiga 20 tadan ko\'p -> 429');

// Bitta manzil: IPv6 da butun /64 tarmoq bitta hisoblanadi
assert.equal(ipKey('1.2.3.4'), '1.2.3.4'); assert.equal(ipKey('::ffff:1.2.3.4'), '1.2.3.4');
assert.equal(ipKey('2001:db8:1:2:aaaa:bbbb:cccc:dddd'), '2001:db8:1:2::/64'); assert.equal(ipKey('2001:0DB8:0001:0002::1'), '2001:db8:1:2::/64');
assert.equal(ipKey('2001:db8::1'), '2001:db8:0:0::/64'); assert.notEqual(ipKey('2001:db8:1:3::1'), ipKey('2001:db8:1:2::1'));
let ok = 0; for (let i = 0; i < 200; i++) if ((await req('/tts', { body: { text: 'x' }, ip: '2001:db8:1:2::' + (i + 1).toString(16) })).status === 200) ok++;
assert.equal(ok, 40, 'bitta /64 tarmoqdan daqiqasiga 40 tadan ko\'p o\'tmasligi kerak');
// Bloklangan manzil so'rov yuborib turgan bo'lsa, minglab boshqa manzillar uni "ozod" qila olmaydi
for (let i = 0; i < 40; i++) await req('/tts', { body: { text: 'x' }, ip: '8.8.8.8' });
for (let i = 0; i < 12000; i++) { await req('/tts', { body: '{bad', ip: `10.${i >> 16}.${(i >> 8) & 255}.${i & 255}` }); if (i % 1000 === 0) assert.equal((await req('/tts', { body: { text: 'x' }, ip: '8.8.8.8' })).status, 429); }
assert.equal((await req('/tts', { body: { text: 'x' }, ip: '8.8.8.8' })).status, 429);
console.log('OK IPv6 /64 bitta manzil, bloklangan manzil bloklangancha qoladi');

// Cloudflare ratelimits xizmati ulangan bo'lsa, u ham so'raladi
const asked = []; r = await worker.fetch(new Request('https://srv.test/tts', { method: 'POST', body: '{"text":"x"}', headers: { Origin: O, 'CF-Connecting-IP': '7.7.7.7' } }),
  { ...env, LIMIT_TTS: { limit: async q => { asked.push(q.key); return { success: false }; } } });
assert.equal(r.status, 429); assert.deepEqual(asked, ['7.7.7.7|tts']);

// Katta tana oxirigacha o'qilmaydi
let read = 0; const big = new ReadableStream({ pull(c) { read += 65536; if (read > 60e6) c.close(); else c.enqueue(new Uint8Array(65536)); } }, { highWaterMark: 0 });
r = await worker.fetch(new Request('https://srv.test/tts', { method: 'POST', body: big, duplex: 'half', headers: { Origin: O, 'CF-Connecting-IP': '6.6.6.6' } }), env);
assert.equal(r.status, 413); assert.ok(read <= 131072, 'o\'qilgan bayt: ' + read);
r = await req('/tts', { body: { text: 'ў'.repeat(3000) }, ip: '6.6.6.7' }); assert.equal(r.status, 413, 'hajm belgida emas, baytda o\'lchanadi');
r = await req('/tts', { body: 'null', ip: '6.6.6.7' }); assert.equal(r.status, 400);
console.log('OK 60 MB so\'rovdan', read, 'bayt o\'qildi -> 413');

// Kunlik umumiy chegara: har xil manzillardan kelsa ham, xarajat chegaradan oshmaydi
const data = new Map(), obj = new Kunlik({ storage: { get: async k => data.get(k), put: async (k, v) => { data.set(k, structuredClone(v)); } } });
const KUNLIK = { idFromName: n => n, get: () => ({ fetch: (u, i) => obj.fetch(new Request(u, i)) }) };
const capped = { ...env, KUNLIK, DAILY_TTS_CHARS: '100', DAILY_SENTENCES: '3' }, hit = (path, body, ip) => worker.fetch(new Request('https://srv.test' + path, { method: 'POST', body: JSON.stringify(body), headers: { Origin: O, 'CF-Connecting-IP': ip } }), capped);
claudeReply = { stop_reason: 'end_turn', text: 'Ha.' };
const st = []; for (let i = 0; i < 6; i++) st.push((await hit('/sentence', { glosses: ['HA'] }, '20.0.0.' + i)).status);
assert.deepEqual(st, [200, 200, 200, 429, 429, 429]);
const before = calls.length, tt = []; for (let i = 0; i < 4; i++) tt.push((await hit('/tts', { text: 'a'.repeat(40) }, '21.0.0.' + i)).status);
assert.deepEqual(tt, [200, 200, 429, 429]); assert.equal(calls.length - before, 2, 'chegaradan keyin pullik xizmat chaqirilmaydi');
data.set('tts', { day: '2020-01-01', n: 100 }); assert.equal((await hit('/tts', { text: 'yangi kun' }, '22.0.0.1')).status, 200);
// Hisob ishlamasa, pullik xizmat ham chaqirilmaydi
const n2 = calls.length; r = await worker.fetch(new Request('https://srv.test/tts', { method: 'POST', body: '{"text":"x"}', headers: { Origin: O, 'CF-Connecting-IP': '23.0.0.1' } }), { ...env, KUNLIK: { idFromName: n => n, get: () => ({ fetch: async () => { throw new Error('x'); } }) } });
assert.equal(r.status, 500); assert.equal(calls.length, n2);
console.log('OK kunlik umumiy chegara: gap', st.join(' '), '| ovoz', tt.join(' '));
console.log('Hammasi o\'tdi.');
