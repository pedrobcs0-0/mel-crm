import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { bad, sameOrigin, UUID_RE } from "@/lib/api";

/** Remove um lançamento de receita digitado errado. */
export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return bad("Origem inválida", 403);
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return bad("Lançamento não encontrado", 404);
  const rows = await db.delete(schema.revenueEntries).where(eq(schema.revenueEntries.id, id)).returning({ id: schema.revenueEntries.id });
  if (!rows.length) return bad("Lançamento não encontrado", 404);
  return NextResponse.json({ ok: true });
}
