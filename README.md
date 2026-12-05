# Ishora tarjimon

O'zbek tili ↔ o'zbek imo-ishora tili tarjimoni (brauzerda ishlaydi, internet kerak).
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
| `js/camera.js` | Kamera, tezlik boshqaruvi (FPS), harakatli ishoralar |
| `js/conversation.js` | Tez iboralar, nutq → matn |
| `js/ui.js` | Aniqlik sinovi, sozlamalar, so'z bazasi |
| `js/text2sign.js` | Matn → ishora, bot-tarjimon |
| `js/main.js` | Yo'nalishni tanlash va ishga tushirish |
| `data/` | `signs.json`, `uz-words.txt` (ixtiyoriy) |

Skriptlar `index.html` dagi tartibda yuklanadi, tartibni o'zgartirmang.

## Reja holati
- [x] 0-bosqich: fayllarga ajratish, git
- [x] 1-bosqich: bug'lar (XSS, xotira oqishi, jim yo'qolgan saqlash, import tekshiruvi, yozib olishni bekor qilish)
- [x] 2-bosqich: tezlik (FPS cheklovi, moslashuvchan tezlik, HandLandmarker GPU, 4x tez classify, fon rejimida pauza)
- [x] 3-bosqich: IndexedDB (yuzlab ishora, so'zga video biriktirish, avtomatik ko'chirish)
- [ ] 4-bosqich: PWA (o'rnatiladigan ilova)
- [ ] 5–11: dataset, model, grammatika, server proksi, sinov, ishga tushirish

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
