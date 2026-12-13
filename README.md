# abdu-mini-ppa

Kafe uchun Telegram mini app: menyu, savat, buyurtma (yetkazib berish yoki olib ketish), naqd yoki karta (Payme / Click). Buyurtma kafe egasiga Telegram'da keladi, xabar ostidagi tugmalar bilan holat o'zgaradi va mijozga avtomatik xabar boradi. Baza yo'q.

- Egasi uchun qo'llanma: [`docs/BOTGA_ULASH.md`](docs/BOTGA_ULASH.md)
- Kelishilgan qarorlar: [`docs/BRIEF.md`](docs/BRIEF.md)
- Texnik tuzilma: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- Claude uchun ish qoidalari va deploy tartibi: [`CLAUDE.md`](CLAUDE.md)

## Buyruqlar

```bash
npm ci            # bog'liqliklarni o'rnatish
npm run dev       # lokal ishga tushirish (http://localhost:3000)
npm run check     # tiplar + lint + unit testlar
npm run build     # production build
npm run e2e       # to'liq sinov (avval npm run build)
```

## Ma'lumotlarni o'zgartirish

- `src/data/config.ts`: kafe nomi, telefon, manzil, koordinata, ish vaqti, yetkazish narxi (masofaga qarab)
- `src/data/menu.ts`: kategoriyalar, taomlar, o'lcham va qo'shimchalar
- `public/menu/`: taom rasmlari

## Muhit o'zgaruvchilari

Nomlari `.env.example` da. Qiymatlar Vercel'da kiritiladi, repoga hech qachon yozilmaydi.
