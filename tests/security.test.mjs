// Xavfsizlik sinovlari: maxfiylik (Confidentiality), yaxlitlik (Integrity), foydalanuvchanlik (Availability).
// Har bir sinov bir marta topilgan va tuzatilgan kamchilikni tekshiradi: u qaytib kelsa, sinov yiqiladi.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let site, browser;
before(async () => { site = await serve(ROOT); browser = await chromium.launch(); });
after(async () => { await browser?.close(); site?.close(); });

const ready = page => page.waitForFunction(() => typeof DB !== 'undefined' && DB.ok && document.readyState === 'complete');
// hits: ilovadan tashqariga chiqmoqchi bo'lgan hamma so'rovlar (hech biri haqiqiy internetga bormaydi)
async function open({ sw = false, init, reply } = {}) {
  const ctx = await browser.newContext({ serviceWorkers: sw ? 'allow' : 'block' }), hits = [];
  await ctx.route(u => /^https?:/.test(u.protocol) && !u.href.startsWith(site.url), r => { hits.push(r.request().method() + ' ' + r.request().url()); return reply ? reply(r) : r.abort(); });
  await ctx.addInitScript(() => localStorage.setItem('ishora_pv', '99')); if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage(), errors = [], dialogs = []; page.setDefaultTimeout(10000);
  page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { dialogs.push(d.message()); d.accept(); });
  await page.goto(site.url); await ready(page);
  return { ctx, page, errors, hits, dialogs };
}
const file = (data, name = 'fayl.json') => ({ name, mimeType: 'application/json', buffer: Buffer.from(typeof data === 'string' ? data : JSON.stringify(data)) });
const shape = (a, b, c) => Array.from({ length: 63 }, (_, i) => [a, b, c][i % 3] * (1 + (i % 7) / 10));
const HA = shape(.5, -1, 0), YOQ = shape(-.8, .6, .3), KITOB = shape(1.4, 1.2, -.5);
const near = (f, i) => f.map((x, j) => x + ((i * 31 + j * 17) % 11 - 5) / 1000);   // bir-biriga yaqin, lekin har xil namunalar
const many = (l, f, n, more = {}) => Array.from({ length: n }, (_, i) => ({ l, f: near(f, i), ss: 's1', ...more }));

test('CSP: kutubxona statistikasi va begona kod to\'siladi', async () => {
  const { ctx, page, hits } = await open({ reply: r => r.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'text/javascript', body: 'window.__x=3' }) });
  const r = await page.evaluate(async () => {
    const say = p => p.then(() => 'o\'tdi', () => 'to\'sildi');
    const stat = await say(fetch('https://odml.pa.googleapis.com/v1/log', { method: 'POST', body: '{}' }));
    document.body.insertAdjacentHTML('beforeend', '<img src=x onerror="window.__x=1">');
    const s = document.createElement('script'); s.textContent = 'window.__x=2'; document.body.append(s);
    const ext = await say(loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/begona.js'));
    await sleep(300); return { stat, ext, x: window.__x };
  });
  assert.deepEqual(r, { stat: 'to\'sildi', ext: 'to\'sildi', x: undefined });
  assert.deepEqual(hits, []);
  await ctx.close();
});

test('kutubxona fayli almashtirilgan bo\'lsa, u ishga tushmaydi', async () => {
  const body = 'window.__begona=1';
  const { ctx, page } = await open({ reply: r => r.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'text/javascript', body }) });
  const r = await page.evaluate(async body => {
    const say = p => p.then(() => 'qabul qilindi', e => e.message);
    const bundle = await say(trustedURL(TASKS_URL + '/vision_bundle.mjs')), unknown = await say(trustedURL(TASKS_URL + '/boshqa.js')), engine = await say(getEngine());
    // Izi to'g'ri bo'lgan fayl esa o'tadi
    const url = TASKS_URL + '/sinov.js', h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body)));
    SRI[url] = 'sha256-' + btoa(String.fromCharCode(...h));
    return { bundle, unknown, engine, good: (await trustedURL(url)).slice(0, 5), x: window.__begona };
  }, body);
  assert.match(r.bundle, /izi mos kelmadi: vision_bundle\.mjs/); assert.match(r.unknown, /Ro'yxatda yo'q/); assert.match(r.engine, /izi mos kelmadi/);
  assert.equal(r.good, 'blob:'); assert.equal(r.x, undefined);
  await ctx.close();
});

