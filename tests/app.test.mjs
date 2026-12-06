// Ilovaning avtomatik sinovlari: haqiqiy brauzerda (Chromium) ochib tekshiradi.
// Ishga tushirish: npm test   (birinchi marta: npm install && npx playwright install chromium)
// Kamera va qo'l modeli yuklanmaydi: CDN so'rovlari to'sib qo'yiladi, sinovlar shunga bog'liq emas.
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

async function open({ sw = false, seen = true, setup } = {}) {
  const ctx = await browser.newContext({ serviceWorkers: sw ? 'allow' : 'block' });
  await ctx.route(/cdn\.jsdelivr\.net|storage\.googleapis\.com/, r => r.abort());
  if (seen) await ctx.addInitScript(() => { if (!localStorage.getItem('ishora_pv')) localStorage.setItem('ishora_pv', '99'); });
  if (setup) await setup(ctx);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(site.url);
  await page.waitForFunction(() => typeof S !== 'undefined' && document.readyState === 'complete');
  await page.waitForTimeout(300);
  return { ctx, page, errors };
}

test('ilova xatosiz ochiladi', async () => {
  const { ctx, page, errors } = await open();
  assert.equal(await page.title(), 'Ishora tarjimon');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('maxfiylik xabari faqat bir marta chiqadi', async () => {
  const { ctx, page } = await open({ seen: false });
  assert.equal(await page.evaluate(() => $('pv').open), true);
  await page.click('#pvok');
  await page.reload(); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => $('pv').open), false);
  await ctx.close();
});

test('gap tuzish qoidalari', async () => {
  const { ctx, page } = await open();
  const cases = [
    [['MEN', 'MAKTAB', 'BORMOQ'], 'Men maktabga boraman.'],
    [['KECHA', 'U', 'KITOB', "O'QIMOQ"], "Kecha u kitob o'qidi."],
    [['BIZ', 'HOZIR', 'ISHLAMOQ'], 'Biz hozir ishlayapmiz.'],
    [['MEN', 'ERTAGA', 'KELMOQ', "YO'Q"], 'Men ertaga kelmayman.'],
    [['SEN', 'TALABA', '?'], 'Sen talabamisan?'],
    [['MEN', 'SHIFOKOR', 'EMAS'], 'Men shifokor emasman.'],
    [['ULAR', 'KECHA', 'QISHLOQ', 'KETMOQ'], 'Ular kecha qishloqqa ketdilar.'],
    [['U', 'HOZIR', 'UY', 'KELMOQ'], 'U hozir uyga kelyapti.'],
    [['MEN', 'NON', 'YEMOQ'], 'Men non yeyman.'],
    [['U', 'KITOB', 'Oʻqimoq'], "U kitob o'qiydi."],
    [['MEN', 'YORDAM', 'KERAK'], 'Menga yordam kerak.'],
    [['MEN', 'KASALXONA', 'BORMOQ', 'KERAK'], 'Men kasalxonaga borishim kerak.'],
    [['SIZ', "O'QIMOQ", 'KERAK'], "Siz o'qishingiz kerak."],
    [['U', 'DORI', 'KERAK', "YO'Q"], 'Unga dori kerak emas.'],
    [['SIZ', 'YORDAM', 'KERAK', '?'], 'Sizga yordam kerakmi?'],   // tutuq belgisi har xil yozilsa ham ishlaydi
  ];
  for (const [g, want] of cases) assert.equal(await page.evaluate(g => buildSentence(g), g), want, g.join(' '));
  await ctx.close();
});

test('tanish (classify): o\'rgatilgan ishorani topadi, noaniqni rad etadi', async () => {
  const { ctx, page } = await open();
  const r = await page.evaluate(() => {
    S.builtin = false; S.thr = .8;
    const mk = (base, noise) => Array.from({ length: 63 }, (_, i) => base[i % base.length] + (Math.random() - .5) * noise);
    const A = [0, 0, 0, .5, -1, 0], B = [0, 0, 0, -.8, .6, .3];
    S.samples = [];
    for (let i = 0; i < 10; i++) { S.samples.push({ id: 'a' + i, l: 'SALOM', f: mk(A, .02) }); S.samples.push({ id: 'b' + i, l: 'RAHMAT', f: mk(B, .02) }); }
    S.ver++;
    const a = classify(mk(A, .02), null, 1), b = classify(mk(B, .02), null, 1);
    const far = classify(Array(63).fill(5), null, 1);
    return { a: a && a.l, b: b && b.l, far };
  });
  assert.equal(r.a, 'SALOM'); assert.equal(r.b, 'RAHMAT'); assert.equal(r.far, null);
  await ctx.close();
});

