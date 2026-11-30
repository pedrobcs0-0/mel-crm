import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { bad, parseBody, sameOrigin, UUID_RE } from "@/lib/api";

/** Lança receita efetivamente recebida do paciente. */
const Body = z.object({
  amountBrl: z.number().positive().max(1_000_000),
  description: z.string().trim().max(200).optional(),
  receivedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return bad("Origem inválida", 403);
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return bad("Contato não encontrado", 404);
  const body = await parseBody(req, Body);
  if (!body) return bad("Informe valor e data.");
  const [c] = await db.select({ id: schema.contacts.id }).from(schema.contacts).where(eq(schema.contacts.id, id));
  if (!c) return bad("Contato não encontrado", 404);
  const [row] = await db
    .insert(schema.revenueEntries)
    .values({ contactId: id, amountBrl: Math.round(body.amountBrl * 100) / 100, description: body.description || null, receivedOn: body.receivedOn })
    .returning();
  return NextResponse.json({ entry: row });
}
