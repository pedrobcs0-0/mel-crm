import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { bad, parseBody, sameOrigin, UUID_RE } from "@/lib/api";

/** Resultado comercial real do contato, registrado pela equipe. */
const Body = z
  .object({
    treatmentStatus: z.enum(["sem_plano", "proposto", "aceito", "aceito_parcial", "recusado"]).nullable().optional(),
    treatmentProposedBrl: z.number().min(0).max(1_000_000).nullable().optional(),
    satisfaction: z.number().int().min(1).max(5).nullable().optional(),
  })
  .refine((b) => Object.keys(b).length > 0);

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return bad("Origem inválida", 403);
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return bad("Contato não encontrado", 404);
  const body = await parseBody(req, Body);
  if (!body) return bad("Dados inválidos");
  const rows = await db.update(schema.contacts).set(body).where(eq(schema.contacts.id, id)).returning({ id: schema.contacts.id });
  if (!rows.length) return bad("Contato não encontrado", 404);
  return NextResponse.json({ ok: true });
}
