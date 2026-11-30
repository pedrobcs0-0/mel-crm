import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { DEFAULT_PRICES } from "../src/lib/comercial/catalogo";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.log("[migrate] DATABASE_URL ausente; pulando migrações.");
    return;
  }
  const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  await migrate(drizzle(sql), { migrationsFolder: "./drizzle" });
  await sql`insert into settings (id) values (1) on conflict (id) do nothing`;
  // Tabela de valores inicial (guia interno). Não sobrescreve valores já editados no painel.
  for (const p of DEFAULT_PRICES) {
    await sql`insert into price_items (key, name, category, value_brl, unit, policy, guidance, sort_order)
      values (${p.key}, ${p.name}, ${p.category}, ${p.valueBrl}, ${p.unit}, ${p.policy}, ${p.guidance}, ${p.sortOrder})
      on conflict (key) do nothing`;
  }
  await sql.end();
  console.log("[migrate] banco atualizado.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
