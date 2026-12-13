# CLAUDE.md: abdu-mini-ppa (kafe uchun Telegram mini app)

## Loyiha haqida
Ovqat/kafe buyurtmasi uchun Telegram mini app. Mijoz menyuni ko'radi, savatga qo'shadi, buyurtma beradi (yetkazib berish yoki olib ketish; naqd yoki karta). Buyurtma kafe egasiga Telegram'da keladi, xabar ostidagi tugmalar bilan holat o'zgaradi va mijozga avtomatik xabar boradi. Baza yo'q.

Egasi dasturlashdan mutlaqo xabarsiz. Unga har doim o'zbek tilida (lotin), oddiy so'zlar bilan, aniq qadamma-qadam yo'riqnoma yozing.

Batafsil: `docs/BRIEF.md` (kelishilgan qarorlar), `docs/ARCHITECTURE.md` (texnik tuzilma), `docs/BOTGA_ULASH.md` (egasi uchun qo'llanma: botga ulash, kalitlar, sinash).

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

Izohlar:
- Loyiha papkasi nomi `abdu-mini-ppa`, shuning uchun birinchi deploy Vercel'da shu nomli loyihani o'zi yaratadi/ulaydi.
- `npm run build` oxirida `scripts/setup-telegram.ts` ishlaydi: faqat Vercel production build'ida va `BOT_TOKEN` bor bo'lsa botga webhook, `/start` buyrug'i, "Menyu" tugmasi va (faqat bo'sh bo'lsa) tavsifni o'rnatadi. Xato bo'lsa build'ni buzmaydi, faqat ogohlantiradi. Shuning uchun `BOT_TOKEN` qo'shilgach QAYTA deploy kerak.
- Deploy'dan keyin `https://<alias>/api/health` ochiq qismi qaysi kalitlar sozlanganini (ha/yo'q) ko'rsatadi. `?key=<SETUP_KEY>` bilan: Telegram aloqasi; `&action=ping` kafe chatiga sinov xabari; `&action=setup` botni qayta ulaydi; `&action=invoice&method=payme` to'lov tokenini sinaydi.
- Deploy'dan keyin Vercel loyihasida "Deployment Protection" (Vercel Authentication) yoqilgan bo'lsa, mijozlar ilovani ocholmaydi: production uchun o'chirilgan bo'lishi kerak (Settings, Deployment Protection). Alias'ni tokensiz `curl` bilan tekshirib ishonch hosil qiling.

## Maxfiy kalitlar
- Hech qanday kalit repoga, loglarga yoki chatga tushmasin. `.env*` fayllar `.gitignore`da (faqat `.env.example` bor: nomlar, qiymatsiz).
- `BOT_TOKEN`, `PAYME_PROVIDER_TOKEN`, `CLICK_PROVIDER_TOKEN`: egasi o'zi Vercel panelida kiritadi (Project, Settings, Environment Variables; "Sensitive" belgisi bilan). Biz ularni ko'rmaymiz.
- `ADMIN_CHAT_ID`, `SETUP_KEY`: `vercel env add` orqali qo'yiladi (`ADMIN_CHAT_ID` maxfiy emas, egasi chatda yozadi; `SETUP_KEY` ni o'zimiz yaratamiz).
- Env o'zgargandan keyin qayta deploy kerak (Vercel eski deployment'larga yangi qiymatni bermaydi).
- `VERCEL_TOKEN` haqiqiy qiymatini hech qachon chatga chiqarmang va faylga yozmang. Agar muhitda yo'q bo'lsa, foydalanuvchidan xavfsiz karta (`request_credential`, host `api.vercel.com`) orqali so'rang; shunda `VERCEL_TOKEN` ga soxta qiymat bering, haqiqiysini proxy qo'yadi. Deploy tugagach egasiga tokenni Vercel'da o'chirib (revoke) qo'yishni tavsiya qiling.

