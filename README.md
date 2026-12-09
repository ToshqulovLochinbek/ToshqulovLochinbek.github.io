# Ishora tarjimon

O'zbek tili ↔ o'zbek imo-ishora tili tarjimoni (brauzerda ishlaydi, internet kerak).
**Maqsad:** kar, eshitishi past yoki gapira olmaydigan odamlar va ularning suhbatdoshlari o'rtasidagi muloqotni yengillashtirish — ishora, yozuv va ovoz orqali. Har kim o'ziga qulay usulda gapiradi, ilova esa uni suhbatdoshiga tushunarli shaklga keltiradi.
Hozircha faqat o'zbek tili (lotin alifbosi). Boshqa tillar keyinroq qo'shiladi.

## Ishga tushirish
Kamera faqat `https://` yoki `localhost` da ishlaydi:

```bash
python3 -m http.server 8000
```
So'ng brauzerda `http://localhost:8000` ni oching.

## Fayllar
| Fayl | Vazifasi |
|---|---|
| `index.html` | Sahifa tuzilishi |
| `css/style.css` | Ko'rinish |
| `js/core.js` | Holat (S), tekshiruv, ovoz (TTS), natija matni |
| `js/db.js` | IndexedDB ombori: ishoralar, harakatlar, videolar; localStorage'dan ko'chirish |
| `js/recognize.js` | Belgilar, tanish (classify), yozib olish |
| `js/train.js` | Tayyor so'zlar to'plami, lug'at, import/eksport |
| `js/engine.js` | Qo'l aniqlash dvigateli: HandLandmarker (GPU → CPU) yoki eski Hands (zaxira) |
| `js/pose.js` | Tana nuqtalari (ixtiyoriy): qo'lning yelkalarga nisbatan joyi, tanish va o'rgatishda ishlatiladi |
| `js/dataset.js` | Ishtirokchilar va rozilik, avtomatik yozib olish sessiyasi, aniqlik hisoboti |
| `js/vidtrain.js` | Videodan o'rgatish: video kadrlaridan qo'l holati / harakatli ishora namunalari |
| `js/lesson.js` | Darsdan kesib olish: uzun dars videosida so'zlarni vaqt bo'yicha belgilash va o'rgatish |
| `js/camera.js` | Kamera, tezlik boshqaruvi (FPS), harakatli ishoralar |
| `js/correct.js` | "Noto'g'ri tanildi": oxirgi so'zni bir bosishda tuzatish; ilova tuzatishdan shu qurilmada o'rganadi |
| `js/nn.js` | Neyron model (qo'l holati va harakatli ishoralar): telefonda o'rgatish, eski usul bilan halol solishtirish, saqlash |
| `js/chat.js` | Suhbat oynasi: ikki tomon gaplari, yozib gapirish, butun ekranda katta matn |
| `js/conversation.js` | Tez iboralar, nutq → matn (ilovaning o'z ovozi yozilmaydi) |
| `js/a11y.js` | Qulaylik: titrash, yashil ramka, yuqori kontrast, matn o'lchami |
| `js/ui.js` | Aniqlik sinovi, sozlamalar, so'z bazasi |
| `js/text2sign.js` | Matn → ishora, bot-tarjimon |
| `js/server.js` | Ilova serveriga ulanish (ixtiyoriy): server ovozi, AI gap |
| `js/grammar.js` | "Gap tuzish": ishoralar → to'g'ri o'zbekcha gap (qoidalar, server bo'lsa AI) |
| `js/privacy.js` | Birinchi ochilishdagi maxfiylik xabari, mikrofon eslatmasi, "Barcha ma'lumotlarimni o'chirish" |
| `privacy.html` | Maxfiylik siyosati |
| `consent.html`, `css/doc.css` | Ishtirokchi uchun chop etiladigan rozilik varag'i |
| `js/feedback.js` | Fikr bildirish va ilova versiyasi (`FEEDBACK_EMAIL` ga manzilingizni yozing) |
| `tests/`, `package.json` | Avtomatik sinovlar (Playwright) |
| `.github/workflows/ci.yml` | GitHub'da sinov va GitHub Pages'ga joylash |
| `docs/REJA.md` | Rivojlanish rejasi: 4 bosqich, vazifalar va o'lchovlar |
| `docs/MASHGULOT.md` | Birinchi yozib olish mashg'uloti: qadamma-qadam qo'llanma va so'zlar jadvali |
| `docs/LUGAT.md` | Lug'at yig'ish yo'riqnomasi: qaysi so'zlardan boshlash, qanday yozib olish |
| `docs/PLAY_STORE.md` | Google Play'ga chiqarish yo'riqnomasi |
| `server/` | Cloudflare Worker: maxfiy kalitlarni saqlaydi (o'rnatish: `server/README.md`) |
| `js/pwa.js` | Service worker'ni ulash, "O'rnatish" tugmasi |
| `sw.js` | Service worker: ilova fayllari va modelni keshlash |
| `manifest.webmanifest`, `icons/` | Telefonga o'rnatish uchun nom, ikonka, ranglar |
| `js/main.js` | Yo'nalishni tanlash va ishga tushirish |
| `data/` | `signs.json`, `uz-words.txt` (ixtiyoriy) |

Skriptlar `index.html` dagi tartibda yuklanadi, tartibni o'zgartirmang.

## Reja holati
Keyingi rivojlanish rejasi: [`docs/REJA.md`](docs/REJA.md).

- [x] 0-bosqich: fayllarga ajratish, git
- [x] 1-bosqich: bug'lar (XSS, xotira oqishi, jim yo'qolgan saqlash, import tekshiruvi, yozib olishni bekor qilish)
- [x] 2-bosqich: tezlik (FPS cheklovi, moslashuvchan tezlik, HandLandmarker GPU, 4x tez classify, fon rejimida pauza)
- [x] 3-bosqich: IndexedDB (yuzlab ishora, so'zga video biriktirish, avtomatik ko'chirish)
- [x] 4-bosqich: PWA (o'rnatish tugmasi, model keshi, internetsiz ochilish, yorliqlar)
- [x] 5-bosqich (kod qismi): ishtirokchilar va rozilik, avtomatik sessiya, sifat tekshiruvi, "yangi odam" aniqlik hisoboti
- [ ] 5-bosqich (odamlar bilan): haqiqiy ishoralarni yig'ish
- [x] 8-bosqich: qulaylik (jonli subtitr, titrash, yashil ramka, yuqori kontrast, katta matn)
- [x] 6-bosqich: gap tuzish (qoidalar bilan, bepul; server bo'lsa AI)
- [x] 7-bosqich: server (kalitlar brauzerda emas, serverda; ruxsat etilgan sayt, so'rov chegarasi)
- [x] 10-bosqich: maxfiylik siyosati, rozilik varag'i, birinchi ochilishdagi xabar, hamma ma'lumotni o'chirish
- [x] 9-bosqich: avtomatik sinovlar (brauzerda 12 ta + server), GitHub Actions CI
- [x] 11-bosqich: avtomatik joylash, fikr bildirish, versiya, Play Store yo'riqnomasi (`docs/PLAY_STORE.md`)
- [x] Lug'at rejasi: ⭐ 1–6 guruhlar (75 ta eng kerakli so'z), "kerak" gaplari, `docs/LUGAT.md`
- [ ] Keyingi: haqiqiy ishoralarni yig'ish (`docs/LUGAT.md`), keyin neyron model (TF.js)

## Tezlikni tekshirish
Sozlamalar → "Tezlik ko'rsatkichi" ni yoqing. Kamera ustida `15 FPS · 40 ms · HandLandmarker (GPU)` kabi yozuv chiqadi:
- **FPS** – soniyasiga nechta kadr tahlil qilinyapti (telefonda maqsad ≥ 15)
- **ms** – bitta kadrni tahlil qilish vaqti
- **GPU / CPU / eski** – qaysi dvigatel ishlayapti

## Ishoralarni qo'shish
- **Qo'l holati / harakatli ishora**: O'rgatish bo'limida yoziladi (bitta ishora uchun eng ko'pi 150 namuna).
- **Video**: Lug'at → "So'zga ishora videosini qo'shish". "O'zbekcha → Ishora" rejimida shu video ko'rsatiladi.
- **To'plam (JSON)**: Eksport qilingan faylni boshqa qurilmada Import qilish mumkin. Yuklangan videolar eksportga kirmaydi.
- **Namuna ishoralar** (10 ta) rasmiy o'zbek imo-ishoralari emas. Ularni Sozlamalarda o'chirib qo'yish mumkin.

## Internetga joylash (GitHub Pages, bepul)
Joylash avtomatik: har safar `main` tarmog'iga o'zgarish yuborilganda GitHub avval sinovlarni o'tkazadi, sinovlar o'tsa saytni yangilaydi (`.github/workflows/ci.yml`).
1. GitHub'da yangi repo oching va barcha fayllarni yuklang (`git push`).
2. **Settings → Pages → Build and deployment → Source: GitHub Actions** ni tanlang.
3. **Actions** bo'limida "Sinov va joylash" yashil bo'lgach, ilova `https://<login>.github.io/<repo>/` manzilida ochiladi.

Sinovlardan biri yiqilsa (qizil ❌), sayt yangilanmaydi: eski, ishlaydigan versiya turadi.
Play Store'ga chiqarishni rejalashtirsangiz, repo nomini `<login>.github.io` qiling (sababi `docs/PLAY_STORE.md` da).

## Sinovlar (9-bosqich)
```bash
npm ci
npx playwright install chromium
npm test
```
Haqiqiy brauzerda 17 ta sinov o'tadi: ilova xatosiz ochilishi, gap tuzish, tanish, IndexedDB, XSS himoyasi, server va uning zaxirasi, ma'lumotni o'chirish, internetsiz ishlash, fikr bildirish, suhbat oynasi, "Noto'g'ri tanildi" tuzatishi, neyron model, tana nuqtalari, darsdan kesib olish.
`node tests/check-syntax.mjs` esa barcha js fayllar `index.html` va `sw.js` ro'yxatida borligini tekshiradi. Server sinovlari: `npm run test:server`.

## Telefonga o'rnatish
- **Android (Chrome)**: yuqoridagi "📲 O'rnatish" tugmasi yoki menyu → "Ilovani o'rnatish".
- **iPhone (Safari)**: "Ulashish" (□↑) → "Ekranga qo'shish".

## Yangi versiya chiqarish
Ilova fayllari doim avval internetdan olinadi, shuning uchun o'zgarishlar darhol ko'rinadi.
Yangi `.js` fayl qo'shsangiz, uni `sw.js` dagi `SHELL` ro'yxatiga ham qo'shing va `VERSION` ni oshiring (`v7` → `v8`). Buni unutsangiz, `check-syntax` sinovi eslatadi.
Foydalanuvchilarga ko'rinadigan versiya raqami `js/feedback.js` dagi `APP_VERSION` da.

## Ishoralar to'plamini yig'ish (5-bosqich)
1. **O'rgatish → 👤 + Ishtirokchi**: kod beriladi (S01, S02...). Ism yozilmaydi. Rozilik belgilanmasa, yozib bo'lmaydi.
   Ismlar va imzolangan rozilik varaqalarini ilovadan tashqarida, alohida saqlang.
2. Guruhni tanlang → **📋 Sessiyani boshlash**. So'zlar ketma-ket chiqadi va ilova o'zi yozadi.
   Yomon yozuvlar (qo'l kadrdan chiqib ketgan) rad etiladi, boshqa kamchiliklar haqida ogohlantiriladi.
3. **Lug'at → 📊 Aniqlik hisoboti**. Ikki va undan ko'p ishtirokchi bo'lsa, tizim har birini qolganlardan
   o'rganib taniydi ("yangi odamda" aniqlik). Maqsad: ≥ 85%.
4. **Eksport** faylida ishtirokchi kodlari va seanslar ham bor: neyron tarmoq o'rgatish uchun shu fayl kerak bo'ladi.
5. Ishtirokchi rozilikni qaytarib olsa: uni tanlang → **"Rozilik qaytarildi"**. U va uning barcha yozuvlari o'chiriladi.

## Jonli suhbat (💬 Suhbat bo'limi)
Ikki tomonlama suhbat bitta oynada, chat ko'rinishida:
Har kim o'ziga qulay usulda gapiradi. Xabarlar odamning kimligiga qarab emas, gap qanday kelganiga qarab belgilanadi:
- **🗣 Ovozdan**: "Tinglashni boshlash" bosilgach aytilgan gap matnga aylanadi; telefon titraydi.
- **🤟 Ishoradan**: "Tarjima"da ishora ko'rsatilib, **Ovozli o'qish** bosilsa, gap ovoz chiqarib aytiladi va suhbatga tushadi.
- **✍ Yozuvdan**: pastdagi maydonga yozilgan gapni ilova ovoz chiqarib aytadi. Ishora o'rgatilmagan bo'lsa ham ishlaydi.
- Xabarni bossangiz, u butun ekranda katta harflarda chiqadi: telefonni suhbatdoshga burib ko'rsating.
- Kamera ustidagi **🎙 Nutqni matnga** tugmasi ham shu tinglovchini yoqadi (subtitr kamera ustida chiqadi).
- Suhbat hech qayerda saqlanmaydi.

## Videodan o'rgatish
**O'rgatish → 🎬 Videodan o'rgatish**. Ishora videosini tanlang (bir nechta bo'lsa, fayl nomi so'z bo'ladi: `rahmat.mp4` → "rahmat").
- **Harakatli ishora**: videodagi eng uzun harakat olinadi.
- **Qo'l holati**: qo'l eng uzoq qimirlamay turgan qism olinadi.
- Videodagi odam uchun alohida ishtirokchi tanlang. Shunda "yangi odamda" aniqlik to'g'ri hisoblanadi.
- Har bir videoning faqat birinchi 20 soniyasi o'qiladi. Video qurilmadan tashqariga chiqmaydi.
- Faqat ruxsat olingan videolardan foydalaning (rasmiy lug'at videolari mualliflik huquqi bilan himoyalangan).

## Gap tuzish (6-bosqich)
Imo-ishora tilida qo'shimchalar, zamon va bog'lama odatda ko'rsatilmaydi. **✨ Gap tuzish** tugmasi tanilgan ishoralarni to'g'ri gapga aylantiradi:

| Ishoralar | Gap |
|---|---|
| MEN MAKTAB BORMOQ | Men maktabga boraman. |
| KECHA U KITOB O'QIMOQ | Kecha u kitob o'qidi. |
| BIZ HOZIR ISHLAMOQ | Biz hozir ishlayapmiz. |
| MEN ERTAGA KELMOQ YO'Q | Men ertaga kelmayman. |
| SEN TALABA ? | Sen talabamisan? |

Qoidalar ishlashi uchun fe'llarni **-moq** shaklida o'rgating (BORMOQ, O'QIMOQ), inkor uchun YO'Q yoki EMAS, savol uchun "?" yoki SAVOL ishorasi. Ega ko'rsatilmasa, gap "men" haqida deb olinadi.
Server ulangan bo'lsa, AI yanada tabiiy gap tuzadi; ulanmasa, qoidalar bilan tuzilgan gap ishlatiladi. "Ovozli o'qish" tuzilgan gapni o'qiydi.

## Maxfiylik (10-bosqich)
- `privacy.html` va `consent.html` dagi bo'sh joylarni (ilova egasi, bog'lanish manzili, sana, davomiylik) ishga tushirishdan oldin to'ldiring.
- Ilova ochilganda maxfiylik haqida qisqa xabar bir marta chiqadi. Siyosatni o'zgartirsangiz, `js/privacy.js` dagi `PRIVACY_VER` ni oshiring: xabar hammaga yana bir marta chiqadi.
- **Bu yuridik maslahat emas.** O'zbekistonning "Shaxsga doir ma'lumotlar to'g'risida"gi Qonuni bor; ilova keng tarqatilishidan oldin matnlarni yuristga ko'rsating. Ayniqsa, qonundagi fuqarolarning shaxsiy ma'lumotlarini O'zbekistondagi serverlarda saqlash talabi va server orqali chet el xizmatlariga (Azure, Anthropic) matn yuborish haqida maslahat oling.
