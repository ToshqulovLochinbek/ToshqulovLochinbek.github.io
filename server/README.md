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
- Faqat `ALLOWED_ORIGINS` dagi saytlardan (ilovangiz manzili) kelgan so'rovlar qabul qilinadi.
- Matn uzunligi va so'rov hajmi cheklangan; bitta IP daqiqasiga ko'pi bilan 40 ta ovoz va 20 ta gap so'rovi yuboradi.
- Server foydalanuvchi matnini saqlamaydi va log'ga yozmaydi.
- Qo'shimcha himoya uchun Azure va Anthropic hisoblaringizda **oylik xarajat chegarasini** qo'ying.

## O'rnatish (bir marta, ~10 daqiqa)
1. [Cloudflare](https://dash.cloudflare.com/sign-up) da bepul hisob oching. Kompyuterda [Node.js](https://nodejs.org) bo'lsin.
2. `wrangler.toml` dagi `ALLOWED_ORIGINS` ga ilovangiz manzilini yozing, masalan `https://login.github.io`.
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
```bash
npx wrangler dev
```
Kalitlarni `.dev.vars` fayliga yozing (bu fayl git'ga tushmaydi):
```
AZURE_KEY=...
AZURE_REGION=westeurope
ANTHROPIC_API_KEY=...
```
