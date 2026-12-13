# Loyiha talablari (egasi bilan kelishilgan qarorlar)

Sana: 2026-12-13. Manba: egasi bilan savol-javob. Bu fayl sessiya qayta ishga tushganda ham qarorlar yo'qolmasligi uchun yozilgan.

## Nima qurilyapti
Ovqat / kafe uchun Telegram mini app: menyuni ko'rish, savatcha, buyurtma berish.
Egasi dasturlashdan mutlaqo xabarsiz. U bilan doim o'zbek tilida (lotin), oddiy so'zlar bilan, aniq qadamlar bilan gaplashing.

## Kelishilgan qarorlar

| Mavzu | Qaror |
|---|---|
| Yo'nalish | Ovqat / kafe buyurtmasi |
| Til | Faqat o'zbekcha (lotin). Barcha matnlar bitta faylda turadi, keyin boshqa til qo'shish oson bo'lsin |
| Buyurtma turi | Yetkazib berish + Olib ketish. Zalda (stol raqami) YO'Q |
| Yetkazish narxi | Masofaga qarab: yaqin atrofga bepul, keyin har km uchun narx (masalan 2 km gacha bepul, keyin har km 3 000). Pog'onali narx ham qo'llab-quvvatlanadi. Kafe koordinatasidan mijoz lokatsiyasigacha hisoblanadi. Yetkazishda mijoz lokatsiyasi majburiy |
| To'lov | Naqd + karta. Karta: Telegram Payments orqali Payme va/yoki Click (BotFather'dan provider token). Token bo'lmasa karta tugmasi yashirin, faqat naqd |
| Boshqaruv | Admin panel YO'Q, baza YO'Q. Buyurtma egasiga Telegram'da keladi, xabar ostidagi tugmalar bilan holat o'zgaradi, mijozga avtomatik xabar boradi. Menyuni o'zgartirish kerak bo'lsa, egasi Claude'ga yozadi |
| Qo'shimcha imkoniyatlar | Taom o'lchamlari va qo'shimchalari; vaqtga buyurtma (hozir yoki belgilangan vaqt) |
| Promo-kod, banner | KERAK EMAS (egasi tanlamagan) |
| Har holda bo'ladi | Qidiruv, buyurtmalar tarixi, qayta buyurtma, sevimlilar, qorong'i/yorug' rejim, ish vaqti nazorati |
| Uslub | Iliq va ishtahali: to'q sariq-qizil urg'u, krem rang fon. Qorong'i rejimda iliq to'q jigarrang fon |
| Hosting | Vercel, production. Vercel loyiha nomi: `abdu-mini-ppa` |

## Maxfiy kalitlar bilan ishlash qoidasi
Kalitlar hech qachon chatga yozdirilmaydi, repoga yozilmaydi, konsolga chiqarilmaydi.
- Vercel token: xavfsiz karta (`request_credential`, host `api.vercel.com`) orqali. CLI uchun `VERCEL_TOKEN` ga soxta qiymat beriladi, haqiqiysini proxy qo'yadi.
- `BOT_TOKEN`, `PAYME_PROVIDER_TOKEN`, `CLICK_PROVIDER_TOKEN`: egasi o'zi Vercel panelida (Project, Settings, Environment Variables) kiritadi. Biz ularni ko'rmaymiz.
- `ADMIN_CHAT_ID` (maxfiy emas) va `SETUP_KEY` (o'zimiz yaratamiz): `vercel env add` orqali qo'yiladi.

## Egasidan kelgan ma'lumotlar (maxfiy emas)
- Bot username: `@sweet_cakesdd_bot` (bot nomiga qaraganda tort/shirinliklar kafesi bo'lishi mumkin; namuna menyu shunga yaqin yozilgan, real menyu kelgach almashtiriladi)

## Egasidan kutilayotgan ma'lumotlar (hali kelmagan bo'lsa shu yerda qoladi)
- Vercel hisobi va token (xavfsiz karta orqali)
- Telegram bot (BotFather), bot username
- Egasining Telegram ID raqami (buyurtmalar shu yerga keladi)
- Kafe: nomi, telefon, manzil, aniq koordinata, ish vaqti, minimal buyurtma, yetkazish narxi (bepul km, har km narxi, eng uzoq km), bepul yetkazish chegarasi (ixtiyoriy), yetkazish va tayyorlash vaqti
- Menyu: kategoriyalar, taomlar, tavsif, narx, o'lcham va qo'shimchalar, rasmlar (ixtiyoriy)
- Payme / Click provider token (ixtiyoriy, keyinroq ham bo'ladi)
- Logotip va brend rangi (ixtiyoriy)
