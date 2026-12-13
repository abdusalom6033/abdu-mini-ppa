import type { Addon, Choice, Menu, OptionGroup } from "@/lib/types";

/**
 * Menyu. Kafe egasi taom qo'shmoqchi, narxni o'zgartirmoqchi yoki taomni "tugadi" qilmoqchi bo'lsa,
 * Claude'ga yozadi va shu fayl yangilanadi. Narxlar so'mda.
 *
 * DIQQAT: hozirgi taomlar NAMUNA. Egasining haqiqiy menyusi kelgach almashtiriladi.
 *
 * Qoidalar:
 * - `price` asosiy narx. O'lcham (options) bo'lsa, eng kichik o'lcham narxi; kattalari `price` farqi bilan.
 * - `image`: "/menu/fayl-v1.webp" (public/menu ichida). Rasm almashsa, fayl nomini ham o'zgartiring.
 * - `leadMinutes`: oldindan buyurtma kerak bo'lsa (tort uchun 1440 = 24 soat).
 * - `soldOut: true`: taom hozir tugagan.
 */

const cakeWeight: OptionGroup = {
  id: "weight",
  name: "Vazni",
  choices: [
    { id: "1", name: "1 kg", price: 0 },
    { id: "15", name: "1.5 kg", price: 90_000 },
    { id: "2", name: "2 kg", price: 180_000 },
  ],
};

const cakeAddons: Addon[] = [
  { id: "text", name: "Tabrik yozuvi", price: 15_000 },
  { id: "candles", name: "Tug'ilgan kun shamlari", price: 5_000 },
  { id: "fruit", name: "Meva bezagi", price: 25_000 },
];

const cupSizes: OptionGroup = {
  id: "size",
  name: "Hajmi",
  choices: [
    { id: "s", name: "250 ml", price: 0 },
    { id: "m", name: "350 ml", price: 4_000 },
    { id: "l", name: "450 ml", price: 8_000 },
  ],
};

const coffeeAddons: Addon[] = [
  { id: "syrup", name: "Sirop (vanil yoki karamel)", price: 3_000 },
  { id: "plant", name: "O'simlik suti", price: 5_000 },
  { id: "shot", name: "Qo'shimcha espresso", price: 6_000 },
];

const flavors = (items: Array<[string, string, number]>): Choice[] =>
  items.map(([id, name, price]) => ({ id, name, price }));