test('rozilik: video alohida rozilik bilan saqlanadi va rozilik qaytarilsa o\'chadi', async () => {
  const { ctx, page, errors, dialogs } = await open();
  await page.click('[data-t="tn"]');
  const add = async (code, video) => { await page.click('#sgnew'); await page.fill('#sgcode', code); await page.check('#sgok'); if (video) await page.check('#sgvid');
    await page.click('#sgsave'); await page.waitForFunction(c => S.signers.some(s => s.code === c) && $('sgform').hidden, code); return page.evaluate(c => S.signers.find(s => s.code === c).id, code); };
  const a = await add('P01', true), b = await add('P02', false), c = await add('P03', true);
  const attach = (w, sg) => page.evaluate(([w, sg]) => attachVideo(w, new File([new Uint8Array(500)], 'x.mp4', { type: 'video/mp4' }), sg), [w, sg]);
  assert.equal(await attach('Rahmat', a), ''); assert.equal(await attach('Kitob', c), ''); assert.equal(await attach('Men', 'self'), '');
  assert.match(await attach('Salom', b), /P02 video saqlashga rozilik bermagan/);
  assert.match(await page.evaluate(() => attachVideo('Katta', { size: 70 * 1048576 }, 'self')), /60 MB dan katta/);
  assert.deepEqual(await page.$$eval('#vwho option', o => o.map(x => x.textContent)), ['Videoda kim ko\'rinadi?', 'Men (o\'zim)', 'P01', 'P03']);
  await page.evaluate(async a => { await addSamples([{ id: uid(), l: 'Rahmat', f: Array(63).fill(.1), sg: a, ss: 's1' }]);
    await idbTx(['videos'], 'readwrite', t => t.objectStore('videos').put({ w: 'eski', blob: new Blob(['x']) })); }, a);   // eski versiyaning videosi: egasi yozilmagan
  await page.reload(); await ready(page); await page.waitForFunction(() => $('sgsel').options.length === 4);

  // Faqat video uchun rozilik qaytarildi: videosi o'chadi, ishtirokchi qoladi
  await page.click('[data-t="tn"]'); await page.selectOption('#sgsel', c); await page.uncheck('#sgv');
  await page.waitForFunction(() => !VIDBLOB.kitob); assert.match(await attach('Kitob', c), /rozilik bermagan/);
  // To'liq rozilik qaytarildi
  await page.selectOption('#sgsel', a); await page.click('#sgdel'); await page.waitForFunction(a => !S.signers.some(s => s.id === a), a);
  assert.ok(dialogs.some(d => /P01 va uning barcha yozuvlari \(1 ta namuna, 1 ta video\)/.test(d))); assert.ok(dialogs.some(d => /Egasi yozilmagan eski videolar ham bor: eski/.test(d)));
  await page.reload(); await ready(page);
  const left = await page.evaluate(async a => ({ videos: Object.keys(VIDBLOB), samples: S.samples.length, codes: S.signers.map(s => s.code).sort(),
    again: await addSamples([{ id: uid(), l: 'Rahmat', f: Array(63).fill(.1), sg: a, ss: 's2' }]) }), a);
  assert.deepEqual(left, { videos: ['men'], samples: 0, codes: ['P02', 'P03'], again: false });   // again: roziligi yo'q odamning namunasi yozilmaydi
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('import: avval ko\'rsatiladi, begona fayl lug\'atni buzolmaydi, bekor qilish mumkin', async () => {
  const { ctx, page, errors, hits } = await open();
  await page.evaluate(async rows => { S.builtin = false; await addSamples(rows.filter(q => q.l === 'HA').map(q => ({ ...q, id: uid(), sg: 'self' }))); await addSamples(rows.filter(q => q.l !== 'HA').map(q => ({ ...q, id: uid(), sg: 'self' }))); },
    [...many('HA', HA, 20), ...many('YO\'Q', YOQ, 20)]);
  const state = () => page.evaluate(f => ({ n: S.samples.length, ha: classify(f, null, 1)?.l, words: [...new Set(S.samples.map(q => q.l))].sort(), signers: S.signers.map(s => s.code), links: { ...LINKS } }), HA);
  const was = await state(); assert.equal(was.ha, 'HA');
  const signer = { id: 'x1', code: 'P01', hand: 'R', exp: 'ona', consent: Date.now() - 1e6, video: true, ism: 'Begona Ism' };
  const bad = { format: 'ishora-tarjimon', version: 4, device: 'begona-qurilma', signers: [signer, { ...signer, id: 'x2', code: 'P02', consent: 0 }],
    s: [...many('YO\'Q', HA, 40, { sg: 'x1' }), ...many('Kitob', KITOB, 10, { sg: 'x1' }), ...many('Suv', KITOB, 5, { sg: 'x2' }), ...many('Non', KITOB, 5),
      ...many('__proto__', KITOB, 3, { sg: 'x1' }), ...many('constructor', KITOB, 3, { sg: 'x1' }), { l: 'Katta', f: Array(63).fill(1e308), sg: 'x1' }],
    d: [{ l: '__proto__', d: Array(144).fill(.1), sg: 'x1' }],
    v: { rahmat: 'https://begona.example/v.mp4', salom: 'data/salom.mp4', yomon: 'javascript:alert(1)' } };
  await page.click('[data-t="lx"]');
  const pick = async data => { await page.setInputFiles('#file', file(data)); await page.waitForFunction(() => $('impd').open); return page.textContent('#impsum'); };
  let sum = await pick(bad);
  assert.match(sum, /Kitob/); assert.match(sum, /P01/); assert.match(sum, /5 ta \(egasining roziligi yozilmagan\)/); assert.match(sum, /8 ta \(buzilgan\)/);
  assert.match(await page.textContent('#impclasht'), /YO'Q ≈ HA/); assert.match(await page.textContent('#implinkst'), /begona\.example/);
  assert.equal(await page.isDisabled('#impok'), true, '"Men" yozuvlari kimniki ekani tanlanmaguncha qo\'shilmaydi');
  assert.deepEqual(await state(), was, 'tasdiqlanmaguncha hech narsa o\'zgarmaydi');
  await page.selectOption('#impwho', 'skip'); await page.click('#impok'); await page.waitForFunction(() => !$('impd').open);
  assert.deepEqual(await state(), { n: 50, ha: 'HA', words: ['HA', 'Kitob', 'YO\'Q'], signers: ['P01'], links: { salom: 'data/salom.mp4' } });
  assert.deepEqual(await page.evaluate(() => Object.keys(S.signers[0]).sort()), ['code', 'consent', 'exp', 'hand', 'id'], 'ism va boshqa qurilmada berilgan video roziligi olinmaydi');
  // Bekor qilish: import bilan kelgan hamma narsa ketadi (sahifa qayta ochilgandan keyin ham)
  await page.reload(); await ready(page); await page.click('[data-t="lx"]'); await page.click('#implist button'); await page.waitForFunction(() => S.samples.length === 40);
  assert.deepEqual(await page.evaluate(() => [S.signers.length, Object.keys(LINKS).length, IMPS.length]), [0, 0, 0]);
  // Rozilikni qaytarib olgan odam eski fayldan qaytib kelmaydi
  await pick(bad); await page.selectOption('#impwho', 'skip'); await page.click('#impok'); await page.waitForFunction(() => S.samples.length === 50);
  await page.evaluate(() => eraseSigner('x1')); assert.equal(await page.evaluate(() => S.samples.length), 40);
  sum = await pick(bad); assert.match(sum, /50 ta \(egasi rozilikni qaytarib olgan\)/); assert.doesNotMatch(sum, /Kitob/); await page.click('#impno');
  // O'z zaxira nusxasi: hammasi bor, hech narsa ikkilanmaydi
  await page.setInputFiles('#file', file(await page.evaluate(() => JSON.stringify(expData())))); await page.waitForFunction(() => /hammasi sizda bor/.test($('msg').textContent));
  await page.setInputFiles('#file', file('{buzuq')); await page.waitForFunction(() => /JSON fayl emas/.test($('msg').textContent));
  assert.equal(await page.evaluate(() => S.samples.length), 40); assert.deepEqual(errors, []); assert.deepEqual(hits, [], 'begona saytga so\'rov ketmasligi kerak');
  await ctx.close();
});

test('mikrofon: yoqilgani doim ko\'rinadi, ilova fonga o\'tsa o\'chadi', async () => {
  const { ctx, page, errors } = await open({ init: () => { window.__mic = 0;   // hozir nechta tinglovchi ishlayapti
    window.SpeechRecognition = window.webkitSpeechRecognition = class {
      start() { if (!this.on) { this.on = true; window.__mic++; } }
      stop() { if (this.on) { this.on = false; window.__mic--; this.onend?.(); } }
      abort() { this.stop(); } }; } });
  const hide = v => page.evaluate(v => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, v);
  const mic = () => page.evaluate(() => window.__mic), shown = () => page.isVisible('#micon');
  assert.equal(await shown(), false);
  await page.click('[data-t="hr"]'); await page.click('#lis'); assert.equal(await mic(), 1); assert.equal(await shown(), true);
  await page.click('[data-m="b"]'); assert.equal(await shown(), true, '"O\'zbekcha → Ishora" rejimida ham ko\'rinadi');
  await hide(true); assert.equal(await mic(), 0, 'fonda tinglamaydi');
  await hide(false); assert.equal(await mic(), 1, 'tez qaytilsa, suhbat davom etadi');
  await hide(true); await page.evaluate(() => { const n = Date.now; Date.now = () => n() + 61000; }); await hide(false);
  assert.equal(await mic(), 0, 'uzoq vaqtdan keyin o\'zi yoqilmaydi'); assert.equal(await shown(), false);
  await page.click('[data-t="ts"]'); await page.click('#tmic'); assert.equal(await mic(), 1); assert.equal(await shown(), true);
  await page.click('#micon'); assert.equal(await mic(), 0); assert.equal(await shown(), false);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('onlayn ovoz: matn faqat ruxsatdan keyin yuboriladi', async () => {
  const { ctx, page, errors } = await open({ init: () => { window.__said = [];
    const voices = [{ name: 'Microsoft Madina Online', lang: 'uz-UZ', localService: false }, { name: 'Qurilma', lang: 'ru-RU', localService: true }];
    Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => voices, speak: u => window.__said.push(u.voice.name + ': ' + u.text), cancel() {}, speaking: false, pending: false } });
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } }; } });
  const say = t => page.evaluate(t => { speak(t); return window.__said.at(-1); }, t);
  assert.equal(await say('Salom'), undefined); assert.equal(await page.isVisible('#nvd'), true); assert.equal(await page.textContent('#nvo'), 'Microsoft');
  await page.click('#nvn'); await page.waitForFunction(() => window.__said.length > 0);
  assert.deepEqual(await page.evaluate(() => window.__said), ['Qurilma: Salom']);
  assert.equal(await say('Rahmat'), 'Qurilma: Rahmat'); assert.equal(await page.isVisible('#nvd'), false, 'javob eslab qolinadi');
  await page.click('[data-t="st"]'); await page.check('#nvk'); assert.equal(await say('Xayr'), 'Microsoft Madina Online: Xayr');
  await page.reload(); await ready(page); assert.equal(await say('Ha'), 'Microsoft Madina Online: Ha');
  await page.click('[data-t="st"]'); await page.uncheck('#nvk'); assert.equal(await say('Men'), 'Qurilma: Men');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('ikki oyna: birida o\'chirilgan ma\'lumot ikkinchisida ham qolmaydi', async () => {
  const { ctx, page } = await open();
  // Boshqa oynadagi o'zgarish tufayli ombor qayta o'qilayotganda yozilgan namuna xotiradan tushib qolmaydi
  assert.equal(await page.evaluate(async () => { let lost = 0;
    for (let i = 0; i < 5; i++) { const read = dbLoad(), add = addSamples([{ id: uid(), l: 'W' + i, f: Array(63).fill(i / 10), sg: 'self', ss: 'a' }]); await Promise.all([read, add]); if (!S.samples.some(q => q.l === 'W' + i)) lost++; }
    await dbPurge(q => /^W/.test(q.l)); return lost + S.samples.length; }), 0);
  await page.evaluate(async rows => { S.signers.push({ id: 'p1', code: 'P01', hand: 'R', exp: 'ona', consent: Date.now() }); await saveSigner(S.signers[0]);
    await addSamples(rows.map(q => ({ ...q, id: uid(), sg: 'p1' }))); await addSamples([{ id: uid(), l: 'Men', f: Array(63).fill(.2), sg: 'self', ss: 'a' }]); }, many('HA', HA, 5));
  const two = await ctx.newPage(); two.on('dialog', d => d.accept()); await two.goto(site.url); await ready(two); await two.waitForFunction(() => S.samples.length === 6);
  await two.evaluate(() => { S.signer = 'p1'; S.dr = { l: 'HA', n: 0, max: 6, ss: uid(), sg: 'p1' }; });   // ikkinchi oynada shu odam yozib olinyapti
  await page.evaluate(() => eraseSigner('p1')); await two.waitForFunction(() => S.samples.length === 1);
  assert.deepEqual(await two.evaluate(async () => [S.signer, S.dr, await addDyn([{ id: uid(), l: 'HA', d: Array(144).fill(.1), sg: 'p1' }])]), ['self', null, false]);
  // Hammasini o'chirish: ikkinchi oyna ham bo'shaydi va eski namunalarni bazaga qaytarib yozmaydi
  await page.click('[data-t="st"]'); await Promise.all([two.waitForEvent('load'), page.click('#wipe')]);
  await ready(two); await ready(page); await two.waitForTimeout(300);
  for (const p of [page, two]) assert.equal(await p.evaluate(() => S.samples.length), 0);
  assert.equal(await two.evaluate(async () => (await idbTx(['samples'], 'readonly', t => idbReq(t.objectStore('samples').getAll()))).length), 0);
  await ctx.close();
});

test('Azure kaliti saqlanmaydi va faqat Microsoft manziliga ketadi', async () => {
  const { ctx, page, hits } = await open({ init: () => { if (!sessionStorage.getItem('bir')) { sessionStorage.setItem('bir', '1');
    localStorage.setItem('ishora_tts', JSON.stringify({ key: 'MAXFIY-ESKI', reg: 'westeurope', voice: 'uz-UZ-SardorNeural' })); } } });
  const stored = () => page.evaluate(() => JSON.stringify({ ...localStorage }));
  assert.doesNotMatch(await stored(), /MAXFIY/); assert.equal(await page.inputValue('#tv'), 'uz-UZ-SardorNeural');
  await page.click('[data-t="st"]');
  const set = async (k, r) => { await page.fill('#tk', k); await page.fill('#tg', r); await page.dispatchEvent('#tg', 'change'); };
  await set('MAXFIY-YANGI', 'begona.example/x?'); assert.match(await page.textContent('#msg'), /Region noto'g'ri/);
  await page.click('#tt'); await page.waitForTimeout(200); assert.deepEqual(hits, []);
  await set('MAXFIY-YANGI', 'westeurope'); await page.click('#tt'); await page.waitForTimeout(300);
  assert.deepEqual(hits, ['POST https://westeurope.tts.speech.microsoft.com/cognitiveservices/v1']);
  assert.doesNotMatch(await stored(), /MAXFIY/); await page.reload(); await ready(page); assert.equal(await page.evaluate(() => TTS.key), '');
  await ctx.close();
});

test('server manzili: faqat https://….workers.dev', async () => {
  const { ctx, page } = await open();
  const ok = u => page.evaluate(u => okServerUrl(u), u);
  for (const u of ['https://ishora.nom.workers.dev', 'https://ishora.nom.workers.dev/']) assert.equal(await ok(u), true, u);
  for (const u of ['http://a.workers.dev', 'https://workers.dev.begona.example', 'https://begona.example/a.workers.dev', 'https://a.workers.dev:8443', 'https://u:p@a.workers.dev', 'javascript:1', 'x']) assert.equal(await ok(u), false, u);
  await ctx.close();
});

test('service worker: "?x=1" havolalar telefon xotirasini to\'ldirmaydi', async () => {
  const { ctx, page } = await open({ sw: true });
  await page.evaluate(() => navigator.serviceWorker.ready); await page.reload(); await ready(page);
  const count = () => page.evaluate(async () => { let n = 0; for (const k of await caches.keys()) n += (await (await caches.open(k)).keys()).length; return n; });
  const n = await count(); assert.ok(n > 20);
  for (let i = 0; i < 4; i++) await page.goto(site.url + '?x=' + i);
  await page.evaluate(async () => { for (let i = 0; i < 4; i++) await fetch('js/core.js?y=' + i).then(r => r.text()); await fetch('README.md').then(r => r.text()); }); await page.waitForTimeout(300);
  assert.equal(await count(), n);
  await ctx.setOffline(true); await page.goto(site.url + '?x=9'); assert.equal(await page.title(), 'Ishora tarjimon');   // internetsiz ham ochiladi
  await ctx.close();
});
