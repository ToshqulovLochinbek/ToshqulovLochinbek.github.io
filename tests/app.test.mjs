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
const SRV_TEST = 'https://ishora.sinov.workers.dev';   // ilova faqat *.workers.dev serverga ulanadi (CSP va js/server.js)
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
  const { ctx, page } = await open({ setup: ctx => ctx.route(SRV_TEST + '/**', r => {
    const u = new URL(r.request().url()); hits.push(u.pathname);
    const H = { 'Access-Control-Allow-Origin': new URL(site.url).origin, 'Content-Type': 'application/json' };
    if (u.pathname === '/health') return r.fulfill({ headers: H, body: '{"app":"ishora-tarjimon","tts":true,"sentence":true}' });
    if (broken) return r.fulfill({ status: 502, headers: H, body: '{}' });
    if (u.pathname === '/sentence') return r.fulfill({ headers: H, body: '{"sentence":"Men maktabga boraman, albatta."}' });
    return r.fulfill({ headers: { ...H, 'Content-Type': 'audio/mpeg' }, body: Buffer.alloc(8) });
  }) });
  await page.click('[data-t="st"]'); await page.fill('#srv', SRV_TEST); await page.dispatchEvent('#srv', 'change');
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

test('yangilanish: yangi sahifa eski dastur fayllari bilan aralashib qolmaydi', async t => {
  // GitHub Pages kabi: fayllarni brauzer 10 daqiqa keshlaydi. Shu 10 daqiqa ichida saytga yangi versiya chiqadi
  let v = '1'; const changed = { '/index.html': b => String(b).replace('<body', `<body data-v="${v}"`), '/js/core.js': b => b + `\nwindow.__v='${v}';` };
  const s = await serve(ROOT, 0, { headers: { 'Cache-Control': 'max-age=600' }, change: (p, b) => changed[p] ? changed[p](b) : b });
  const ctx = await browser.newContext(), page = await ctx.newPage(), look = () => page.evaluate(() => [document.body.dataset.v, window.__v]);
  t.after(async () => { await ctx.close(); s.close(); });
  await page.goto(s.url); await page.evaluate(() => navigator.serviceWorker.ready); await page.reload();
  assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller)); assert.deepEqual(await look(), ['1', '1']);
  v = '2'; await page.goto('about:blank'); await page.goto(s.url);
  assert.deepEqual(await look(), ['2', '2'], 'sahifa va dastur bitta versiyada');
});