test('ishoralar IndexedDB\'da saqlanadi va qayta ochilganda qaytadi', async () => {
  const { ctx, page } = await open();
  await page.evaluate(async () => {
    const add = Array.from({ length: 5 }, (_, i) => ({ id: uid(), l: 'SINOV', f: Array(63).fill(i / 10), sg: 'self' }));
    S.samples.push(...add); await saveSamples(add, []);
  });
  await page.reload(); await page.waitForFunction(() => DB.ok && S.samples.length > 0);
  assert.equal(await page.evaluate(() => S.samples.filter(q => q.l === 'SINOV').length), 5);
  await ctx.close();
});

test('lug\'atda zararli nom kod sifatida ishlamaydi (XSS)', async () => {
  const { ctx, page, errors } = await open();
  const bad = '<img src=x onerror="window.__x=1">';
  await page.evaluate(b => { S.samples.push({ id: uid(), l: b, f: Array(63).fill(0) }); S.ver++; }, bad);
  await page.click('[data-t="lx"]'); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.__x), undefined);
  assert.ok((await page.textContent('#lex')).includes(bad));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('server: AI gap va ovoz server orqali, server buzilsa zaxira ishlaydi', async () => {
  let broken = false; const hits = [];
  const { ctx, page } = await open({ setup: ctx => ctx.route('https://srv.test/**', r => {
    const u = new URL(r.request().url()); hits.push(u.pathname);
    const H = { 'Access-Control-Allow-Origin': new URL(site.url).origin, 'Content-Type': 'application/json' };
    if (u.pathname === '/health') return r.fulfill({ headers: H, body: '{"app":"ishora-tarjimon","tts":true,"sentence":true}' });
    if (broken) return r.fulfill({ status: 502, headers: H, body: '{}' });
    if (u.pathname === '/sentence') return r.fulfill({ headers: H, body: '{"sentence":"Men maktabga boraman, albatta."}' });
    return r.fulfill({ headers: { ...H, 'Content-Type': 'audio/mpeg' }, body: Buffer.alloc(8) });
  }) });
  await page.click('[data-t="st"]'); await page.fill('#srv', 'https://srv.test'); await page.dispatchEvent('#srv', 'change');
  await page.waitForFunction(() => SRV.ok);
  await page.click('[data-t="tr"]');
  await page.evaluate(() => { S.words = ['MEN', 'MAKTAB', 'BORMOQ']; S.mode = 'both'; render(); });
  await page.click('#gapb'); await page.waitForFunction(() => GAP.ai);
  assert.equal(await page.textContent('#gapt'), 'Men maktabga boraman, albatta.');
  await page.click('#say'); await page.waitForTimeout(300);
  assert.ok(hits.includes('/tts'));
  broken = true;
  await page.evaluate(() => { S.words = ['SEN', 'TALABA', '?']; render(); });
  await page.click('#gapb'); await page.waitForFunction(() => !GAP.busy);
  assert.equal(await page.textContent('#gapt'), 'Sen talabamisan?');
  await ctx.close();
});

test('"Barcha ma\'lumotlarimni o\'chirish" hammasini tozalaydi', async () => {
  const { ctx, page } = await open();
  page.on('dialog', d => d.accept());
  await page.evaluate(async () => { const q = { id: uid(), l: 'X', f: Array(63).fill(0) }; S.samples.push(q); await saveSamples([q], []); S.server = 'https://a.test'; saveSet(); });
  await page.click('[data-t="st"]'); await page.click('#wipe');
  await page.waitForLoadState(); await page.waitForFunction(() => typeof DB !== 'undefined' && DB.ok);
  assert.equal(await page.evaluate(() => S.samples.length), 0);
  assert.equal(await page.evaluate(() => S.server), '');
  await ctx.close();
});

