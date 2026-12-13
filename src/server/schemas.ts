import { z } from "zod";
import type { OrderRequest } from "@/lib/api-types";

const id = z.string().min(1).max(40);

const line = z.object({
  itemId: id,
  qty: z.number().int().min(1).max(100),
  options: z.record(id, id),
  addons: z.array(id).max(20),
});

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

export const orderSchema = z.object({
  lines: z.array(line).min(1).max(60),
  mode: z.enum(["delivery", "pickup"]),
  name: z.string().trim().min(2).max(60),
  phone: z.string().trim().min(5).max(32),
  address: z
    .object({
      text: z.string().trim().min(3).max(240),
      entrance: optionalText(80),
      landmark: optionalText(120),
    })
    .optional(),
  location: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).optional(),
  schedule: z.discriminatedUnion("type", [
    z.object({ type: z.literal("asap") }),
    z.object({ type: z.literal("time"), at: z.number().int().positive() }),
  ]),
  payment: z.enum(["cash", "payme", "click"]),
  comment: optionalText(300),
}) satisfies z.ZodType<OrderRequest, unknown>;

export const cancelSchema = z.object({
  orderNo: z.string().regex(/^[A-Z0-9]{3,8}$/),
  adminMsgId: z.number().int().positive(),
  token: z.string().min(10).max(64),
});
