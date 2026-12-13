# Botga ulash va ishga tushirish: qadamma-qadam qo'llanma (kafe egasi uchun)

Bu qo'llanma dasturlashni bilmaydigan odam uchun yozilgan. Har bir qadamni aytilganidek bajaring. Tushunmagan joyingiz bo'lsa, Claude'ga yozing: u yordam beradi.

> Eslatma: Telegram, BotFather va Vercel tugmalarining nomlari vaqt o'tishi bilan ozgina o'zgarishi mumkin. Agar aynan shu nomli tugma topilmasa, ma'nosi o'xshash tugmani tanlang yoki ekranning rasmini Claude'ga yuboring.

## Umumiy rasm (nima nima bilan bog'lanadi)

- **Mini app** (ilova) internetda, Vercel'da turadi. Uning manzili `https://...vercel.app` ko'rinishida bo'ladi.
- **Bot** (`@sweet_cakesdd_bot`) Telegram'dagi sizning botingiz. Mijoz botni ochadi va "Menyu" tugmasi orqali ilovani ko'radi.
- **Buyurtmalar** sizga Telegram'ga keladi (shaxsiy chatga yoki guruhga). Xabar tagidagi tugmalar bilan buyurtma holatini o'zgartirasiz, mijozga avtomatik xabar ketadi.
- **Kalitlar** (bot tokeni va hokazo) ilova bilan bot o'rtasidagi "parol". Ular maxfiy: ularni hech kimga, hatto Claude'ga ham chatda yubormang.
- **Ikki xil token bor, adashtirmang:**

| Token | Qayerdan olinadi | Qayerga qo'yiladi |
|---|---|---|
| Vercel tokeni | vercel.com/account/tokens | Claude chatda chiqaradigan xavfsiz oynaga |
| Bot tokeni | `@BotFather`, botingiz sahifasi | Vercel sahifasiga, o'zingiz (B qism, 1-bo'lim) |

---

## A qism. Claude ilovani joylashtirishi uchun sizdan kerak bo'ladigan narsalar

Hammasini tayyorlab bo'lgach, Claude'ga **"tayyor"** deb yozing.

### 1) Vercel hisobi va token

Vercel: ilovangiz turadigan joy (hosting). Token: Claude'ga ilovani sizning Vercel hisobingizga joylashtirishga ruxsat beradigan vaqtinchalik kalit.

1. Brauzerda https://vercel.com/signup ni oching.
2. "Continue with GitHub" (GitHub bilan davom etish) tugmasini bosing va kiring. Hobby (bepul) rejani tanlang.
3. Tizimga kirgach, https://vercel.com/account/tokens ni oching.
4. "Create Token" (Token yaratish) tugmasini bosing.
5. Nomi: `claude`. Muddati (Expiration): 7 kun yoki 30 kun. Scope (hisob) sifatida o'zingizning hisobingizni tanlang.
6. "Create" ni bosing. Token **faqat bir marta** ko'rsatiladi: uni nusxalab (Copy) turing.
7. Tokenni **chatga yozmang**. Claude "tayyor" deganingizdan keyin chatda **xavfsiz maxsus oyna** (kalit kiritish formasi) chiqaradi: tokenni faqat o'sha oynaga qo'ying. U Claude'ga ko'rinmaydi.

> Muhim: Vercel'ning bepul "Hobby" rejasi rasman faqat tijoratsiz foydalanish uchun. Kafe buyurtmalari tijorat hisoblanadi, shuning uchun ilova ishlab, mijozlar ko'paygach Vercel "Pro" rejasiga o'tish (taxminan oyiga 20 dollar) tavsiya qilinadi. Boshlash va sinash uchun Hobby yetarli.

### 2) Sizning Telegram ID raqamingiz (buyurtmalar shu yerga keladi)

1. Telegram'da qidiruvga `@userinfobot` deb yozing va botni oching.
2. "Start" ni bosing. Bot sizga `Id: 123456789` kabi raqam yozadi.
3. Shu raqamni chatda Claude'ga yuboring (u maxfiy emas).
4. **Juda muhim:** o'zingizning botingizni (`@sweet_cakesdd_bot`) oching va "Start" ni bosing. Aks holda bot sizga buyurtma xabarini yubora olmaydi (Telegram qoidasi).

