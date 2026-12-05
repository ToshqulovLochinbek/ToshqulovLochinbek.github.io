// Barcha js fayllarni sintaksis xatosiga tekshiradi va sw.js ro'yxatida har bir fayl borligini ko'radi
import { readdir, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
const js = (await readdir('js')).filter(f => f.endsWith('.js')).map(f => 'js/' + f);
for (const f of [...js, 'sw.js']) execFileSync(process.execPath, ['--check', f]);
const sw = await readFile('sw.js', 'utf8'), html = await readFile('index.html', 'utf8');
const missing = js.filter(f => !sw.includes(`'${f}'`) || !html.includes(`src="${f}"`));
if (missing.length) { console.error('sw.js SHELL yoki index.html da yo\'q:', missing); process.exit(1); }
console.log('OK:', js.length, 'ta fayl');
