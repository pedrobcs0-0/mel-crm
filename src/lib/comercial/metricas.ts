import { eq, sql as dsql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { SalesStrategy } from "@/db/schema";

/** Uma linha por conversa (atendimento), com o funil completo até a receita. */
export interface FunnelRow {
  conversationId: string;
  contactId: string;
  isTest: boolean;
  strategy: SalesStrategy;
  origin: string | null;
  originEvidence: string;
  procedure: string | null;
  createdAt: Date;
  patientMessages: number;
  priceAskedTurn: number | null;
  firstPriceTurn: number | null;
  firstPriceAt: Date | null;
  priceBeforeNeed: boolean;
  lastPatientAt: Date | null;
  lastActivityAt: Date;
  objections: string[];
  requested: boolean;
  requestedAfterPrice: boolean;
  scheduled: boolean;
  attended: boolean;
  noShow: boolean;
  treatmentStatus: string | null;
  revenueBrl: number;
  satisfaction: number | null;
}

export async function loadFunnelRows(filter: { isTest?: boolean } = {}): Promise<FunnelRow[]> {
  const base = db
    .select({ conversation: schema.conversations, contact: schema.contacts })
    .from(schema.conversations)
    .innerJoin(schema.contacts, eq(schema.contacts.id, schema.conversations.contactId));
  const convs = await (filter.isTest === undefined ? base : base.where(eq(schema.contacts.isTest, filter.isTest)));
  if (!convs.length) return [];

  const [patientStats, disclosures, requests, events, revenue] = await Promise.all([
    db
      .select({ conversationId: schema.messages.conversationId, n: dsql<number>`count(*)::int`, last: dsql<Date>`max(${schema.messages.createdAt})` })
      .from(schema.messages)
      .where(eq(schema.messages.sender, "paciente"))
      .groupBy(schema.messages.conversationId),
    db.select().from(schema.priceDisclosures),
    db.select().from(schema.appointmentRequests),
    db.select().from(schema.crmEvents).where(eq(schema.crmEvents.type, "objecao")),
    db
      .select({ contactId: schema.revenueEntries.contactId, total: dsql<number>`sum(${schema.revenueEntries.amountBrl})::float` })
      .from(schema.revenueEntries)
      .groupBy(schema.revenueEntries.contactId),
  ]);
  const stats = new Map(patientStats.map((p) => [p.conversationId, p]));
  const rev = new Map(revenue.map((r) => [r.contactId, Number(r.total)]));

  return convs.map(({ conversation: c, contact: k }) => {
    const ds = disclosures.filter((d) => d.conversationId === c.id).sort((a, b) => +a.createdAt - +b.createdAt);
    const rs = requests.filter((r) => r.conversationId === c.id);
    const first = ds[0];
    const st = stats.get(c.id);
    return {
      conversationId: c.id,
      contactId: k.id,
      isTest: k.isTest,
      strategy: k.isTest ? c.strategy : "padrao",
      origin: k.origin,
      originEvidence: k.originEvidence,
      procedure: c.procedureInterest,
      createdAt: c.createdAt,
      patientMessages: st?.n ?? 0,
      priceAskedTurn: c.priceAskedTurn,
      firstPriceTurn: first?.patientTurn ?? null,
      firstPriceAt: first?.createdAt ?? null,
      priceBeforeNeed: ds.some((d) => d.needUnderstood === false && d.itemKey !== "primeira_consulta"),
      lastPatientAt: st?.last ? new Date(st.last) : null,
      lastActivityAt: c.lastMessageAt,
      objections: [...new Set(events.filter((e) => e.conversationId === c.id).map((e) => e.category ?? "outro"))],
      requested: rs.length > 0,
      requestedAfterPrice: !!first && rs.some((r) => +r.createdAt >= +first.createdAt - 1000),
      scheduled: rs.some((r) => r.status === "confirmada"),
      attended: rs.some((r) => r.attendance === "compareceu"),
      noShow: rs.some((r) => r.attendance === "faltou"),
      treatmentStatus: k.treatmentStatus,
      revenueBrl: rev.get(k.id) ?? 0,
      satisfaction: k.satisfaction,
    };
  });
}

export interface FunnelSummary {
  contatos: number;
  pediramValor: number;
  valorInformado: number;
  valorNaPrimeiraMensagem: number;
  valorAntesDaNecessidade: number;
  abandonoAposValor: number;
  semRespostaAposValor: number;
  comObjecao: number;
  objecoes: Record<string, number>;
  solicitaram: number;
  agendados: number;
  compareceram: number;
  faltaram: number;
  tratamentoProposto: number;
  tratamentoAceito: number;
  receitaTotal: number;
  receitaPorContato: number;
  satisfacaoMedia: number | null;
  satisfacaoN: number;
}

/**
 * Agrega o funil. "Abandono após valor": recebeu um valor e não pediu agendamento depois,
 * com a conversa parada há pelo menos `idleHours`. "Sem resposta": não escreveu mais nada depois do valor.
 */
export function summarize(rows: FunnelRow[], now = new Date(), idleHours = 24): FunnelSummary {
  const idle = (r: FunnelRow) => +now - +r.lastActivityAt >= idleHours * 3_600_000;
  const priced = rows.filter((r) => r.firstPriceAt);
  const objecoes: Record<string, number> = {};
  for (const r of rows) for (const o of r.objections) objecoes[o] = (objecoes[o] ?? 0) + 1;
  const sat = rows.filter((r) => r.satisfaction != null);
  const receitaTotal = rows.reduce((a, r) => a + r.revenueBrl, 0);
  return {
    contatos: rows.length,
    pediramValor: rows.filter((r) => r.priceAskedTurn != null).length,
    valorInformado: priced.length,
    valorNaPrimeiraMensagem: priced.filter((r) => r.firstPriceTurn === 1).length,
    valorAntesDaNecessidade: rows.filter((r) => r.priceBeforeNeed).length,
    abandonoAposValor: priced.filter((r) => !r.requestedAfterPrice && idle(r)).length,
    semRespostaAposValor: priced.filter((r) => (!r.lastPatientAt || +r.lastPatientAt <= +r.firstPriceAt!) && idle(r)).length,
    comObjecao: rows.filter((r) => r.objections.length).length,
    objecoes,
    solicitaram: rows.filter((r) => r.requested).length,
    agendados: rows.filter((r) => r.scheduled).length,
    compareceram: rows.filter((r) => r.attended).length,
    faltaram: rows.filter((r) => r.noShow).length,
    tratamentoProposto: rows.filter((r) => r.treatmentStatus && r.treatmentStatus !== "sem_plano").length,
    tratamentoAceito: rows.filter((r) => r.treatmentStatus === "aceito" || r.treatmentStatus === "aceito_parcial").length,
    receitaTotal,
    receitaPorContato: rows.length ? receitaTotal / rows.length : 0,
    satisfacaoMedia: sat.length ? sat.reduce((a, r) => a + r.satisfaction!, 0) / sat.length : null,
    satisfacaoN: sat.length,
  };
}

export function groupBy(rows: FunnelRow[], key: (r: FunnelRow) => string): { key: string; rows: FunnelRow[] }[] {
  const m = new Map<string, FunnelRow[]>();
  for (const r of rows) m.set(key(r), [...(m.get(key(r)) ?? []), r]);
  return [...m.entries()].map(([k, rs]) => ({ key: k, rows: rs })).sort((a, b) => b.rows.length - a.rows.length);
}