test('hujjat sahifalari ochiladi', async () => {
  const ctx = await browser.newContext(); await ctx.addInitScript(() => { window.__chop = 0; window.print = () => { window.__chop++; }; });
  const page = await ctx.newPage(), errors = []; page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  for (const p of ['privacy.html', 'consent.html']) {
    const r = await page.goto(site.url + p); assert.equal(r.status(), 200);
    assert.ok(await page.locator('h1').count());
  }
  await page.click('#pr'); assert.equal(await page.evaluate(() => window.__chop), 1, 'rozilik varag\'ini chop etish tugmasi');
  assert.deepEqual(errors, []);   // CSP hech narsani to'smasligi kerak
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

test('"Noto\'g\'ri tanildi": so\'z almashtiriladi va ilova undan o\'rganadi', async () => {
  const { ctx, page, errors } = await open();
  const before = await page.evaluate(() => {
    S.builtin = false; S.auto = false; S.thr = .8;
    const mk = (base, noise) => Array.from({ length: 63 }, (_, i) => base[i % base.length] + (Math.random() - .5) * noise);
    const A = [0, 0, 0, .5, -1, 0], B = [0, 0, 0, -.8, .6, .3];
    // C: foydalanuvchi aslida RAHMAT ko'rsatdi, lekin qo'li SALOM'ga yaqinroq: ilova adashadi
    window.C = A.map((x, i) => .7 * x + .3 * B[i]); window.mk = mk;
    S.samples = [];
    for (let i = 0; i < 10; i++) { S.samples.push({ id: 'a' + i, l: 'SALOM', f: mk(A, .02) }); S.samples.push({ id: 'b' + i, l: 'RAHMAT', f: mk(B, .02) }); }
    S.ver++;
    if (classify(mk(C, .02), null, 1)?.l !== 'SALOM') throw new Error('C avval SALOM deb tanilishi kerak');
    // Kamera oqimini taqlid qilish: kadrlar keladi, ishora barqaror turib so'zga aylanadi
    const t0 = performance.now();
    for (let i = 0; i < 8; i++) fixFrame(mk(C, .02));
    stabilize({ l: 'SALOM', c: .9 }, t0); stabilize({ l: 'SALOM', c: .9 }, t0 + S.hold + 10);
    return S.samples.filter(q => q.l === 'RAHMAT').length;
  });
  assert.deepEqual(await page.evaluate(() => S.words), ['SALOM']);
  assert.equal(await page.isVisible('#fix'), true);
  await page.click('#fix');
  assert.equal(await page.textContent('#fixw'), 'SALOM');
  await page.click('#fixa button:has-text("RAHMAT")');
  assert.deepEqual(await page.evaluate(() => S.words), ['RAHMAT']);
  assert.equal(await page.isVisible('#fix'), false);
  const after = await page.evaluate(() => S.samples.filter(q => q.l === 'RAHMAT').length);
  assert.ok(after > before, 'yangi namunalar qo\'shilishi kerak');
  // Endi o'sha qo'l holati RAHMAT deb taniladi: ilova tuzatishdan o'rgandi
  assert.equal(await page.evaluate(() => { const f = mk(C, .02); return classify(f, null, 1)?.l || 'yo\'q'; }), 'RAHMAT');

  // Harakatli ishora: "Bu ishora emas edi" so'zni o'chiradi, hech narsa saqlanmaydi
  await page.evaluate(() => { addWord('NON'); fixNote('dyn', 'NON', Array(144).fill(.1)); });
  const dyn0 = await page.evaluate(() => S.dyn.length);
  await page.click('#fix'); await page.click('#fixx');
  assert.deepEqual(await page.evaluate(() => S.words), ['RAHMAT']);
  assert.equal(await page.evaluate(() => S.dyn.length), dyn0);

  // Qo'lda yozilgan so'z bilan tuzatish, "o'rgansin" belgisi olib tashlangan
  await page.evaluate(() => { addWord('SUV'); fixNote('static', 'SUV', [mk(C, .02)]); });
  await page.click('#fix'); await page.uncheck('#fixs'); await page.fill('#fixi', 'Choy'); await page.click('#fixok');
  assert.deepEqual(await page.evaluate(() => S.words), ['RAHMAT', 'Choy']);
  assert.equal(await page.evaluate(() => S.samples.some(q => q.l === 'Choy')), false);

  // Tez ibora bosilsa (tanilmagan so'z), tugma ko'rinmaydi
  await page.evaluate(() => { addWord('SUV'); fixNote('static', 'SUV', [mk(C, .02)]); addWord('Rahmat'); });
  assert.equal(await page.isVisible('#fix'), false);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('neyron model: o\'rganadi, eski usul bilan solishtiriladi, saqlanadi, ishtirokchi bilan o\'chadi', async () => {
  const { ctx, page, errors } = await open();
  page.on('dialog', d => d.accept());
  await page.evaluate(async () => {
    // 3 ishtirokchi x 4 ishora x 2 seans. Har bir odam qo'lini o'zicha biroz buradi va boshqacha kattalikda ko'rsatadi.
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const base = Array.from({ length: 4 }, () => Array.from({ length: 63 }, () => rnd() * 2 - 1));
    window.base = base;
    const people = [{ id: 'p1', th: -.18, k: .92 }, { id: 'p2', th: 0, k: 1 }, { id: 'p3', th: .18, k: 1.08 }];
    window.shape = (c, th, k, noise) => { const b = base[c], f = new Array(63), co = Math.cos(th), si = Math.sin(th);
      for (let i = 0; i < 63; i += 3) { f[i] = (b[i] * co - b[i + 1] * si) * k + (rnd() - .5) * noise; f[i + 1] = (b[i] * si + b[i + 1] * co) * k + (rnd() - .5) * noise; f[i + 2] = b[i + 2] * k + (rnd() - .5) * noise; }
      return f; };
    S.samples = []; S.signers = [];
    for (const p of people) {
      S.signers.push({ id: p.id, code: p.id.toUpperCase(), hand: 'R', exp: 'ona', consent: Date.now() });
      await saveSigner(S.signers.at(-1));
      for (let c = 0; c < 4; c++) for (let s = 0; s < 2; s++) for (let i = 0; i < 20; i++)
        S.samples.push({ id: uid(), l: 'ISHORA' + c, f: shape(c, p.th, p.k, .05), sg: p.id, ss: p.id + c + s });
    }
    await saveSamples(S.samples, []);
    S.builtin = false; S.thr = .8; S.ver++;
  });
  await page.click('[data-t="lx"]'); await page.click('#nnb');
  await page.waitForFunction(() => !NN.busy && NN.models, null, { timeout: 60000 });
  const info = await page.evaluate(() => NN.info);
  assert.equal(info.mode, 'cross'); assert.equal(info.people, 3); assert.ok(info.tot > 0);
  assert.ok(info.nn >= .8, 'neyron model yangi odamda yaxshi tanishi kerak: ' + info.nn);
  assert.match(await page.textContent('#nnr'), /eski usul \d+%, neyron \d+%/);

  // Tanlangan bo'lsa, tanish neyron model orqali ishlaydi; ishora bo'lmagan qo'l holati rad etiladi
  const r = await page.evaluate(() => { S.rec = 'nn';
    return { a: classify(shape(2, .1, 1.03, .05), null, 1), junk: classify(Array(63).fill(4), null, 1) }; });
  assert.equal(r.a?.l, 'ISHORA2'); assert.equal(r.a?.src, 'neyron'); assert.equal(r.junk, null);
  // Eski usul tanlansa, neyron model ishlatilmaydi
  assert.notEqual(await page.evaluate(() => { S.rec = 'knn'; return classify(shape(2, 0, 1, .05), null, 1)?.src; }), 'neyron');

  // Qayta ochilganda model bazadan yuklanadi
  await page.reload(); await page.waitForFunction(() => typeof NN !== 'undefined' && NN.models, null, { timeout: 10000 });
  assert.equal(await page.evaluate(() => NN.info.people), 3);

  // Ishtirokchi rozilikni qaytarib olsa, model ham o'chiriladi
  await page.click('[data-t="tn"]'); await page.selectOption('#sgsel', 'p2');
  await page.click('#sgdel');
  await page.waitForFunction(() => NN.models === null);
  for (let i = 0; i < 50 && await page.evaluate(() => idbTx(['meta'], 'readonly', t => idbReq(t.objectStore('meta').get('nn')))); i++) await page.waitForTimeout(100);
  await page.reload(); await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => NN.models), null);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('neyron model: harakatli ishoralarni ham o\'rganadi va jonli tanishda ishlatadi', async () => {
  const { ctx, page, errors } = await open();
  await page.evaluate(async () => {
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // 4 xil harakat: aylana, chiziq, zigzag, yoy. Odamlar tezligi (g), burchagi (th) va kattaligi (k) bilan farq qiladi
    const paths = [t => [Math.cos(t * 6.28) - 1, Math.sin(t * 6.28)], t => [t * 2, t], t => [t * 2, (Math.floor(t * 4) % 2) * .6], t => [t * 2, -Math.sin(t * 3.14) * 1.2]];
    const tips = paths.map(() => Array.from({ length: 10 }, () => rnd() * 2 - 1));
    window.dynOf = (c, th, k, g) => { const d = [], co = Math.cos(th), si = Math.sin(th);
      for (let i = 0; i < 12; i++) { const [x, y] = paths[c](Math.pow(i / 11, g));
        d.push((x * co - y * si) * k + (rnd() - .5) * .05, (x * si + y * co) * k + (rnd() - .5) * .05, ...tips[c].map(v => v * .5 + (rnd() - .5) * .05)); }
      return d; };
    const people = [{ id: 'q1', th: -.2, k: .9, g: .8 }, { id: 'q2', th: 0, k: 1, g: 1 }, { id: 'q3', th: .2, k: 1.1, g: 1.25 }];
    S.samples = []; S.dyn = [];
    for (const p of people) for (let c = 0; c < 4; c++) for (let s = 0; s < 2; s++) for (let r = 0; r < 6; r++)
      S.dyn.push({ id: uid(), l: 'HARAKAT' + c, d: dynOf(c, p.th, p.k, p.g), sg: p.id, ss: p.id + c + s });
    S.thr = .8; S.ver++;
  });
  await page.click('[data-t="lx"]'); await page.click('#nnb');
  await page.waitForFunction(() => !NN.busy && NN.models, null, { timeout: 60000 });
  const info = await page.evaluate(() => NN.info);
  assert.equal(info.mode, 'cross'); assert.ok(info.dtot > 0); assert.equal(info.tot, 0);
  assert.ok(info.dnn >= .8, 'harakatli ishoralar uchun neyron model yangi odamda yaxshi tanishi kerak: ' + info.dnn);
  assert.match(await page.textContent('#nnr'), /Harakatli \(4 ta\): eski usul \d+%, neyron \d+%/);
  // Jonli tanish: kamera harakat izini topganda neyron model ishlatiladi (yangi odam: boshqa tezlik va burchak)
  const words = await page.evaluate(() => { S.rec = 'nn'; S.words = []; S.dr = null;
    const d = dynOf(3, .12, 1.05, 1.15);
    const desc0 = window.desc, pred0 = window.nnPredict; let used = 0;
    window.desc = () => d; window.nnPredict = (m, x) => { if (m.inp === 144) used++; return pred0(m, x); };
    segment(new Array(10).fill({})); window.desc = desc0; window.nnPredict = pred0;
    return { w: S.words, used }; });
  assert.deepEqual(words.w, ['HARAKAT3']); assert.equal(words.used, 1, 'neyron model ishlatilishi kerak');
  // Ishoraga umuman o'xshamagan harakat rad etiladi
  assert.equal(await page.evaluate(() => classifyDynFull(S.dyn, NN.models, Array(144).fill(3))), null);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('tana nuqtalari: bir xil qo\'l shakli, har xil joy farqlanadi; joy saqlanadi', async () => {
  const { ctx, page, errors } = await open();
  // Model yuklanmasa (internet yo'q): ilova yiqilmaydi, sozlama o'chadi
  const failed = await page.evaluate(async () => { S.pose = true; $('pse').checked = true; await poseEnsure(); return { pose: S.pose, box: $('pse').checked, msg: $('msg').textContent }; });
  assert.deepEqual([failed.pose, failed.box], [false, false]); assert.match(failed.msg, /Tana nuqtalari modeli yuklanmadi/);

  const r = await page.evaluate(async () => {
    S.pose = true; S.builtin = false; S.thr = .8;
    // Yelkalar: (0.4, 0.5) va (0.6, 0.5) -> yelka kengligi 0.2, o'rtasi (0.5, 0.5)
    const P = Array.from({ length: 33 }, () => ({ x: .5, y: .5, z: 0, visibility: 1 })); P[11] = { x: .6, y: .5, z: 0, visibility: 1 }; P[12] = { x: .4, y: .5, z: 0, visibility: 1 };
    POSE.lm = P; POSE.t = performance.now();
    const hand = (x, y) => Array.from({ length: 21 }, (_, i) => ({ x: x + (i % 5) * .01, y: y + Math.floor(i / 5) * .01, z: 0 }));
    const loc = bodyLoc(hand(.48, .28), 'Right'), locL = bodyLoc(hand(.48, .28), 'Left');
    // Bir xil qo'l shakli: YUZ oldida = SALOM, KO'KRAK oldida = RAHMAT
    const mk = () => Array.from({ length: 63 }, (_, i) => [0, 0, 0, .5, -1, 0][i % 6] + (Math.random() - .5) * .02);
    S.samples = [];
    for (let i = 0; i < 10; i++) { S.samples.push({ id: uid(), l: 'SALOM', f: mk(), p: [0, -1 + (Math.random() - .5) * .1], sg: 'self', ss: 'a' });
      S.samples.push({ id: uid(), l: 'RAHMAT', f: mk(), p: [0, .6 + (Math.random() - .5) * .1], sg: 'self', ss: 'b' }); }
    S.ver++;
    let face = 0, chest = 0;   // 20 martadan: joy bilan har safar to'g'ri tanilishi kerak
    for (let i = 0; i < 20; i++) { if (classify(mk(), null, 1, [0, -.95])?.l === 'SALOM') face++; if (classify(mk(), null, 1, [.05, .55])?.l === 'RAHMAT') chest++; }
    // Kamera kadri: yozib olish paytida joy ham yoziladi
    rec = { l: 'X', n: 0, buf: [], q: [], pb: [] };
    onRes({ multiHandLandmarks: [hand(.48, .28)], multiHandedness: [{ label: 'Right' }] });
    const recP = rec.pb[0], st = $('st').textContent; rec = null;
    // Bazaga yozib, qayta o'qish: joy saqlanadi
    await saveSamples(S.samples.slice(0, 2), []);
    return { loc, locL, face, chest, recP, st };
  });
  assert.deepEqual(r.loc.map(x => +x.toFixed(2)), [.1, -1.05]);   // kaft markazi (9-nuqta): (0.52, 0.29)
  assert.deepEqual(r.locL.map(x => +x.toFixed(2)), [-.1, -1.05]);   // chapaqay: ko'zgudagidek
  assert.equal(r.face, 20); assert.equal(r.chest, 20);
  assert.deepEqual(r.recP.map(x => +x.toFixed(2)), [.1, -1.05]); assert.match(r.st, /tana ✓/);

  // Neyron model ham joyni o'rganadi
  const nn = await page.evaluate(async () => { const m = (await nnTrain(S.samples, [])); const mod = m[63];
    const f = Array.from({ length: 63 }, (_, i) => [0, 0, 0, .5, -1, 0][i % 6]);
    return { inp: mod.inp, hin: mod.hin, face: nnPredict(mod, f, [0, -1]).l, chest: nnPredict(mod, f, [0, .6]).l, valid: nnValid(mod) }; });
  assert.deepEqual(nn, { inp: 65, hin: 63, face: 'SALOM', chest: 'RAHMAT', valid: true });

  await page.reload(); await page.waitForFunction(() => typeof S !== 'undefined' && S.samples.length > 0, null, { timeout: 10000 });
  assert.ok(await page.evaluate(() => S.samples.some(q => Array.isArray(q.p) && q.p.length === 2)), 'joy bazada saqlanishi kerak');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('darsdan kesib olish: bo\'laklar belgilanadi, saqlanadi va o\'rgatiladi', async () => {
  const { ctx, page, errors } = await open();
  await page.click('[data-t="tn"]');
  // 3 soniyalik sinov videosi (brauzerning o'zida yasaladi)
  await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 160; c.height = 120; const g = c.getContext('2d');
    const rec = new MediaRecorder(c.captureStream(15), { mimeType: 'video/webm' }); const parts = [];
    rec.ondataavailable = e => parts.push(e.data);
    const done = new Promise(r => rec.onstop = r); rec.start(200);
    const t0 = performance.now();
    await new Promise(r => { const tick = () => { g.fillStyle = `hsl(${(performance.now() - t0) / 10},60%,50%)`; g.fillRect(0, 0, 160, 120);
      if (performance.now() - t0 < 3000) requestAnimationFrame(tick); else r(); }; tick(); });
    rec.stop(); await done;
    window.lessonFile = new File(parts, 'dars-1.webm', { type: 'video/webm' });
    lcOpen(lessonFile);
  });
  await page.waitForFunction(() => $('lcv').readyState >= 1);
  const seek = t => page.evaluate(t => new Promise(r => { const v = $('lcv'); v.addEventListener('seeked', r, { once: true }); v.currentTime = t; }), t);
  await seek(.4); await page.click('#lcs'); await seek(1.6); await page.click('#lce');
  assert.match(await page.textContent('#lcmark'), /Boshi: 0:00\.4 · Oxiri: 0:01\.6 \(1\.2 s\)/);
  await page.click('#lcadd'); assert.match(await page.textContent('#lcmsg'), /So'zni yozing/);
  await page.fill('#lcw', 'Rahmat'); await page.selectOption('#lct', 'st'); await page.click('#lcadd');
  assert.equal(await page.locator('#lclist li').count(), 1);
  assert.match(await page.textContent('#lclist'), /1\. Rahmat · 0:00\.4–0:01\.6 · qo'l holati/);
  // Belgilar saqlanadi: shu videoni qayta ochsa, qaytadi
  assert.equal(await page.evaluate(() => { LC.clips = []; lcOpen(lessonFile); return LC.clips.length; }), 1);

  // O'qituvchi uchun ishtirokchi tanlanmagan bo'lsa, o'rgatilmaydi
  await page.click('#lcgo'); assert.match(await page.textContent('#msg'), /ishtirokchi qo'shing/);
  // Soxta qo'l aniqlash modeli: har kadrda bir xil (qimirlamagan) qo'l
  await page.evaluate(async () => {
    S.signers.push({ id: 'yt1', code: 'YT01', hand: 'R', exp: 'tarj', consent: Date.now() }); S.signer = 'yt1';
    const hand = Array.from({ length: 21 }, (_, i) => ({ x: .5 + (i % 5) * .02, y: .5 + Math.floor(i / 5) * .02, z: 0 }));
    ENGINE = { name: 'soxta', detect: () => ({ multiHandLandmarks: [hand.map(p => ({ ...p }))], multiHandedness: [{ label: 'Right' }] }) };
  });
  await page.click('#lcgo');
  await page.waitForFunction(() => /ta bo'lak o'rgatildi/.test($('lcmsg').textContent), null, { timeout: 30000 });
  assert.match(await page.textContent('#lcmsg'), /1 \/ 1 ta bo'lak o'rgatildi/);
  const got = await page.evaluate(() => ({ n: S.samples.filter(q => q.l === 'Rahmat' && q.sg === 'yt1').length, done: LC.clips[0].done }));
  assert.ok(got.n >= 6, 'namunalar saqlanishi kerak: ' + got.n); assert.equal(got.done, true);
  assert.match(await page.textContent('#lclist'), /✓ 1\. Rahmat/);
  assert.match(await page.textContent('#lcgo'), /0 ta yangi/);
  assert.deepEqual(errors, []);
  await ctx.close();
});
