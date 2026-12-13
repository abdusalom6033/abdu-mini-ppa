# CLAUDE.md: abdu-mini-ppa (kafe uchun Telegram mini app)

## Loyiha haqida
Ovqat/kafe buyurtmasi uchun Telegram mini app. Mijoz menyuni ko'radi, savatga qo'shadi, buyurtma beradi (yetkazib berish yoki olib ketish; naqd yoki karta). Buyurtma kafe egasiga Telegram'da keladi, xabar ostidagi tugmalar bilan holat o'zgaradi va mijozga avtomatik xabar boradi. Baza yo'q.

Egasi dasturlashdan mutlaqo xabarsiz. Unga har doim o'zbek tilida (lotin), oddiy so'zlar bilan, aniq qadamma-qadam yo'riqnoma yozing.

Batafsil: `docs/BRIEF.md` (kelishilgan qarorlar), `docs/ARCHITECTURE.md` (texnik tuzilma), `docs/BOTGA_ULASH.md` (egasi uchun qo'llanma: botga ulash, kalitlar, sinash).

## Loyiha nomi
- Vercel loyihasi nomi: `abdu-mini-ppa` (boshqa nom bilan yangi loyiha OCHMANG)
- GitHub: `abdusalom6033/abdu-mini-ppa`, ishchi branch: `claude/sleepy-sagan-qa4dxn`

## Deploy tartibi (production)
Production manzil: https://abdu-mini-ppa.vercel.app

Vercel loyihasi GitHub'ga ulangan: `claude/sleepy-sagan-qa4dxn` branch'iga har bir push production'ga AVTOMATIK deploy bo'ladi. Shuning uchun push ham deploy hisoblanadi.

Odatiy tartib (o'zgarish kiritganda):
1. `npm ci`
2. `npm run check` (tiplar, lint, testlar). Hammasi yashil bo'lmaguncha push/deploy qilmang. Server yoki UI oqimi o'zgarsa `npm run build && npm run e2e` ham.
3. Commit va `git push -u origin claude/sleepy-sagan-qa4dxn`. Vercel o'zi quradi.
4. Build natijasi: `gh api repos/abdusalom6033/abdu-mini-ppa/commits/<sha>/status` ("Vercel" konteksti `success` bo'lsin; `pending` bo'lsa biroz kuting).
5. Production manzilni tekshiring: asosiy sahifa 200 qaytarsin, `/api/health` ishlasin. Natijani foydalanuvchiga yozing.

Qo'lda (CLI) deploy, faqat kerak bo'lsa (masalan Git ulanishi uzilsa): 1-2 qadamdan keyin `npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"` (token haqida "Maxfiy kalitlar"ga qarang).

Izohlar:
- Bulut sessiyasining shaxsiy muhiti `abdu-mini-ppa` (faqat `abdu-mini-ppa.vercel.app` ochiq) manzilni tekshirish uchun yaratilgan. Default muhitda bu manzil yopiq.
- `npm run build` oxirida `scripts/setup-telegram.ts` ishlaydi: faqat Vercel production build'ida va `BOT_TOKEN` bor bo'lsa botga webhook, `/start` buyrug'i, "Menyu" tugmasi va (faqat bo'sh bo'lsa) tavsifni o'rnatadi. Xato bo'lsa build'ni buzmaydi, faqat ogohlantiradi. Shuning uchun `BOT_TOKEN` qo'shilgach QAYTA deploy kerak.
- Env qo'shilgach/o'zgargach qayta deploy: egasi Vercel panelida Deployments, eng yuqoridagi qatordagi "⋯", "Redeploy" ni bosadi (yoki keyingi push o'zi deploy qiladi).
- Deploy'dan keyin `https://abdu-mini-ppa.vercel.app/api/health` ochiq qismi qaysi kalitlar sozlanganini (ha/yo'q) ko'rsatadi. `?key=<SETUP_KEY>` bilan: Telegram aloqasi; `&action=ping` kafe chatiga sinov xabari; `&action=setup` botni qayta ulaydi; `&action=invoice&method=payme` to'lov tokenini sinaydi.
- Vercel loyihasida "Deployment Protection" production manzilni yopib qo'ymasligi kerak (mijozlar ilovani ocholmay qoladi). Manzilni tokensiz `curl` bilan tekshiring.

## Maxfiy kalitlar
- Hech qanday kalit repoga, loglarga yoki chatga tushmasin. `.env*` fayllar `.gitignore`da (faqat `.env.example` bor: nomlar, qiymatsiz).
- `BOT_TOKEN`, `PAYME_PROVIDER_TOKEN`, `CLICK_PROVIDER_TOKEN`: egasi o'zi Vercel panelida kiritadi (Project, Settings, Environment Variables; "Sensitive" belgisi bilan). Biz ularni ko'rmaymiz.
- `ADMIN_CHAT_ID` (maxfiy emas, egasining Telegram ID'si yoki guruh ID'si): egasi o'zi Vercel panelida kiritadi. Repo ochiq (public), shuning uchun uni ham, boshqa shaxsiy ma'lumotni ham repoga yozmang.
- `SETUP_KEY` (ixtiyoriy): faqat `/api/health?key=` uchun. Kerak bo'lsa egasi o'zi Vercel panelida tasodifiy qiymat bilan qo'yadi.
- Env o'zgargandan keyin qayta deploy kerak (Vercel eski deployment'larga yangi qiymatni bermaydi).
- Git ulanishi borligi uchun odatda `VERCEL_TOKEN` kerak emas. Kerak bo'lsa: `VERCEL_TOKEN` haqiqiy qiymatini hech qachon chatga chiqarmang va faylga yozmang. Agar muhitda yo'q bo'lsa, foydalanuvchidan xavfsiz karta (`request_credential`, host `api.vercel.com`) orqali so'rang; shunda `VERCEL_TOKEN` ga soxta qiymat bering, haqiqiysini proxy qo'yadi. Deploy tugagach egasiga tokenni Vercel'da o'chirib (revoke) qo'yishni tavsiya qiling.

## Menyu va ma'lumotlarni o'zgartirish
Egasi admin panelsiz ishlaydi: menyu, narx, ish vaqti, yetkazish narxi o'zgarsa, u sizga yozadi. O'zgartiriladigan fayllar:
- `src/data/menu.ts`: kategoriyalar, taomlar, o'lcham/qo'shimchalar (fayl boshidagi izohga qarang)
- `src/data/config.ts`: kafe nomi, bot nomi (`botName`), telefon, manzil, koordinata, ish vaqti, yetkazish narxi (`delivery.pricing`: bepul km, har km narxi, eng uzoq km), minimal buyurtma, limitlar
- `public/menu/`: taom rasmlari (fayl nomini o'zgartirib yuklang, shunda keshda eskisi qolmaydi; `menu.ts` da `image: "/menu/nom-v2.webp"`)
O'zgartirgach: `npm run check`, keyin deploy tartibi (push = production deploy).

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
Ilova qurilgan va sinalgan: `npm run check` yashil (15 fayl, 222 unit test), `npm run e2e` yashil (37 sinov; e2e haqiqiy menyudagi taomlarga bog'langan: Sezar, Grek salati, Osh, Barra go'sht, Bulyon (Bulyon 15 000 minimal summadan kichik bo'lishi kerak). Menyu o'zgarsa e2e ni ham moslang. Sinov nuqtalari kafe koordinatasiga nisbatan olinadi, lekin yetkazish narxlari (3 km bepul, har km 2 000) e2e da yozilgan: `config.ts` dagi narx o'zgarsa `e2e/flows.cjs` dagi summalarni ham moslang).

Production'da ishlayapti: https://abdu-mini-ppa.vercel.app. Egasi Vercel'da `BOT_TOKEN` va `ADMIN_CHAT_ID` ni kiritgan (`/api/health`: `botToken`, `adminChatId`, `ordersEnabled` = true). Birinchi `BOT_TOKEN` noto'g'ri edi (build logida `getMe: 401`), almashtirilgach qayta deploy qilindi. Egasi bot nomi "Gilos" ga o'zgarganini tasdiqladi (demak token to'g'ri va build'dagi setup ishlaydi). Haqiqiy sinov buyurtmasi (buyurtma kafe chatiga kelishi) hali tasdiqlanmagan.

Menyu: "Gilos" restoranining qog'oz menyusidan (rasmlardan) kiritilgan, 35 taom, 4 bo'lim; narxlar qog'oz yorliqdagi yangi narx, egasi tasdiqlagan. Taomlarda hozircha emoji (rasm yo'q). Ish vaqti (har kuni 09:00-22:00) egasi tasdiqlagan. Koordinata (39.682322, 66.924203; Samarqand, Navro'zi 187B) egasi Google Maps'dan yuborgan.

Yetkazish: egasi aytgandek masofaga qarab: 3 km gacha bepul, keyin har km 2 000 so'm; summaga qarab bepul yetkazish yo'q (`freeFrom: null`). Eng uzoq masofa 15 km, minimal buyurtma (yetkazishda) 30 000 so'm; hammasini egasi tasdiqlagan. Menyudagi "Обслуживание 10%" yetkazish/olib ketishga qo'shilmaydi. Yetkazish vaqti 40-60 daqiqa, olib ketishga tayyorlash 20 daqiqa, Manti/Qovurilgan pelmeni narxi (12 000) va miqdori egasi tasdiqlagan.

Egasi hozircha shu holatda to'xtadi: keyingi o'zgarishlar botni (restoranga) sotish paytida kiritiladi. Sotishda nima qilinadi (egasiga tushuntirilgan): avval vaqtincha, buyurtmalarni Telegram guruhga yo'naltirish (`ADMIN_CHAT_ID` = guruh ID, `/id@bot`), to'liq sotilganda bot (BotFather), Vercel loyihasi va GitHub repo o'tkaziladi; repo'ni yopiq qilish, Vercel Pro (tijorat), karta to'lovi uchun restoranning o'z Payme/Click tokeni.

Navbatdagi qadamlar (egasidan kutilmoqda):
1. Taom rasmlari: egasi bittadan yuboradi (rasm + taom nomi). Rasmni kesib, kichraytirib (sharp, webp) `public/menu/` ga qo'ying va `menu.ts` da `image` ni yozing.
2. "Mashhur" taomlar ro'yxati (hozir: Sho'rva, Lag'mon, Osh, Qozon kabob, Manti, Sezar).
3. Bot rasmi BotFather'da egasi tomonidan qo'yiladi. Bot nomi `config.ts` dagi `botName` ("Gilos") dan production build'da o'rnatiladi (BotFather'da o'zgartirilsa ham keyingi deploy'da qaytadi; nomni o'zgartirish kerak bo'lsa `botName` ni o'zgartiring). Tavsif bo'sh bo'lsa yoki avval avtomatik yozilgan eski matn bo'lsa yangilanadi; egasi yozgan matnga tegilmaydi. Bot manzili (@sweet_cakesdd_bot) o'zgarmaydi; egasi hozircha yangi bot ochishni xohlamadi.
