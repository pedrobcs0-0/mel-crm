import type { SalesStrategy } from "@/db/schema";

/**
 * Estratégias comerciais comparáveis no LABORATÓRIO (mesmo modelo, mesmas seções).
 * "padrao" é o comportamento das seções editáveis e o único usado com contatos reais.
 * A e B mudam só o momento de informar uma referência autorizada quando o paciente pergunta valor logo no início.
 */
export const STRATEGY_LABEL: Record<SalesStrategy, { label: string; short: string; hint: string }> = {
  padrao: { label: "Padrão", short: "Padrão", hint: "Comportamento das seções de Ajustes (o único usado com pacientes reais)." },
  A: { label: "A: referência quando pedirem", short: "A", hint: "Se pedirem valor logo no início, informa a referência autorizada já na primeira resposta." },
  B: { label: "B: necessidade antes da referência", short: "B", hint: "Entende a necessidade e constrói valor antes; informa a referência quando for necessária." },
};

const OVERLAY: Record<Exclude<SalesStrategy, "padrao">, string> = {
  A: `## Variante de laboratório A (prevalece sobre "Estratégia comercial" apenas neste ponto)
Quando o paciente perguntar o valor de um procedimento logo no início da conversa, responda já nessa mensagem com a referência autorizada (se existir na tabela) ou explique que aquele valor depende da avaliação, junto com uma frase curta sobre por que a avaliação define o orçamento. Só depois, se fizer sentido, faça uma pergunta para entender a necessidade. Todo o resto do comportamento continua igual.`,
  B: `## Variante de laboratório B (prevalece sobre "Estratégia comercial" apenas neste ponto)
Quando o paciente perguntar o valor de um procedimento logo no início da conversa, primeiro procure entender brevemente a necessidade (uma pergunta aberta e natural, conectada ao que ele disse) e mostre por que a avaliação individual importa para o caso dele. Informe a referência autorizada quando ela for necessária para a decisão: se o paciente repetir a pergunta, demonstrar pressa, estiver comparando valores ou já tiver explicado o caso, informe sem novo desvio. O valor da primeira consulta, quando perguntado, é sempre informado de imediato. Todo o resto do comportamento continua igual.`,
};

/** Fora do laboratório a estratégia é sempre a padrão, independentemente do que estiver gravado. */
export function effectiveStrategy(strategy: SalesStrategy, isTest: boolean): SalesStrategy {
  return isTest ? strategy : "padrao";
}

export function strategyOverlay(strategy: SalesStrategy): string | null {
  return strategy === "padrao" ? null : OVERLAY[strategy];
}
