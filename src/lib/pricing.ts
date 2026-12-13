import type { CafeConfig, CartLineInput, Category, Menu, MenuItem } from "./types";

export interface MenuIndex {
  items: ReadonlyMap<string, MenuItem>;
  categories: ReadonlyMap<string, Category>;
}

export function indexMenu(menu: Menu): MenuIndex {
  return {
    items: new Map(menu.items.map((i) => [i.id, i])),
    categories: new Map(menu.categories.map((c) => [c.id, c])),
  };
}

/** Bir xil taom + bir xil tanlovlar = bir xil savat qatori */
export function lineKey(l: Pick<CartLineInput, "itemId" | "options" | "addons">): string {
  const options = Object.entries(l.options)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([g, c]) => `${g}=${c}`)
    .join(",");
  const addons = [...l.addons].sort().join(",");
  return `${l.itemId}|${options}|${addons}`;
}

/** Menyu kartochkasida ko'rsatiladigan narx: eng arzon variant, bir nechta bo'lsa "dan" */
export function fromPrice(item: MenuItem): { price: number; isFrom: boolean } {
  let price = item.price;
  let isFrom = false;
  for (const g of item.options ?? []) {
    const prices = g.choices.map((c) => c.price);
    const min = Math.min(...prices);
    if (Math.max(...prices) !== min) isFrom = true;
    price += min;
  }
  return { price, isFrom };
}

export type LineErrorCode =
  | "unknown_item"
  | "sold_out"
  | "bad_qty"
  | "missing_option"
  | "bad_option"
  | "bad_addon";

export type CartErrorCode = LineErrorCode | "empty" | "too_many_lines" | "too_many_items";

export interface ResolvedLine {
  key: string;
  itemId: string;
  name: string;
  qty: number;
  unitPrice: number;
  total: number;
  /** Tanlangan variant va qo'shimchalar nomlari: ["1.5 kg", "Tabrik yozuvi"] */
  details: string[];
  leadMinutes: number;
}

export type ResolveResult =
  | { ok: true; line: ResolvedLine }
  | { ok: false; code: LineErrorCode; itemId: string };

/** Bitta savat qatorini menyuga qarshi tekshiradi va narxini hisoblaydi. Mijoz yuborgan narxga ishonilmaydi. */
export function resolveLine(index: MenuIndex, input: CartLineInput, maxQty: number): ResolveResult {
  const fail = (code: LineErrorCode): ResolveResult => ({ ok: false, code, itemId: input.itemId });

  const item = index.items.get(input.itemId);
  if (!item) return fail("unknown_item");
  if (item.soldOut) return fail("sold_out");
  if (!Number.isInteger(input.qty) || input.qty < 1 || input.qty > maxQty) return fail("bad_qty");

  const groups = item.options ?? [];
  for (const key of Object.keys(input.options)) {
    if (!groups.some((g) => g.id === key)) return fail("bad_option");
  }

  let unit = item.price;
  const details: string[] = [];
  for (const group of groups) {
    const chosenId = input.options[group.id];
    if (chosenId === undefined) return fail("missing_option");
    const choice = group.choices.find((c) => c.id === chosenId);
    if (!choice) return fail("bad_option");
    unit += choice.price;
    details.push(choice.name);
  }

  const seen = new Set<string>();
  for (const id of input.addons) {
    if (seen.has(id)) return fail("bad_addon");
    seen.add(id);
    const addon = item.addons?.find((a) => a.id === id);
    if (!addon) return fail("bad_addon");
    unit += addon.price;
    details.push(addon.name);
  }

  return {
    ok: true,
    line: {
      key: lineKey(input),
      itemId: item.id,
      name: item.name,
      qty: input.qty,
      unitPrice: unit,
      total: unit * input.qty,
      details,
      leadMinutes: item.leadMinutes ?? 0,
    },
  };
}

export type CartResult =
  | { ok: true; lines: ResolvedLine[]; subtotal: number; totalQty: number; leadMinutes: number }
  | { ok: false; code: CartErrorCode; itemId?: string };

export function priceCart(index: MenuIndex, inputs: CartLineInput[], limits: CafeConfig["limits"]): CartResult {
  if (inputs.length === 0) return { ok: false, code: "empty" };
  if (inputs.length > limits.maxLines) return { ok: false, code: "too_many_lines" };

  const lines: ResolvedLine[] = [];
  let subtotal = 0;
  let totalQty = 0;
  let leadMinutes = 0;
  for (const input of inputs) {
    const r = resolveLine(index, input, limits.maxQtyPerLine);
    if (!r.ok) return { ok: false, code: r.code, itemId: r.itemId };
    lines.push(r.line);
    subtotal += r.line.total;
    totalQty += r.line.qty;
    leadMinutes = Math.max(leadMinutes, r.line.leadMinutes);
  }
  if (totalQty > limits.maxTotalQty) return { ok: false, code: "too_many_items" };
  return { ok: true, lines, subtotal, totalQty, leadMinutes };
}

export function cartErrorMessage(code: CartErrorCode): string {
  switch (code) {
    case "empty":
      return "Savat bo'sh.";
    case "too_many_lines":
    case "too_many_items":
      return "Savatda juda ko'p mahsulot bor. Buyurtmani ikkiga bo'ling.";
    case "unknown_item":
      return "Savatdagi ba'zi taomlar menyudan olib tashlangan. Savatni yangilang.";
    case "sold_out":
      return "Savatdagi ba'zi taomlar hozir tugagan.";
    case "bad_qty":
      return "Taom soni noto'g'ri.";
    case "missing_option":
    case "bad_option":
    case "bad_addon":
      return "Taom sozlamalari o'zgargan. Savatdagi taomni qayta tanlang.";
  }
}
