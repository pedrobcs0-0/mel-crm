import type { PriceItem, PricePolicy } from "@/db/schema";

/**
 * Tabela interna de valores e política de divulgação.
 * Fonte: "Guia de atendimento | Dra. Mel Melo" (valores informados pela profissional em novembro de 2026).
 * Conhecer um valor NÃO autoriza divulgá-lo: só "divulgacao_direta" e "referencia_autorizada" chegam à IA.
 * Valores de uso interno / confirmar com a Mel NÃO ficam no código: são cadastrados em Ajustes > Tabela de valores
 * e vivem só no banco (null = ainda não cadastrado).
 */
export type PriceSeed = Omit<PriceItem, "updatedAt" | "active"> & { active?: boolean };

export const POLICY_LABEL: Record<PricePolicy, { label: string; hint: string }> = {
  divulgacao_direta: { label: "Divulgação direta", hint: "A secretária informa o valor quando perguntarem." },
  referencia_autorizada: { label: "Referência autorizada", hint: "Pode informar como referência, deixando claro que depende da avaliação." },
  uso_interno: { label: "Uso interno", hint: "A secretária virtual não conhece nem informa. Orçamento só após avaliação." },
  confirmar_com_mel: { label: "Confirmar com a Mel", hint: "Nem a referência: a equipe confirma indicação e valor com a Mel antes." },
};

/** Categorias de procedimento usadas nas métricas ("procedimento procurado"). */
export const PROCEDURE_CATEGORIES = [
  "primeira_consulta",
  "limpeza",
  "restauracao",
  "clareamento",
  "protese_coroa",
  "bruxismo",
  "botox",
  "estetica_outros",
  "implante",
  "ortodontia",
  "dor_urgencia",
  "multiplos",
  "outro",
  "indefinido",
] as const;
export type ProcedureCategory = (typeof PROCEDURE_CATEGORIES)[number];

export const CATEGORY_LABEL: Record<ProcedureCategory, string> = {
  primeira_consulta: "Consulta / avaliação",
  limpeza: "Limpeza",
  restauracao: "Restauração",
  clareamento: "Clareamento",
  protese_coroa: "Coroa / pino",
  bruxismo: "Bruxismo",
  botox: "Botox",
  estetica_outros: "Lentes / facetas / estética",
  implante: "Implante",
  ortodontia: "Ortodontia",
  dor_urgencia: "Dor / urgência",
  multiplos: "Vários procedimentos",
  outro: "Outro",
  indefinido: "Não identificado",
};

export const DEFAULT_PRICES: PriceSeed[] = [
  { key: "primeira_consulta", name: "Primeira consulta", category: "primeira_consulta", valueBrl: 200, unit: null, policy: "divulgacao_direta", guidance: "Pode informar o valor e enviar o PDF explicativo.", sortOrder: 10 },
  { key: "profilaxia", name: "Profilaxia / limpeza", category: "limpeza", valueBrl: 290, unit: null, policy: "referencia_autorizada", guidance: "Informar como referência, condicionada à indicação clínica.", sortOrder: 20 },
  { key: "restauracao_posterior", name: "Restauração posterior", category: "restauracao", valueBrl: null, unit: null, policy: "uso_interno", guidance: "Referência interna; orçamento após exame.", sortOrder: 30 },
  { key: "restauracao_anterior", name: "Restauração anterior", category: "restauracao", valueBrl: null, unit: null, policy: "uso_interno", guidance: "Referência interna; orçamento após exame.", sortOrder: 40 },
  { key: "restauracao_posterior_extensa", name: "Restauração posterior extensa", category: "restauracao", valueBrl: null, unit: null, policy: "uso_interno", guidance: "Referência interna; orçamento após exame.", sortOrder: 50 },
  { key: "restauracao_anterior_estetica", name: "Restauração anterior estética maior", category: "restauracao", valueBrl: null, unit: null, policy: "uso_interno", guidance: "Referência interna; orçamento após exame.", sortOrder: 60 },
  { key: "clareamento_caseiro", name: "Clareamento caseiro", category: "clareamento", valueBrl: null, unit: null, policy: "uso_interno", guidance: "Confirmar indicação e planejamento na consulta.", sortOrder: 70 },
  { key: "clareamento_consultorio", name: "Clareamento de consultório", category: "clareamento", valueBrl: null, unit: "por sessão", policy: "uso_interno", guidance: "Quantidade de sessões conforme avaliação.", sortOrder: 80 },
  { key: "coroa_emax", name: "Coroa e.max", category: "protese_coroa", valueBrl: null, unit: null, policy: "uso_interno", guidance: "Orçamento após avaliação e planejamento.", sortOrder: 90 },
  { key: "pino_fibra", name: "Pino de fibra de vidro", category: "protese_coroa", valueBrl: null, unit: null, policy: "uso_interno", guidance: "Referência interna; confirmar indicação e orçamento.", sortOrder: 100 },
  { key: "pino_coroa_emax", name: "Pino de fibra + coroa e.max", category: "protese_coroa", valueBrl: null, unit: null, policy: "uso_interno", guidance: "Referência interna; confirmar indicação e orçamento.", sortOrder: 110 },
  { key: "restauracao_indireta", name: "Restauração indireta", category: "restauracao", valueBrl: null, unit: null, policy: "uso_interno", guidance: "Orçamento após avaliação e planejamento.", sortOrder: 120 },
  { key: "polimento_resinas", name: "Polimento de resinas", category: "restauracao", valueBrl: null, unit: null, policy: "uso_interno", guidance: "Confirmar tipo e extensão do atendimento.", sortOrder: 130 },
  { key: "placa_bruxismo", name: "Placa para bruxismo", category: "bruxismo", valueBrl: null, unit: null, policy: "uso_interno", guidance: "Necessidade e conduta após avaliação.", sortOrder: 140 },
  { key: "botox", name: "Botox", category: "botox", valueBrl: null, unit: null, policy: "confirmar_com_mel", guidance: "Confirmar indicação e valor com a doutora antes de informar.", sortOrder: 150 },
];