test('PWA: ikkinchi ochilishda internetsiz ham ishlaydi', async () => {
  const { ctx, page } = await open({ sw: true });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); await page.waitForTimeout(500);
  await ctx.setOffline(true);
  await page.reload();
  assert.equal(await page.title(), 'Ishora tarjimon');
  for (const p of ['privacy.html', 'consent.html']) { await page.goto(site.url + p); assert.ok((await page.title()).includes('Ishora tarjimon')); }
  await ctx.close();
});

test('hujjat sahifalari ochiladi', async () => {
  const ctx = await browser.newContext(); const page = await ctx.newPage();
  for (const p of ['privacy.html', 'consent.html']) {
    const r = await page.goto(site.url + p); assert.equal(r.status(), 200);
    assert.ok(await page.locator('h1').count());
  }
  await ctx.close();
});

test('fikr bildirish: matn va qurilma ma\'lumoti nusxalanadi', async () => {
  const { ctx, page } = await open();
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.click('[data-t="st"]');
  await page.selectOption('#fbk', 'sign'); await page.fill('#fbt', 'Rahmat Salom deb tanildi');
  await page.click('#fbc'); await page.waitForTimeout(200);
  const t = await page.evaluate(() => navigator.clipboard.readText());
  assert.ok(t.startsWith("[Ishora noto'g'ri tanildi] Rahmat Salom deb tanildi"));
  assert.match(t, /Ilova: \d+\.\d+\.\d+/);
  await page.uncheck('#fbd'); await page.click('#fbc'); await page.waitForTimeout(200);
  assert.ok(!(await page.evaluate(() => navigator.clipboard.readText())).includes('Ilova:'));
  await ctx.close();
});

test('suhbat: ovozdan, yozuvdan va ishoradan kelgan gaplar, katta ko\'rsatish', async () => {
  const { ctx, page, errors } = await open({ setup: ctx => ctx.addInitScript(() => {
    // Soxta nutq tanish: sinov window.__say('matn') bilan "gapiradi"
    window.SpeechRecognition = window.webkitSpeechRecognition = class {
      start() { window.__sr = this; } stop() { this.onend && this.onend(); }
    };
    window.__say = t => window.__sr.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: t }], { isFinal: true })] });
  }) });
  await page.click('[data-t="hr"]');
  assert.match(await page.textContent('#chat'), /Hali gap yo'q/);
  await page.evaluate(() => { window.__spoken = []; speak = t => window.__spoken.push(t); });
  await page.click('#lis');
  await page.evaluate(() => window.__say('Qayerga borasiz?'));
  await page.fill('#ty', 'Men kasalxonaga boraman'); await page.press('#ty', 'Enter');
  const items = await page.$$eval('#chat li', l => l.map(x => x.dataset.via + ':' + x.querySelector('p').textContent));
  assert.deepEqual(items, ['voice:Qayerga borasiz?', 'text:Men kasalxonaga boraman']);
  assert.match(await page.textContent('#chat'), /🗣 Ovozdan.*✍ Yozuvdan/s);
  assert.deepEqual(await page.evaluate(() => window.__spoken), ['Men kasalxonaga boraman']);
  assert.equal(await page.inputValue('#ty'), '');
  await page.click('#chat li.them'); assert.equal(await page.isVisible('#bigv'), true);
  assert.equal(await page.textContent('#bigt'), 'Qayerga borasiz?');
  await page.keyboard.press('Escape'); assert.equal(await page.isHidden('#bigv'), true);
  // ishoralardan tuzilgan gap ham suhbatga tushadi
  await page.click('[data-t="tr"]'); await page.evaluate(() => { S.mode = 'both'; S.words = ['RAHMAT']; render(); });
  await page.click('#say'); await page.click('[data-t="hr"]');
  assert.equal(await page.locator('#chat li').count(), 3);
  assert.equal(await page.getAttribute('#chat li:last-child', 'data-via'), 'sign');
  await page.click('#hc'); assert.match(await page.textContent('#chat'), /Hali gap yo'q/);
  assert.deepEqual(errors, []);
  await ctx.close();
});
