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
const { default: worker } = await import('../src/worker.js');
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
console.log('Hammasi o\'tdi.');