export const isDisclosable = (p: PricePolicy) => p === "divulgacao_direta" || p === "referencia_autorizada";

/** Item que a IA pode citar: ativo, divulgável e com valor cadastrado. */
const citable = (i: PriceItem): i is PriceItem & { valueBrl: number } => i.active && isDisclosable(i.policy) && i.valueBrl != null;

export function brl(v: number) {
  return `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

/**
 * Bloco do prompt gerado a partir da tabela. Valores de uso interno ou que dependem da Mel
 * NÃO são enviados ao modelo: a IA só sabe que existem e que dependem de avaliação.
 */
export function buildPriceSection(items: PriceItem[]): string {
  const active = items.filter((i) => i.active);
  const direct = active.filter((i) => citable(i) && i.policy === "divulgacao_direta");
  const ref = active.filter((i) => citable(i) && i.policy === "referencia_autorizada");
  // Divulgável sem valor cadastrado é tratado como "somente após avaliação".
  const internal = active.filter((i) => i.policy === "uso_interno" || (isDisclosable(i.policy) && i.valueBrl == null));
  const confirm = active.filter((i) => i.policy === "confirmar_com_mel");
  const line = (i: PriceItem) => `- ${i.name}: ${brl(i.valueBrl ?? 0)}${i.unit ? ` ${i.unit}` : ""}. ${i.guidance}`;
  const out = ["## Tabela de valores e política de divulgação"];
  if (direct.length) out.push("Valores fixos que você pode informar diretamente quando perguntarem:", ...direct.map(line));
  if (ref.length) out.push("Valores de referência que você pode informar quando perguntarem, sempre deixando claro que dependem da indicação na avaliação:", ...ref.map(line));
  if (internal.length)
    out.push(
      `Procedimentos que a Mel realiza com valor definido somente após avaliação (você não tem valor para informar): ${internal.map((i) => i.name + (i.unit ? ` (${i.unit.replace(/^por /, "cobrado por ")})` : "")).join("; ")}.`,
    );
  if (confirm.length)
    out.push(`Procedimentos que exigem confirmação da Mel antes de falar de indicação ou valor (se pedirem valor, registre pendencia_equipe): ${confirm.map((i) => i.name).join("; ")}.`);
  out.push(
    "Ao informar um valor, escreva no formato R$ 200. Não há promoções, descontos, brindes ou pacotes fixos autorizados. Parcelamento de tratamentos e condições de pagamento diferentes das informadas são definidos pela Mel.",
  );
  return out.join("\n");
}

// ---------- Detecção de valores nas mensagens (proteção e métricas) ----------

/** Extrai valores em reais de um texto: "R$ 200", "R$200,00", "R$ 1.234", "290 reais". */
export function extractAmounts(text: string): number[] {
  const out: number[] = [];
  const re = /R\$\s?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?|(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?\s?(?:mil\s)?reais/gi;
  for (const m of text.matchAll(re)) {
    const int = (m[1] ?? m[3]).replace(/\./g, "");
    const cents = m[2] ?? m[4];
    let v = Number(int) + (cents ? Number(cents.padEnd(2, "0")) / 100 : 0);
    if (/mil\sreais/i.test(m[0])) v *= 1000;
    if (Number.isFinite(v)) out.push(v);
  }
  return out;
}

export interface PriceCheck {
  /** Problemas que impedem o envio (valor não autorizado, percentual). */
  blocking: string[];
  /** Itens divulgáveis reconhecidos nas mensagens. */
  disclosed: (PriceItem & { valueBrl: number })[];
}

/** Verifica se as mensagens só contêm valores autorizados para divulgação. */
export function checkPrices(messages: string[], items: PriceItem[]): PriceCheck {
  const allowed = items.filter(citable);
  const blocking: string[] = [];
  const disclosed: (PriceItem & { valueBrl: number })[] = [];
  for (const text of messages) {
    for (const v of extractAmounts(text)) {
      const item = allowed.find((i) => Math.abs(i.valueBrl - v) < 0.005);
      if (!item) blocking.push(`o valor ${brl(v)} não está autorizado para divulgação (só valores da tabela marcados como divulgáveis, sem somas, estimativas ou multiplicações)`);
      else if (!disclosed.includes(item)) disclosed.push(item);
    }
    if (/\d+\s?%/.test(text)) blocking.push("percentuais (descontos, condições) não são autorizados");
  }
  return { blocking: [...new Set(blocking)], disclosed };
}
