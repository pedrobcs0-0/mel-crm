import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import type { PriceItem } from "@/db/schema";
import { DEFAULT_PRICES } from "./catalogo";

export * from "./catalogo";

/** Garante a tabela inicial (idempotente: não sobrescreve valores já editados). */
export async function seedPriceItems() {
  await db
    .insert(schema.priceItems)
    .values(DEFAULT_PRICES.map((p) => ({ ...p, active: p.active ?? true })))
    .onConflictDoNothing();
}

export async function loadPriceItems(): Promise<PriceItem[]> {
  let rows = await db.select().from(schema.priceItems).orderBy(asc(schema.priceItems.sortOrder), asc(schema.priceItems.name));
  if (!rows.length) {
    await seedPriceItems();
    rows = await db.select().from(schema.priceItems).orderBy(asc(schema.priceItems.sortOrder), asc(schema.priceItems.name));
  }
  return rows;
}

