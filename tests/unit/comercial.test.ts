import { describe, expect, it } from "vitest";
import type { PriceItem } from "@/db/schema";
import { effectiveStrategy } from "@/lib/attendant/behavior/strategies";
import { buildPriceSection, checkPrices, DEFAULT_PRICES, extractAmounts } from "@/lib/comercial/catalogo";
import { summarize, type FunnelRow } from "@/lib/comercial/metricas";

// Valores internos fictícios só para o teste (os reais vivem apenas no banco).
const FAKE: Record<string, number> = { restauracao_posterior: 111, clareamento_caseiro: 333, coroa_emax: 4444, botox: 5555, polimento_resinas: 200 };
const items: PriceItem[] = DEFAULT_PRICES.map((p) => ({ ...p, valueBrl: p.valueBrl ?? FAKE[p.key] ?? null, active: true, updatedAt: new Date() }));

describe("tabela de valores", () => {
  it("lê valores em formatos comuns", () => {
    expect(extractAmounts("custa R$ 200, ou R$1.234,00 e 290 reais; R$ 12,5")).toEqual([200, 1234, 290, 12.5]);
  });

  it("só permite valores divulgáveis", () => {
    expect(checkPrices(["A consulta é R$ 200 e a limpeza R$ 290."], items).blocking).toEqual([]);
    expect(checkPrices(["Restauração R$ 111"], items).blocking).toHaveLength(1);
    expect(checkPrices(["Total R$ 490"], items).blocking).toHaveLength(1); // soma
    expect(checkPrices(["Botox R$ 5.555"], items).blocking).toHaveLength(1); // confirmar com a Mel
    expect(checkPrices(["15% de desconto"], items).blocking).toHaveLength(1);
    expect(checkPrices(["R$ 200"], items).disclosed.map((i) => i.key)).toEqual(["primeira_consulta"]); // não confunde com polimento (interno)
  });

  it("item desativado ou com política alterada deixa de ser divulgável", () => {
    const edited = items.map((i) => (i.key === "profilaxia" ? { ...i, policy: "uso_interno" as const } : i));
    expect(checkPrices(["R$ 290"], edited).blocking).toHaveLength(1);
    expect(buildPriceSection(edited)).not.toContain("R$ 290");
  });

  it("prompt traz divulgáveis com valor e internos sem valor", () => {
    const t = buildPriceSection(items);
    expect(t).toContain("Primeira consulta: R$ 200");
    expect(t).toContain("Coroa e.max");
    expect(t).not.toContain("4.444");
    expect(t).not.toContain("333");
  });

  it("valores internos não ficam no código e divulgável sem valor não é citado", () => {
    expect(DEFAULT_PRICES.filter((p) => p.policy === "uso_interno" || p.policy === "confirmar_com_mel").every((p) => p.valueBrl == null)).toBe(true);
    const noValue = items.map((i) => (i.key === "profilaxia" ? { ...i, valueBrl: null } : i));
    expect(buildPriceSection(noValue)).not.toContain("Profilaxia / limpeza: R$");
    expect(checkPrices(["R$ 290"], noValue).blocking).toHaveLength(1);
  });

  it("estratégia experimental nunca vale para contato real", () => {
    expect(effectiveStrategy("A", true)).toBe("A");
    expect(effectiveStrategy("B", false)).toBe("padrao");
  });
});

describe("métricas do funil", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const base: FunnelRow = {
    conversationId: "c",
    contactId: "k",
    isTest: true,
    strategy: "A",
    origin: null,
    originEvidence: "desconhecida",
    procedure: "limpeza",
    createdAt: new Date("2026-12-01T10:00:00Z"),
    patientMessages: 2,
    priceAskedTurn: 1,
    firstPriceTurn: 1,
    firstPriceAt: new Date("2026-12-01T10:01:00Z"),
    priceBeforeNeed: true,
    lastPatientAt: new Date("2026-12-01T10:00:00Z"),
    lastActivityAt: new Date("2026-12-01T10:01:00Z"),
    objections: ["preco"],
    requested: false,
    requestedAfterPrice: false,
    scheduled: false,
    attended: false,
    noShow: false,
    treatmentStatus: null,
    revenueBrl: 0,
    satisfaction: null,
  };

  it("abandono após valor, comparecimento, aceitação e receita por contato", () => {
    const won: FunnelRow = { ...base, conversationId: "d", requested: true, requestedAfterPrice: true, scheduled: true, attended: true, treatmentStatus: "aceito", revenueBrl: 1000, satisfaction: 5, lastPatientAt: new Date("2026-12-01T10:05:00Z") };
    const s = summarize([base, won], now);
    expect(s.valorInformado).toBe(2);
    expect(s.valorNaPrimeiraMensagem).toBe(2);
    expect(s.abandonoAposValor).toBe(1);
    expect(s.semRespostaAposValor).toBe(1);
    expect(s.agendados).toBe(1);
    expect(s.compareceram).toBe(1);
    expect(s.tratamentoAceito).toBe(1);
    expect(s.receitaPorContato).toBe(500);
    expect(s.satisfacaoMedia).toBe(5);
    expect(s.objecoes).toEqual({ preco: 2 });
  });

  it("conversa recente ainda não conta como abandono", () => {
    expect(summarize([base], new Date("2026-12-01T12:00:00Z")).abandonoAposValor).toBe(0);
  });
});
