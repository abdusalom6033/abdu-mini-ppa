# CLAUDE.md: abdu-mini-ppa (kafe uchun Telegram mini app)

## Loyiha haqida
Ovqat/kafe buyurtmasi uchun Telegram mini app. Mijoz menyuni ko'radi, savatga qo'shadi, buyurtma beradi (yetkazib berish yoki olib ketish; naqd yoki karta). Buyurtma kafe egasiga Telegram'da keladi, xabar ostidagi tugmalar bilan holat o'zgaradi va mijozga avtomatik xabar boradi. Baza yo'q.

Egasi dasturlashdan mutlaqo xabarsiz. Unga har doim o'zbek tilida (lotin), oddiy so'zlar bilan, aniq qadamma-qadam yo'riqnoma yozing.

Batafsil: `docs/BRIEF.md` (kelishilgan qarorlar), `docs/ARCHITECTURE.md` (texnik tuzilma).

## Loyiha nomi
- Vercel loyihasi nomi: `abdu-mini-ppa` (boshqa nom bilan yangi loyiha OCHMANG)
- GitHub: `abdusalom6033/abdu-mini-ppa`, ishchi branch: `claude/sleepy-sagan-qa4dxn`

## Deploy tartibi (production)
Faqat shu tartibda:
1. `npm ci`
2. `npm run check` (tiplar, lint, testlar). Hammasi yashil bo'lmaguncha deploy qilmang.
3. `npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"`
4. Chiqqan production manzilni (alias) tekshiring: asosiy sahifa 200 qaytarsin, `/api/health` ishlasin.
5. Manzilni foydalanuvchiga yozing.

`VERCEL_TOKEN` haqiqiy qiymatini hech qachon chatga chiqarmang va faylga yozmang. Agar muhitda yo'q bo'lsa, foydalanuvchidan xavfsiz karta (`request_credential`, host `api.vercel.com`) orqali so'rang; shunda `VERCEL_TOKEN` ga soxta qiymat bering, haqiqiysini proxy qo'yadi.

## Maxfiy kalitlar
- Hech qanday kalit repoga, loglarga yoki chatga tushmasin. `.env*` fayllar `.gitignore`da.
- `BOT_TOKEN`, `PAYME_PROVIDER_TOKEN`, `CLICK_PROVIDER_TOKEN`: egasi o'zi Vercel panelida kiritadi (Project, Settings, Environment Variables).
- `ADMIN_CHAT_ID`, `SETUP_KEY`: `vercel env add` orqali qo'yiladi.
- Env o'zgargandan keyin qayta deploy kerak (Vercel eski deployment'larga yangi qiymatni bermaydi).

## Menyu va ma'lumotlarni o'zgartirish
Egasi admin panelsiz ishlaydi: menyu, narx, ish vaqti, yetkazish pog'onalari o'zgarsa, u sizga yozadi. O'zgartiriladigan fayllar:
- `src/data/menu.ts`: kategoriyalar, taomlar, o'lcham/qo'shimchalar
- `src/data/config.ts`: kafe nomi, telefon, manzil, koordinata, ish vaqti, yetkazish pog'onalari
- `public/menu/`: taom rasmlari (fayl nomini o'zgartirib yuklang, shunda keshda eskisi qolmaydi)
O'zgartirgach: `npm run check`, keyin deploy tartibi.

## Buyruqlar
- `npm run dev`: lokal ishga tushirish
- `npm run check`: tiplar + lint + testlar
- `npm run build`: production build

## Holat
Qoralama. Ilova hali qurilmagan: egasidan kafe ma'lumotlari, bot, Vercel token kutilmoqda (`docs/BRIEF.md` oxirgi bo'limiga qarang). Qurilgach bu bo'limni yangilang.
