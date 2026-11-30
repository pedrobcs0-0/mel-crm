import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { bad, parseBody, sameOrigin, UUID_RE } from "@/lib/api";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return bad("Origem inválida", 403);
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return bad("Solicitação não encontrada", 404);
  const body = await parseBody(
    req,
    z
      .object({
        status: z.enum(["pendente", "confirmada", "recusada"]).optional(),
        attendance: z.enum(["compareceu", "faltou", "desmarcou"]).nullable().optional(),
      })
      .refine((b) => b.status !== undefined || b.attendance !== undefined),
  );
  if (!body) return bad("Dados inválidos");
  const set: Partial<typeof schema.appointmentRequests.$inferInsert> = {};
  if (body.status) set.status = body.status;
  if (body.attendance !== undefined) set.attendance = body.attendance;
  // Voltar para pendente/descartado apaga o comparecimento (só faz sentido em consulta agendada).
  if (body.status && body.status !== "confirmada") set.attendance = null;
  const rows = await db.update(schema.appointmentRequests).set(set).where(eq(schema.appointmentRequests.id, id)).returning();
  if (!rows.length) return bad("Solicitação não encontrada", 404);
  return NextResponse.json({ ok: true });
}
