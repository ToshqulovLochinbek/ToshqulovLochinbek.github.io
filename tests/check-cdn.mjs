// Tashqi fayllar (kutubxona va modellar) js/engine.js va js/pose.js dagi SHA-256 izlariga mos kelishini tekshiradi.
// Nima uchun kerak: ilova izi mos kelmagan faylni ishga tushirmaydi. Izlar noto'g'ri bo'lsa, kamera HECH KIMDA yoqilmaydi.
// Shuning uchun bu tekshiruv sayt yangilanishidan oldin (GitHub Actions) va kutubxona versiyasi o'zgarganda ishga tushiriladi:
//   npm run check:cdn
import fs from 'node:fs';
import { createHash } from 'node:crypto';

const src = ['js/engine.js', 'js/pose.js'].map(f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8')).join('\n');
const urls = Object.fromEntries([...src.matchAll(/const (\w+)='(https:[^']+)'/g)].map(m => [m[1], m[2]]));
const list = [...src.matchAll(/\[(\w+)(?:\+'([^']*)')?\]\s*[:=]\s*'sha256-([A-Za-z0-9+/]{43}=)'/g)].map(([, name, tail = '', hash]) => ({ url: urls[name] + tail, hash }));
const all = src.match(/'sha256-[A-Za-z0-9+/]{43}='/g) || [];
if (!list.length || list.length !== all.length || list.some(x => !x.url.startsWith('https://'))) { console.error('Izlar ro\'yxati o\'qilmadi:', list.length, '/', all.length); process.exit(1); }

const wait = ms => new Promise(r => setTimeout(r, ms));
async function get(url) {
  for (let i = 1; ; i++) try {
    const r = await fetch(url, { headers: { Origin: 'https://example.org' }, signal: AbortSignal.timeout(60_000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return { body: Buffer.from(await r.arrayBuffer()), cors: r.headers.get('access-control-allow-origin') };
  } catch (e) { if (i >= 4) throw e; await wait(i * 2000); }
}
let bad = 0;
await Promise.all(list.map(async ({ url, hash }) => {
  const name = url.replace(/^https:\/\//, '');
  try {
    const { body, cors } = await get(url), got = createHash('sha256').update(body).digest('base64');
    const err = got !== hash ? 'IZI MOS KELMADI: ' + got : cors !== '*' ? 'CORS ruxsati yo\'q (' + cors + '): brauzer bu faylni o\'qiy olmaydi' : '';
    if (err) bad++;
    console.log((err ? 'XATO  ' : 'OK    ') + name + ' (' + (body.length / 1024).toFixed(0) + ' KB)' + (err ? ' - ' + err : ''));
  } catch (e) { bad++; console.log('XATO  ' + name + ' - yuklab bo\'lmadi: ' + (e.cause?.message || e.message)); }
}));
console.log(bad ? `\n${bad} / ${list.length} ta fayl tekshiruvdan o'tmadi` : `\nHamma ${list.length} ta tashqi fayl o'zgarmagan`);
process.exit(bad ? 1 : 0);
