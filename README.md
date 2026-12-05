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
| `js/core.js` | Holat (S), saqlash, ovoz (TTS), natija matni |
| `js/recognize.js` | Belgilar, tanish (classify), yozib olish |
| `js/train.js` | Tayyor so'zlar to'plami, lug'at, import/eksport |
| `js/camera.js` | Kamera, MediaPipe, harakatli ishoralar |
| `js/conversation.js` | Tez iboralar, nutq → matn |
| `js/ui.js` | Aniqlik sinovi, sozlamalar, so'z bazasi |
| `js/text2sign.js` | Matn → ishora, bot-tarjimon |
| `js/main.js` | Yo'nalishni tanlash va ishga tushirish |
| `data/` | `signs.json`, `uz-words.txt` (ixtiyoriy) |

Skriptlar `index.html` dagi tartibda yuklanadi, tartibni o'zgartirmang.

## Reja holati
- [x] 0-bosqich: fayllarga ajratish, git
- [x] 1-bosqich: bug'lar (XSS, xotira oqishi, jim yo'qolgan saqlash, import tekshiruvi, yozib olishni bekor qilish)
- [ ] 2-bosqich: tezlik (FPS, HandLandmarker)
- [ ] 3-bosqich: IndexedDB
- [ ] 4-bosqich: PWA (o'rnatiladigan ilova)
- [ ] 5–11: dataset, model, grammatika, server proksi, sinov, ishga tushirish
