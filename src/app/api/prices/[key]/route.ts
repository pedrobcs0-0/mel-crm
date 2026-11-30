import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { bad, parseBody, sameOrigin } from "@/lib/api";

const Body = z.object({
  name: z.string().trim().min(2).max(120),
  valueBrl: z.number().min(0).max(1_000_000).nullable(),
  unit: z.string().trim().max(40).nullable(),
  policy: z.enum(["divulgacao_direta", "referencia_autorizada", "uso_interno", "confirmar_com_mel"]),
  guidance: z.string().trim().min(2).max(500),
  active: z.boolean(),
});

/** Edita um item da tabela de valores (vale a partir da próxima resposta da IA). */
export async function PUT(req: Request, ctx: { params: Promise<{ key: string }> }) {
  if (!sameOrigin(req)) return bad("Origem inválida", 403);
  const { key } = await ctx.params;
  if (!/^[a-z0-9_]{2,60}$/.test(key)) return bad("Item não encontrado", 404);
  const body = await parseBody(req, Body);
  if (!body) return bad("Dados inválidos");
  if (body.valueBrl == null && (body.policy === "divulgacao_direta" || body.policy === "referencia_autorizada"))
    return bad("Para divulgar, cadastre o valor.");
  const rows = await db
    .update(schema.priceItems)
    .set({ ...body, unit: body.unit || null, valueBrl: body.valueBrl == null ? null : Math.round(body.valueBrl * 100) / 100, updatedAt: new Date() })
    .where(eq(schema.priceItems.key, key))
    .returning({ key: schema.priceItems.key });
  if (!rows.length) return bad("Item não encontrado", 404);
  return NextResponse.json({ ok: true });
}