## Menyu va ma'lumotlarni o'zgartirish
Egasi admin panelsiz ishlaydi: menyu, narx, ish vaqti, yetkazish pog'onalari o'zgarsa, u sizga yozadi. O'zgartiriladigan fayllar:
- `src/data/menu.ts`: kategoriyalar, taomlar, o'lcham/qo'shimchalar (fayl boshidagi izohga qarang)
- `src/data/config.ts`: kafe nomi, telefon, manzil, koordinata, ish vaqti, yetkazish pog'onalari, minimal buyurtma, limitlar
- `public/menu/`: taom rasmlari (fayl nomini o'zgartirib yuklang, shunda keshda eskisi qolmaydi; `menu.ts` da `image: "/menu/nom-v2.webp"`)
O'zgartirgach: `npm run check`, keyin deploy tartibi.

## Buyruqlar
- `npm run dev`: lokal ishga tushirish
- `npm run check`: tiplar + lint + testlar
- `npm run build`: production build
- `npm run e2e`: to'liq sinov (avval `npm run build`). Haqiqiy production serverni, soxta Telegram serverini (`e2e/mock-telegram.cjs`) va brauzerni (Playwright) ishga tushirib, buyurtma, to'lov, admin tugmalari va ilova oqimlarini tekshiradi. Playwright loyiha bog'liqligi emas: Claude'ning bulutli muhitida oldindan o'rnatilgan. `e2e/shots.cjs`, `e2e/shots2.cjs`: ko'rinishni tekshirish uchun skrinshotlar (`SHOTS_DIR` papkasiga).

## Muhim qoidalar (kodni o'zgartirganda)
- Narxni faqat server hisoblaydi (`src/data/menu.ts` yagona manba). Mijozdan kelgan narxga ishonmang.
- `callback_data` va invoice payload formati (`src/server/order-message.ts`) o'zgarsa, kafe chatidagi eski xabarlarning tugmalari ishlamay qoladi. Formatni o'zgartirmang yoki eski formatni ham qo'llab-quvvatlang.
- Kafe xabari yuborilmasa mijozga "qabul qilindi" deb aytilmaydi (`place-order.ts`). Bu tartibni buzmang.
- Foydalanuvchi matni Telegram'ga yuborilganda HTML'dan tozalanadi (`esc`). Yangi maydon qo'shsangiz, uni ham tozalang.
- Barcha foydalanuvchi matnlari o'zbek tilida (lotin); umumiy yozuvlar `src/data/labels.ts` da.
- ESLint qattiq (React Compiler qoidalari): render paytida o'zgaruvchini qayta tayinlamang, effect ichida sinxron setState qilmang.
- Commit xabarlarida va kodda model nomi yozilmaydi. PR faqat egasi so'ragandagina ochiladi.

## Holat
Ilova qurilgan va sinalgan: `npm run check` yashil (14 fayl, 200+ unit test), `npm run e2e` yashil (37 sinov). Hozir NAMUNA kafe ("Sweet Cakes", tort menyusi) va namuna telefon/manzil/koordinata turibdi. Production'ga hali chiqarilmagan.

Navbatdagi qadamlar (egasi "tayyor" deb yozgach):
1. Egasidan olingan haqiqiy kafe ma'lumotlari va menyu bilan `src/data/config.ts`, `src/data/menu.ts` ni almashtiring.
2. Muhit: bulut sessiyasida `api.vercel.com` yopiq bo'lishi mumkin. Shunda `create_environment` (shaxsiy, nomi `abdu-mini-ppa`, `switch_session: "network_only"`), keyin `request_credential` (host `api.vercel.com`).
3. `vercel env add` bilan `ADMIN_CHAT_ID` va `SETUP_KEY` ni qo'ying. Egasiga `BOT_TOKEN` (va kerak bo'lsa provider token) ni Vercel panelida qanday kiritishni `docs/BOTGA_ULASH.md` bo'yicha tushuntiring.
4. Deploy tartibini bajaring (`BOT_TOKEN` kiritilgach), manzilni tekshiring, egasiga manzil va `docs/BOTGA_ULASH.md` ni bering.
