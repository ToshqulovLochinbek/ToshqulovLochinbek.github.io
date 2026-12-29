// Barcha js fayllarni sintaksis xatosiga tekshiradi va sw.js ro'yxatida har bir fayl borligini ko'radi
import { readdir, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
const js = (await readdir('js')).filter(f => f.endsWith('.js')).map(f => 'js/' + f);
for (const f of [...js, 'sw.js']) execFileSync(process.execPath, ['--check', f]);
const sw = await readFile('sw.js', 'utf8'), html = await readFile('index.html', 'utf8');
const consent = await readFile('consent.html', 'utf8');
const missing = js.filter(f => !sw.includes(`'${f}'`) || !(f === 'js/doc.js' ? consent : html).includes(`src="${f}"`));
if (missing.length) { console.error('sw.js SHELL yoki sahifada (index.html, consent.html) yo\'q:', missing); process.exit(1); }
// Har bir sahifada himoya qoidasi (CSP) bor va u sahifa ichidagi skriptga ruxsat bermaydi
for (const p of ['index.html', 'privacy.html', 'consent.html']) {
  const t = await readFile(p, 'utf8'), csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(t)?.[1] || '';
  const script = /script-src ([^;]*)/.exec(csp)?.[1] || '';
  if (!script || /unsafe-inline|'unsafe-eval'|https:/.test(script)) { console.error(p, 'CSP script-src yo\'q yoki bo\'sh qo\'yilgan:', script); process.exit(1); }
  if (/<script(?![^>]*\ssrc=)|\son[a-z]+=/i.test(t)) { console.error(p, 'sahifa ichida skript bor: CSP uni to\'sadi'); process.exit(1); }
}
// GitHub Actions: tayyor amallar faqat aniq commit raqami bilan (v4 kabi nomni boshqa kodga ko'chirib qo'yish mumkin)
const loose = [...(await readFile('.github/workflows/ci.yml', 'utf8')).matchAll(/^\s*(?:- )?uses:\s*(\S+)/gm)].map(m => m[1]).filter(u => !/@[0-9a-f]{40}$/.test(u));
if (loose.length) { console.error('ci.yml: commit raqamiga bog\'lanmagan amallar:', loose); process.exit(1); }
console.log('OK:', js.length, 'ta fayl');
