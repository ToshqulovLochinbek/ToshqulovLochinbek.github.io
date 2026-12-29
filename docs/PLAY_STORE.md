# Google Play'ga chiqarish

Ilova PWA bo'lgani uchun uni **TWA** (Trusted Web Activity) sifatida Google Play'ga qo'yish mumkin: telefondagi ilova aslida saytingizni Chrome orqali, manzil qatorisiz ochadi.
Kodni qayta yozish kerak emas. Saytni yangilasangiz, Play'dagi ilova ham darhol yangilanadi.

> Qoidalar va narxlar o'zgarib turadi. Har bir qadamni Play Console'dagi hozirgi talablar bilan solishtiring.

## 0. Tayyorgarlik
- [ ] Sayt HTTPS orqali ochiladi (GitHub Pages buni beradi).
- [ ] `privacy.html` va `consent.html` dagi bo'sh joylar to'ldirilgan, matn yuristga ko'rsatilgan.
- [ ] `js/feedback.js` da `FEEDBACK_EMAIL` yozilgan.
- [ ] Ilova telefonda yaxshi ishlashi sinab ko'rilgan (FPS, kamera, ovoz).
- [ ] Kamida bir nechta **haqiqiy** o'zbek imo-ishoralari o'rgatilgan. Faqat 10 ta namuna ishora bilan chiqarish foydalanuvchini aldaydi.

## 1. Domen masalasi (muhim)
Android ilova sayt sizniki ekanini `https://DOMEN/.well-known/assetlinks.json` fayli orqali tekshiradi. Bu fayl **domenning ildizida** turishi kerak.
- `https://login.github.io/ishora-tarjimon/` kabi manzilda fayl `.../ishora-tarjimon/.well-known/` ga tushadi va **ishlamaydi**.
- Yechim A: repo nomini `login.github.io` qiling. Unda sayt `https://login.github.io/` da ochiladi.
- Yechim B: o'z domeningizni ulang (masalan `ishora.uz`): Settings → Pages → Custom domain.

Agar fayl topilmasa, ilova ishlaydi, lekin tepada Chrome manzil qatori ko'rinib turadi.

## 2. Android loyihasini yaratish (Bubblewrap)
Kompyuterda Node.js bo'lsin. Bubblewrap Java va Android SDK ni o'zi yuklab olishni taklif qiladi.
```bash
npm install -g @bubblewrap/cli
mkdir ishora-android && cd ishora-android
bubblewrap init --manifest https://login.github.io/manifest.webmanifest
```
Savollarga javoblar:
- **Application ID**: masalan `uz.ishora.tarjimon` (keyin o'zgartirib bo'lmaydi).
- **Display mode**: `standalone`. **Orientation**: `default` yoki `portrait`.
- **Signing key**: yangi kalit yaratiladi (`android.keystore`). **Kalit va parolni yo'qotmang va hech kimga bermang, git'ga qo'ymang**: ularsiz ilovani yangilab bo'lmaydi.

```bash
bubblewrap build
```
Natija: `app-release-bundle.aab` (Play'ga yuklanadi) va `app-release-signed.apk` (telefonda sinash uchun).

## 3. assetlinks.json
```bash
bubblewrap fingerprint generateAssetLinks
```
Hosil bo'lgan `assetlinks.json` ni loyihangizda `.well-known/assetlinks.json` ga qo'ying (CI uni saytga avtomatik qo'shadi).
Play App Signing yoqilgan bo'lsa, Play Console → **Test and release → App integrity** dagi SHA-256 barmoq izini ham shu faylga qo'shing:
```bash
bubblewrap fingerprint add <PLAY_DAGI_SHA256>
bubblewrap fingerprint generateAssetLinks
```
Tekshirish: `https://login.github.io/.well-known/assetlinks.json` brauzerda ochilishi kerak.

## 4. Play Console
1. [play.google.com/console](https://play.google.com/console) da dasturchi hisobi oching (bir martalik to'lov bor).
2. **Create app** → nom "Ishora tarjimon", til o'zbekcha, bepul.
3. **Store listing**: qisqa va to'liq tavsif, 512×512 ikonka (`icons/icon-512.png`), 1024×500 banner, kamida 2 ta telefon skrinshoti.
4. **Privacy policy**: `https://login.github.io/privacy.html`.
5. **App access**: "Barcha funksiyalar kirishsiz ishlaydi".
6. **Ads**: reklama yo'q.
7. **Target audience**: yosh guruhlarini to'g'ri belgilang. Bolalarni ham tanlasangiz, "Families" qoidalari qo'shimcha talab qo'yadi.
8. **Data safety** (pastdagi jadvalga qarang).
9. **Testing**: yangi shaxsiy hisoblar uchun ilovani production'ga chiqarishdan oldin belgilangan miqdordagi testerlar bilan ma'lum muddat yopiq sinov (closed testing) o'tkazish talab qilinadi. Hozirgi talabni Console'da ko'ring. Kar, eshitishi past yoki gapira olmaydigan foydalanuvchilarni tester qilib oling: ularning fikri eng muhim.

## 5. Data safety: qanday javob berish
`privacy.html` ga mos javoblar (server ulangan holat uchun):

| Savol | Javob |
|---|---|
| Ma'lumot yig'iladimi yoki ulashiladimi? | Ha: server ulangan bo'lsa yoki foydalanuvchi onlayn ovozga ruxsat bersa |
| Qanday ma'lumot? | "App activity → Other user-generated content": o'qiladigan matn va tanilgan so'zlar |
| Nima uchun? | App functionality |
| Saqlanadimi? | Yo'q, faqat vaqtincha qayta ishlanadi (processed ephemerally) |
| Shifrlanadimi? | Ha (HTTPS) |
| O'chirishni so'rash mumkinmi? | Ha: hamma narsa qurilmada, "Barcha ma'lumotlarimni o'chirish" tugmasi |
| Kamera va mikrofon | Kamera tasviri qurilmadan chiqmaydi. Mikrofonni brauzer xizmati taniydi; buni ham yozing |
| Ishoralar to'plami | Qurilmada saqlanadi, avtomatik yuborilmaydi |
| Diagnostika yoki statistika | Yo'q. Qo'l aniqlash kutubxonasining Google'ga yuboradigan statistikasi to'silgan (`index.html`, CSP) |

Server ulanmagan versiyada matn faqat foydalanuvchi **onlayn ovozga ruxsat bersa**, ovoz egasining serveriga yuboriladi.
Javoblarni topshirishdan oldin Play Console'dagi hozirgi savollar bilan solishtiring: ular o'zgarib turadi.

## 6. Yangilash
- Sayt fayllari o'zgarsa, Play'ga hech narsa yuklash shart emas: ilova saytni ochadi.
- Ikonka, nom yoki ruxsatlar o'zgarsa: `twa-manifest.json` da `appVersionCode` ni oshiring, `bubblewrap update` va `bubblewrap build` buyruqlarini ishga tushiring, yangi `.aab` ni yuklang.
