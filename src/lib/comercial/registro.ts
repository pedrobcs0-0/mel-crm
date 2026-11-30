import { and, count, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { PriceItem, SalesStrategy } from "@/db/schema";
import { checkPrices } from "./catalogo";

/** Quantas mensagens o paciente já mandou nesta conversa (1 = primeira). */
export async function patientTurnCount(conversationId: string): Promise<number> {
  const [r] = await db
    .select({ n: count() })
    .from(schema.messages)
    .where(and(eq(schema.messages.conversationId, conversationId), eq(schema.messages.sender, "paciente")));
  return Number(r?.n ?? 0);
}

/**
 * Registra o momento em que valores divulgáveis foram informados ao paciente (só a primeira vez de cada item).
 * Serve para as métricas: em que mensagem o preço apareceu, se foi pedido, se a necessidade já era conhecida.
 */
export async function recordDisclosures(input: {
  conversationId: string;
  messageId: string;
  text: string;
  sentBy: "ia" | "humano";
  items: PriceItem[];
  strategy: SalesStrategy;
  patientTurn: number;
  patientAsked: boolean;
  needUnderstood: boolean | null;
  stage: string | null;
  alreadyDisclosed: Set<string>;
}): Promise<string[]> {
  const { disclosed } = checkPrices([input.text], input.items);
  const fresh = disclosed.filter((i) => !input.alreadyDisclosed.has(i.key));
  if (!fresh.length) return [];
  await db.insert(schema.priceDisclosures).values(
    fresh.map((i) => ({
      conversationId: input.conversationId,
      messageId: input.messageId,
      itemKey: i.key,
      amountBrl: i.valueBrl,
      patientTurn: input.patientTurn,
      patientAsked: input.patientAsked,
      needUnderstood: input.needUnderstood,
      stage: input.stage,
      strategy: input.strategy,
      sentBy: input.sentBy,
    })),
  );
  for (const i of fresh) input.alreadyDisclosed.add(i.key);
  return fresh.map((i) => i.name);
}
