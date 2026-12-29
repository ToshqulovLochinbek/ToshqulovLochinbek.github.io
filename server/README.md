# Ishora tarjimon serveri (Cloudflare Worker)

Server ixtiyoriy. U bo'lmasa ham ilova ishlaydi (qurilma ovozi, qoidalar bilan gap tuzish).

## Nima uchun server kerak
Azure va Claude kalitlari brauzerda tursa, ularni istalgan odam ko'chirib olib, sizning hisobingizdan foydalanishi mumkin.
Server kalitlarni Cloudflare'da **maxfiy** (secret) saqlaydi, ilova esa faqat serverga murojaat qiladi.

| Yo'l | Vazifasi | Kerakli kalit |
|---|---|---|
| `GET /health` | Qaysi xizmatlar yoqilganini aytadi | - |
| `POST /tts` | O'zbekcha neyron ovoz (Madina / Sardor) | `AZURE_KEY`, `AZURE_REGION` |
| `POST /sentence` | Ishoralardan tabiiy o'zbekcha gap (Claude) | `ANTHROPIC_API_KEY` |

Kalit qo'yilmagan xizmat shunchaki o'chiq turadi.

## Himoya
Server pullik xizmatlarni (Azure, Anthropic) **sizning hisobingizdan** chaqiradi. Eng katta xavf: kimdir serverni minglab marta chaqirib, sizga katta hisob yozdirishi. Shuning uchun himoya bir necha qavatdan iborat:

| Qavat | Nimani to'xtatadi | Qayerda o'zgartiriladi |
|---|---|---|
| Faqat `ALLOWED_ORIGINS` dagi saytlar | Boshqa saytlarning sahifalarini. Skriptni **emas**: brauzersiz dastur `Origin` sarlavhasini soxtalashtira oladi | `wrangler.toml` |
| Bitta manzil (IP) daqiqasiga 40 ta ovoz va 20 ta gap; IPv6 da butun /64 tarmoq bitta manzil hisoblanadi | Bitta joydan ketma-ket yuborilgan so'rovlarni | `wrangler.toml` (`ratelimits`) va `src/worker.js` (`RATE`) |
| **Kunlik umumiy chegara**, hamma foydalanuvchilar uchun birga: 100 000 belgi ovoz va 500 ta gap | Minglab manzildan qilingan hujumni: kunlik xarajat shundan oshmaydi | `wrangler.toml` (`DAILY_TTS_CHARS`, `DAILY_SENTENCES`) |
| So'rov hajmi (4 KB) va matn uzunligi | Serverni katta so'rovlar bilan band qilishni | `src/worker.js` |
| **Oylik xarajat chegarasi** Azure va Anthropic hisoblarida | Yuqoridagilar ishlamay qolsa ham, katta hisobni | O'sha xizmatlarning sozlamalarida, **o'zingiz qo'yasiz** |

- Chegara tugasa, server `429` qaytaradi, ilova esa qurilma ovozi va oddiy qoidalarga o'tadi: suhbat to'xtamaydi. Kunlik hisob Toshkent vaqti bilan soat 05:00 da (UTC yarim tun) yangilanadi.
- Kunlik chegara pulni himoya qiladi, lekin hujumchi uni ataylab tugatsa, o'sha kuni boshqalar ham server ovozisiz qoladi.
- Daqiqalik hisobni Cloudflare har bir ma'lumot markazida alohida yuritadi, shuning uchun u [taxminiy](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/). Kunlik hisob butun dunyoda bitta joyda (Durable Object) turadi va aniq.
- Server foydalanuvchi matnini saqlamaydi va log'ga yozmaydi. Durable Object'da faqat ikkita son turadi: bugun nechta belgi o'qilgani va nechta gap tuzilgani.

## O'rnatish (bir marta, ~10 daqiqa)
1. [Cloudflare](https://dash.cloudflare.com/sign-up) da bepul hisob oching. Kompyuterda [Node.js](https://nodejs.org) bo'lsin.
2. `wrangler.toml` dagi `ALLOWED_ORIGINS` ilovangiz manziliga teng ekanini tekshiring (oxirida `/` belgisisiz).
3. Buyruqlar (`server` papkasida):
   ```bash
   npm install
   npx wrangler login
   npx wrangler secret put AZURE_KEY
   npx wrangler secret put AZURE_REGION
   npx wrangler secret put ANTHROPIC_API_KEY
   npm run deploy
   ```
   Har bir `secret put` kalitni so'raydi: kalit faylga yoki git'ga **tushmaydi**. Keraksiz xizmatning kalitini qo'ymasangiz bo'ladi.
4. Chiqqan manzilni (masalan `https://ishora-tarjimon.login.workers.dev`) ilovada **Sozlamalar → Ilova serveri** ga kiriting va **Tekshirish** ni bosing.
5. `index.html` dagi himoya qoidasida (CSP) `https://*.workers.dev` ni shu aniq manzilga almashtiring: shunda ilova boshqa hech qanday `workers.dev` serveriga ulana olmaydi.
6. Azure va Anthropic hisoblarida **oylik xarajat chegarasini** qo'ying.

Kunlik chegara uchun Durable Objects ishlatiladi. U Cloudflare'ning [bepul tarifida ham bor](https://developers.cloudflare.com/durable-objects/platform/pricing/) (SQLite turi, `wrangler.toml` da shunday sozlangan).
Ilova faqat `https://….workers.dev` manzilini qabul qiladi. O'z domeningiz bo'lsa, uni ikki joyga qo'shing: `js/server.js` (`okServerUrl`) va `index.html` (CSP, `connect-src`).

Kalitlar qayerdan olinadi:
- **Azure**: Azure portal → "Speech service" yarating → "Keys and Endpoint" (kalit va region, masalan `westeurope`).
- **Claude**: [platform.claude.com](https://platform.claude.com) → API Keys.

## AI modeli va narxi
Standart model `claude-opus-5-5`, past "effort" bilan (gap qisqa, tez javob). Bitta gap juda kam token ishlatadi.
Xarajatni yanada kamaytirish kerak bo'lsa, `wrangler.toml` da `CLAUDE_MODEL = "claude-haiku-5-5"` qiling (sifatini sinab ko'ring).
Xavfsizlik filtri biror so'rovni rad etsa, server avtomatik ravishda zaxira modelga o'tadi (`fallbacks: "default"`).

## Sinov
```bash
npm test
```
Haqiqiy kalit ishlatilmaydi: Azure va Claude javoblari soxta (mock) qilinadi.

## Kompyuterda ishga tushirish
`.dev.vars` fayliga yozing (bu fayl git'ga tushmaydi):
```
ALLOWED_ORIGINS=http://localhost:8000
AZURE_KEY=...
AZURE_REGION=westeurope
ANTHROPIC_API_KEY=...
```
Serverni yoqing va boshqa oynada so'rov yuboring:
```bash
npx wrangler dev
```
```bash
curl -X POST http://localhost:8787/sentence -H "Origin: http://localhost:8000" -H "Content-Type: application/json" -d '{"glosses":["MEN","MAKTAB","BORMOQ"]}'
```