export const menu: Menu = {
  categories: [
    { id: "tortlar", name: "Tortlar", emoji: "🎂" },
    { id: "desertlar", name: "Desertlar", emoji: "🍮" },
    { id: "pishiriqlar", name: "Pishiriqlar", emoji: "🥐" },
    { id: "ichimliklar", name: "Ichimliklar", emoji: "☕" },
  ],
  items: [
    // Tortlar
    {
      id: "medovik",
      categoryId: "tortlar",
      name: "Medovik",
      description: "Asalli yupqa qatlamlar va yengil smetanali krem. Uyda pishirilgandek mazali.",
      price: 180_000,
      emoji: "🍯",
      tone: "caramel",
      badges: ["hit"],
      options: [cakeWeight],
      addons: cakeAddons,
      featured: true,
      leadMinutes: 1440,
    },
    {
      id: "napoleon",
      categoryId: "tortlar",
      name: "Napoleon",
      description: "Qatlama xamir va muloyim vanilli qaymoq krem.",
      price: 170_000,
      emoji: "🎂",
      tone: "cream",
      options: [cakeWeight],
      addons: cakeAddons,
      leadMinutes: 1440,
    },
    {
      id: "red-velvet",
      categoryId: "tortlar",
      name: "Red Velvet",
      description: "Qizil baxmal biskvit va qaymoqli pishloq kremi.",
      price: 220_000,
      emoji: "❤️",
      tone: "rose",
      badges: ["new"],
      options: [cakeWeight],
      addons: cakeAddons,
      featured: true,
      leadMinutes: 1440,
    },
    {
      id: "choco-cake",
      categoryId: "tortlar",
      name: "Shokoladli tort",
      description: "Belgiya shokoladi, nam biskvit va shokolad ganashi.",
      price: 210_000,
      emoji: "🍫",
      tone: "choco",
      options: [cakeWeight],
      addons: cakeAddons,
      leadMinutes: 1440,
    },

    // Desertlar
    {
      id: "cheesecake",
      categoryId: "desertlar",
      name: "Chizkeyk Nyu-York",
      description: "Klassik, qulupnay sousi bilan. Bir bo'lak.",
      price: 38_000,
      emoji: "🍰",
      tone: "rose",
      badges: ["hit"],
      featured: true,
    },
    {
      id: "tiramisu",
      categoryId: "desertlar",
      name: "Tiramisu",
      description: "Maskarpone, kofe va savoyardi pechenesi.",
      price: 36_000,
      emoji: "☕",
      tone: "coffee",
      featured: true,
    },
    {
      id: "eclair",
      categoryId: "desertlar",
      name: "Ekler",
      description: "Yangi pishirilgan, to'ldirmasi o'zingiz tanlagan.",
      price: 18_000,
      emoji: "🥖",
      tone: "cream",
      options: [
        {
          id: "filling",
          name: "To'ldirma",
          choices: flavors([
            ["vanilla", "Vanil", 0],
            ["choco", "Shokolad", 2_000],
            ["pistachio", "Pista", 5_000],
          ]),
        },
      ],
      upsell: true,
    },
    {
      id: "macaron",
      categoryId: "desertlar",
      name: "Makaron (6 dona)",
      description: "Assorti: 6 xil ta'm. Sovg'a uchun ajoyib.",
      price: 54_000,
      emoji: "🧁",
      tone: "berry",
      badges: ["new"],
      upsell: true,
    },

    // Pishiriqlar
    {
      id: "croissant",
      categoryId: "pishiriqlar",
      name: "Kruassan",
      description: "Sariyog'li, qatlam-qatlam, har tong yangi pishiriladi.",
      price: 16_000,
      emoji: "🥐",
      tone: "caramel",
      addons: [{ id: "choco-filling", name: "Shokolad kremi", price: 4_000 }],
      upsell: true,
    },
    {
      id: "cinnamon",
      categoryId: "pishiriqlar",
      name: "Dolchinli bulochka",
      description: "Yumshoq xamir, dolchin va shakar sirlari.",
      price: 14_000,
      emoji: "🌀",
      tone: "caramel",
      badges: ["sweet"],
      upsell: true,
    },
    {
      id: "quiche",
      categoryId: "pishiriqlar",
      name: "Pishloqli kish",
      description: "Qumli xamir, tuxum-qaymoq va ikki xil pishloq.",
      price: 24_000,
      emoji: "🥧",
      tone: "lemon",
      badges: ["veg"],
    },

    // Ichimliklar
    {
      id: "latte",
      categoryId: "ichimliklar",
      name: "Latte",
      description: "Yumshoq sutli kofe, ipakdek ko'pik bilan.",
      price: 22_000,
      emoji: "🥛",
      tone: "coffee",
      badges: ["hit"],
      options: [cupSizes],
      addons: coffeeAddons,
      featured: true,
      upsell: true,
    },
    {
      id: "cappuccino",
      categoryId: "ichimliklar",
      name: "Kapuchino",
      description: "Espresso, sut va qalin ko'pik.",
      price: 20_000,
      emoji: "☕",
      tone: "coffee",
      options: [cupSizes],
      addons: coffeeAddons,
      upsell: true,
    },
    {
      id: "americano",
      categoryId: "ichimliklar",
      name: "Amerikano",
      description: "Kuchli espresso va issiq suv.",
      price: 16_000,
      emoji: "☕",
      tone: "choco",
      options: [cupSizes],
      addons: [coffeeAddons[2]!],
    },
    {
      id: "tea",
      categoryId: "ichimliklar",
      name: "Choy (choynak)",
      description: "Ikki kishilik choynak, limon bilan.",
      price: 14_000,
      emoji: "🫖",
      tone: "mint",
      options: [
        {
          id: "kind",
          name: "Turi",
          choices: flavors([
            ["black", "Qora", 0],
            ["green", "Ko'k", 0],
            ["fruit", "Mevali", 3_000],
          ]),
        },
      ],
    },
    {
      id: "lemonade",
      categoryId: "ichimliklar",
      name: "Limonad",
      description: "Sovuq, yangi mevalar va yalpiz bilan.",
      price: 22_000,
      emoji: "🍋",
      tone: "lemon",
      options: [
        {
          id: "flavor",
          name: "Ta'mi",
          choices: flavors([
            ["lemon", "Limon-yalpiz", 0],
            ["strawberry", "Qulupnay", 2_000],
            ["orange", "Apelsin", 2_000],
          ]),
        },
      ],
    },
  ],
};
