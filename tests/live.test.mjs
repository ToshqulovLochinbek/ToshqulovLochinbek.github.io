// Jonli tanish sinovi: kamera oqimi -> loop -> onRes -> motion -> classify -> so'z.
// Kamera soxta (brauzerning sinov videosi), qo'l aniqlash modeli ham soxta: u biz bergan qo'l nuqtalarini qaytaradi.
// Qolgan hamma narsa haqiqiy. Boshqa sinovlar funksiyalarni alohida chaqiradi; bu esa butun yo'lni tekshiradi.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let site, browser;
before(async () => { site = await serve(ROOT); browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }); });
after(async () => { await browser?.close(); site?.close(); });

async function openLive() {
  const ctx = await browser.newContext({ serviceWorkers: 'block', permissions: ['camera'] });
  await ctx.route(/cdn\.jsdelivr\.net|storage\.googleapis\.com/, r => r.abort());
  await ctx.addInitScript(() => localStorage.setItem('ishora_pv', '99'));
  const page = await ctx.newPage(); page.setDefaultTimeout(15000);
  const warnings = []; page.on('console', m => { if (m.type() === 'warning') warnings.push(m.text()); });
  await page.goto(site.url); await page.waitForFunction(() => typeof DB !== 'undefined' && DB.ok);
  await page.evaluate(() => {
    S.auto = false; S.hold = 300;
    // 21 nuqtali qo'l: open[i] - barmoq ochiqmi (bosh barmoqdan jimjiloqqacha)
    window.mkHand = (ox, oy, open) => { const h = [{ x: ox, y: oy, z: 0 }];
      [[-.05, -.03], [-.03, -.1], [0, -.11], [.03, -.1], [.055, -.08]].forEach(([bx, by], f) => {
        for (let j = 0; j < 4; j++) { const k = open[f] ? 1 + j * .38 : [1, 1.15, .95, .8][j]; h.push({ x: ox + bx * k, y: oy + by * k, z: 0 }); } });
      return h; };
    window.pos = () => [.5, .7]; window.shape = [0, 1, 1, 0, 0];
    ENGINE = { name: 'soxta', detect: () => ({ multiHandLandmarks: [mkHand(...pos(), shape)], multiHandedness: [{ label: 'Right' }] }), close() {} };
  });
  return { ctx, page, warnings };
}

test('jonli kamera: ushlab turilgan ishora so\'zga aylanadi', async () => {
  const { ctx, page, warnings } = await openLive();
  await page.click('#go');
  await page.waitForFunction(() => S.words.length > 0);
  assert.equal(await page.evaluate(() => S.words[0]), 'Rahmat');   // ko'rsatkich va o'rta barmoq ochiq: namuna ishora
  assert.match(await page.textContent('#out'), /^Rahmat/);
  assert.equal(await page.isVisible('#fix'), true, '"Noto\'g\'ri tanildi" tugmasi chiqishi kerak');
  assert.deepEqual(warnings.filter(w => /Error/.test(w)), []);
  await ctx.close();
});

test('jonli kamera: harakatli ishora yoziladi va keyin taniladi', async () => {
  const { ctx, page, warnings } = await openLive();
  // Qo'l 0,8 soniyada aylana chizadi, keyin 0,8 soniya to'xtab turadi
  await page.evaluate(() => { S.builtin = false; const t0 = performance.now();
    window.pos = () => { const t = ((performance.now() - t0) / 1000) % 1.6, u = Math.min(1, t / .8) * 6.283; return [.5 + .12 * Math.sin(u), .6 - .12 * (1 - Math.cos(u))]; }; });
  await page.click('#go'); await page.waitForFunction(() => S.running);
  await page.evaluate(() => { S.dr = { l: 'Aylana', n: 0, max: 2, ss: uid() }; });
  await page.waitForFunction(() => S.dr === null);
  assert.equal(await page.evaluate(() => S.dyn.filter(q => q.l === 'Aylana').length), 2);
  await page.waitForFunction(() => S.words.includes('Aylana'));
  assert.deepEqual(warnings.filter(w => /Error/.test(w)), []);
  await ctx.close();
});

test('jonli kamera: ketma-ket xatolar jim yutilmaydi, foydalanuvchiga aytiladi', async () => {
  const { ctx, page } = await openLive();
  await page.evaluate(() => { ENGINE.detect = () => { throw new Error('sinov xatosi'); }; });
  await page.click('#go');
  await page.waitForFunction(() => /tanishda xato: sinov xatosi/.test($('msg').textContent));
  await ctx.close();
});

test('jonli kamera: xotira to\'la bo\'lsa, "saqlandi" deyilmaydi', async () => {
  const { ctx, page } = await openLive();
  await page.click('#go'); await page.waitForFunction(() => S.running);
  await page.click('[data-t="tn"]'); await page.fill('#ph2', 'Sinov');
  await page.evaluate(() => { window.__put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () { throw new DOMException('joy yo\'q', 'QuotaExceededError'); }; });
  await page.click('#rec'); await page.waitForFunction(() => /SAQLANMADI|saqlandi/.test($('recmsg').textContent));
  assert.match(await page.textContent('#recmsg'), /^SAQLANMADI/);
  assert.equal(await page.evaluate(() => S.samples.length), 0, 'ekrandagi holat bazadagi holatga teng bo\'lishi kerak');
  // Joy bo'shagach, xuddi shu ishora saqlanadi va qayta ochilganda ham turadi
  await page.evaluate(() => { IDBObjectStore.prototype.put = window.__put; $('recmsg').textContent = ''; });
  await page.click('#rec'); await page.waitForFunction(() => /"Sinov" saqlandi/.test($('recmsg').textContent));
  const n = await page.evaluate(() => S.samples.length); assert.ok(n >= 12);
  await page.reload(); await page.waitForFunction(() => typeof DB !== 'undefined' && DB.ok && S.samples.length > 0);
  assert.equal(await page.evaluate(() => S.samples.length), n);
  await ctx.close();
});