Agar buyurtmalar guruhga kelishini xohlasangiz (masalan oshpaz, kuryer ham ko'rsin), "C qism, 3-bo'lim"ga qarang.

### 3) Kafe ma'lumotlari

Quyidagilarni Claude'ga yozing (bilmaganini bo'sh qoldirsangiz bo'ladi):

- Kafe nomi va qisqa tavsifi (masalan "Sweet Cakes: tort va shirinliklar")
- Telefon raqami
- Manzil
- Kafening aniq joyi (koordinata): Telegram yoki Google Maps'da kafe joyini oching, belgini bosib turing, chiqqan ikkita raqamni (masalan `41.3110, 69.2405`) yuboring. Yoki Google Maps havolasini yuboring.
- Ish vaqti (har kun yoki kunlar bo'yicha)
- Yetkazib berish narxlari masofaga qarab (masalan: 2 km gacha 8 000, 4 km gacha 12 000, 6 km gacha 18 000), eng uzoq masofa
- Minimal buyurtma summasi (yetkazishda) va qancha summadan boshlab yetkazish bepul
- Yetkazish va olib ketishga tayyorlash vaqti (masalan 40-60 daqiqa)
- Oldindan buyurtma qilinadigan taomlar (masalan tort: kamida 24 soat oldin)

### 4) Menyu

Har bir taom uchun: nomi, qisqa tavsifi, narxi, qaysi bo'limda turishi (masalan "Tortlar", "Ichimliklar"). Agar o'lchami yoki qo'shimchasi bo'lsa (masalan "0.5 l / 1 l", "qo'shimcha pishloq +5 000"), shuni ham yozing. Rasmlar ixtiyoriy: taom rasmlarini shu chatga biriktirib yuboring (iloji bo'lsa kvadrat yoki 4:3 shaklda, yorug' joyda olingan).

### 5) Karta to'lovi (ixtiyoriy, keyinroq ham qo'shsa bo'ladi)

Faqat naqd pul bilan boshlasangiz ham bo'ladi. Karta (Payme / Click) uchun alohida shartnoma va "provider token" kerak: "C qism, 2-bo'lim"ga qarang.

---

## B qism. Claude ilovani joylashtirgandan keyin: botga ulash

Claude sizga ilovaning manzilini yozadi, masalan `https://abdu-mini-ppa.vercel.app`. Pastda shu manzilni `<MANZIL>` deb yozdim.

### 1) Bot tokenini Vercel'ga qo'yish (siz o'zingiz qilasiz)

Bu eng muhim qadam: shundan keyin bot ilovaga ulanadi.

**Tokenni olish:**
1. Telegram'da `@BotFather` ni oching va botlaringiz ro'yxatidan botingizni (`cake`, `@sweet_cakesdd_bot`) tanlang.
2. Bot sahifasining tepasida kalit belgili maydon bor: token o'sha yerda. U xavfsizlik uchun **xira (nuqtalar bilan yashirilgan)** ko'rinadi. Bu normal, uni o'qishning hojati yo'q.
3. Ko'k **Copy** tugmasini bosing: token nusxalanadi (ko'rinmasa ham).
4. Qizil **Revoke** tugmasini **bosmang**: u tokenni bekor qiladi.
5. Tokenni o'sha qurilmaning o'zida (telefon yoki kompyuter) Vercel sahifasiga qo'ying: nusxa boshqa qurilmaga o'tmaydi. Oradan boshqa narsa nusxalamang.
6. Tokenni ham, uning xira bo'lmagan ekran rasmini ham chatga yubormang.

BotFather eski (chat) ko'rinishida bo'lsa: `/mybots` yuboring, botni tanlang, "API Token" tugmasini bosing.

**Tokenni Vercel'ga kiritish:**
1. https://vercel.com ga kiring va `abdu-mini-ppa` loyihasini oching.
2. Yuqoridagi "Settings" bo'limini bosing.
3. Chap menyudan "Environment Variables" ni tanlang.
4. "Key" (nomi) maydoniga aynan shunday yozing: `BOT_TOKEN`
5. "Value" (qiymati) maydoniga nusxalagan tokenni qo'ying.
6. "Environments" da "Production" (yoki "All Environments") belgilangan bo'lsin.
7. Agar "Sensitive" (maxfiy) degan tugma/belgi bo'lsa, uni yoqing.
8. "Save" ni bosing.
9. Claude'ga yozing: **"BOT_TOKEN ni qo'shdim"**. U ilovani qayta joylashtiradi (kalit qo'shilgach qayta joylashtirish shart) va bot avtomatik ulanadi.

### 2) Ulanganini tekshirish

1. Telegram'da `@sweet_cakesdd_bot` ni oching va `/start` yuboring.
2. Bot salomlashadi va "🍽 Menyuni ochish" tugmasi chiqadi.
3. Yozish maydonining chap tomonida ham **"Menyu"** tugmasi paydo bo'lishi kerak. Uni bosing: ilova ochiladi.

Agar "Menyu" tugmasi chiqmasa, 3-bo'limdagi qo'lda sozlashni bajaring.

### 3) Qo'lda sozlash (BotFather orqali): ilova manzilini botga bog'lash

Odatda Claude buni avtomatik qiladi. Lekin o'zingiz ham ko'rib qo'ying yoki o'zgartiring.

BotFather endi oyna ko'rinishida ochiladi: botni tanlasangiz "Edit Info", "Commands", "Mini Apps", "Bot Settings", "Payments" kabi bo'limlar chiqadi. Ichidagi tugma nomlari o'zgarib turadi: kerakli joyni topolmasangiz, ekran rasmini Claude'ga yuboring (tokenni ochiq ko'rsatmasdan), u aniq qayerni bosishni aytadi.

**Menyu tugmasi (bot chatidagi "Menyu" tugmasi):**
1. `@BotFather` ni oching va botingizni tanlang (chat ko'rinishida: `/mybots`).
2. "Bot Settings" ni bosing.
3. "Menu Button" ni bosing.
4. "Configure menu button" ni bosing.
5. BotFather manzilni so'raydi: `<MANZIL>` ni yuboring.
6. Tugma nomini so'raydi: `Menyu` deb yuboring.

**Ilovaga to'g'ridan-to'g'ri havola (ixtiyoriy):** Instagram yoki vizitkaga qo'yish uchun.
1. BotFather'da botingizning "Mini Apps" bo'limini oching va yangi ilova yaratishni tanlang (chat ko'rinishida: `/newapp` yuboring va botingizni tanlang).
2. Ilova nomi (masalan "Menyu"), qisqa tavsif so'raydi: yozing.
3. Rasm so'raydi (640x360 piksel): kafe rasmini yuboring.
4. Manzil so'ralganda `<MANZIL>` ni yuboring.
5. Qisqa nom so'raydi (masalan `menyu`). Shundan keyin havola tayyor: `https://t.me/sweet_cakesdd_bot/menyu`. Mijozlarga shu havolani tarqating: bosilganda ilova to'g'ridan-to'g'ri ochiladi.

**Bot ko'rinishi (ixtiyoriy):** bot nomi, rasmi (kafe logotipi) va tavsifi BotFather'da botingizning "Edit Info" bo'limida o'zgartiriladi (chat ko'rinishida: `/setname`, `/setuserpic`, `/setdescription`). Ilova joylashtirilganda tavsif faqat bo'sh bo'lsa to'ldiriladi: o'zingiz yozgan tavsif o'chib ketmaydi.

### 4) Sinov buyurtma berish

1. Ilovada biror taomni tanlang, savatga qo'shing, "Rasmiylashtirish" ni bosing.
2. Yetkazib berishni tanlasangiz, xaritadan joyni belgilang. Telefon raqam yozing.
3. "Buyurtma berish" ni bosing.
4. Sizga (yoki guruhga) buyurtma xabari kelishi kerak. Tagidagi tugmalarni bosib ko'ring: mijozga (ya'ni sizga) xabar boradi.
5. Sinov tugagach, haqiqiy mijozlarga e'lon qiling.

Eng yaxshisi: boshqa odamning (do'stingiz) telefonidan ham sinab ko'ring.

---

## C qism. Qo'shimcha sozlamalar

### 1) Buyurtmalar xabari qanday ko'rinadi va tugmalar nima qiladi

- **🆕 Yangi** buyurtma kelganda: "✅ Qabul qilish" va "❌ Rad etish" tugmalari bo'ladi.
- "✅ Qabul qilish": mijozga "Buyurtmangiz qabul qilindi, tayyorlanmoqda" deb xabar boradi.
- Keyingi tugma: yetkazishda "🚗 Yo'lga chiqdi", olib ketishda "🛍 Tayyor". Mijozga xabar boradi.
- Oxirgi: "✔️ Yetkazildi" yoki "✔️ Topshirildi". Buyurtma yakunlanadi.
- "❌ Rad etish" / "❌ Bekor qilish": mijozga uzr va kafe telefoni yoziladi. Karta bilan to'lagan bo'lsa, pul qaytarilishi haqida ham yoziladi (pulni o'zingiz Payme/Click kabinetidan qaytarasiz).
- Xabardagi manzil ostida xarita havolalari (Google / Yandex) bor: kuryer bosib yo'nalishni ochadi. Ostida xaritadagi nuqta ham alohida yuboriladi.
- Bir tugmani ikki marta bosib yuborsangiz xavotir yo'q: mijozga ikkinchi xabar bormaydi.

**Karta bilan to'langan buyurtmalar:**
- Avval xabar **ovozsiz** keladi va "⏳ Payme: to'lov kutilmoqda" deb turadi. Tugmalar yo'q: tayyorlashni boshlamang.
- Mijoz to'lagach, tugmalar chiqadi, "✅ to'langan" yozuvi paydo bo'ladi va "To'lov qabul qilindi" xabari keladi. Shundan keyin tayyorlang.
- Agar mijoz to'lamasdan chiqib ketsa, yozuv "❌ To'lov amalga oshmadi" ga o'zgaradi. Bu buyurtmani e'tiborsiz qoldiring.

### 2) Karta to'lovini yoqish (Payme / Click)

1. Avval Payme yoki Click bilan biznes shartnoma tuzgan bo'lishingiz kerak (ularning sayti yoki vakili orqali).
2. `@BotFather` ni oching va botingizni tanlang (chat ko'rinishida: `/mybots`).
3. Pastroqdagi "Monetization" bo'limida "Payments" ni bosing.
4. "Payme" yoki "Click" ni tanlang. Chiqqan ko'rsatmalarga amal qiling (ular o'z botiga o'tkazadi; kerak ma'lumotlarni so'raydi).
5. Avval **TEST** (sinov) rejimini tanlab, sinov tokenini oling: `123456789:TEST:...` ko'rinishida bo'ladi. Haqiqiy (LIVE) token `...:LIVE:...` ko'rinishida.
6. Tokenni Vercel'ga B qismdagi 1-bo'limdagi kabi qo'shing, faqat nomi boshqacha:
   - Payme uchun: `PAYME_PROVIDER_TOKEN`
   - Click uchun: `CLICK_PROVIDER_TOKEN`
7. Claude'ga yozing: **"to'lov tokenini qo'shdim"**. U qayta joylashtiradi va ilovada "Karta" tanlovi paydo bo'ladi.
8. Sinov tokeni bilan buyurtma bering: sizga kelgan xabarda "🧪 SINOV REJIMI" yozuvi bo'ladi (haqiqiy pul yechilmaydi). Hammasi yaxshi bo'lsa, LIVE tokenga almashtiring (Vercel'da qiymatni yangilab, qayta joylashtirish kerak).

### 3) Buyurtmalarni guruhga yuborish (ixtiyoriy)

1. Telegram'da yangi guruh yarating (masalan "Buyurtmalar") va unga botni qo'shing.
2. Guruhda `/id@sweet_cakesdd_bot` deb yozing. Bot guruhning ID sini yozadi: u manfiy son bo'ladi (masalan `-1001234567890`).
3. Shu raqamni Claude'ga yuboring. U sozlab, qayta joylashtiradi.
4. Endi buyurtmalar guruhga keladi, tugmalarni guruhdagi odamlar bosa oladi.

### 4) Menyu, narx, ish vaqti o'zgarsa

Siz faqat Claude'ga yozasiz. Masalan:
- "Medovik narxini 190 000 qil"
- "Yangi taom qo'sh: Pistali tort, 230 000, Tortlar bo'limiga"
- "Tiramisu bugun tugadi" (u menyuda "tugagan" deb ko'rinadi)
- "Yakshanba kuni 10:00 dan 20:00 gacha ishlaymiz"
- "Yetkazib berish 6 km emas, 8 km gacha bo'lsin"

Claude o'zgartiradi, tekshiradi va qayta joylashtiradi. Odatda bir necha daqiqa oladi.

---

## D qism. Muammo bo'lsa

| Muammo | Sabab va yechim |
|---|---|
| Ilovada "Ko'rish rejimi" yozuvi chiqdi | Ilova oddiy brauzerdan ochilgan. Buyurtma berish uchun uni Telegram ichidan (bot orqali) oching. |
| "Buyurtma qabul qilish hozircha sozlanmagan" | `BOT_TOKEN` yoki Telegram ID kiritilmagan yoki kalit qo'shilgach qayta joylashtirilmagan. Claude'ga yozing. |
| Buyurtma xabari sizga kelmayapti | Siz o'z botingizda "Start" bosmagansiz (A qism, 2-bo'lim, 4-qadam), ID noto'g'ri, yoki guruhga bot qo'shilmagan. |
| "Menyu" tugmasi chiqmayapti | Botda `/start` bosing, Telegram'ni yopib qayta oching. Chiqmasa, B qism 3-bo'limdagi qo'lda sozlashni bajaring. |
| Karta tanlovi ko'rinmayapti | To'lov tokeni qo'shilmagan yoki qo'shilgach qayta joylashtirilmagan (C qism, 2-bo'lim). |
| Mijoz "Botni ishga tushiring" ogohlantirishini ko'rdi | U botda hali "Start" bosmagan. Buyurtma baribir sizga yetib keldi, faqat unga xabarlar bormaydi. Ilovadagi tugma bilan botni ochib "Start" bossa, tuzaladi. |
| "Sessiya eskirgan" degan xato | Ilova juda uzoq ochiq tursa bo'ladi. Uni yopib Telegram'dan qayta oching. |
| Yetkazib berishda "bu manzilga yetkazib bera olmaymiz" | Mijoz belgilagan joy eng uzoq masofadan tashqarida. Mijoz "Olib ketish"ni tanlashi mumkin. |

## E qism. Xavfsizlik

- Bot tokeni, to'lov tokenlari va Vercel tokenini **hech kimga va chatga yubormang**. Ularni faqat Vercel sahifasiga yoki Claude ko'rsatgan xavfsiz oynaga qo'ying.
- Bot tokeni tasodifan ochilib qolsa: `@BotFather` da botingizni tanlang va token yonidagi qizil "Revoke" tugmasini bosing (chat ko'rinishida: `/mybots`, botingiz, "API Token", "Revoke current token"). Yangi token chiqadi: uni Vercel'da `BOT_TOKEN` qiymatiga qo'ying va Claude'ga "tokenni almashtirdim" deb yozing.
- Claude ilovani joylashtirib bo'lgach, Vercel tokenini o'chirib qo'ying: https://vercel.com/account/tokens da `claude` tokeni yonidagi o'chirish (Delete/Revoke) tugmasini bosing. Keyingi safar kerak bo'lsa, yangisini yaratasiz.
