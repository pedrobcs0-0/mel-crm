import type { AppointmentRequest, Contact, CrmEvent, PriceDisclosure, PriceItem, SalesStrategy } from "@/db/schema";
import { brl, buildPriceSection } from "../comercial/catalogo";
import { ORIGIN_LABEL } from "../format";
import { OUTPUT_CONTRACT, PROTECTED_RULES } from "./behavior/protected";
import type { SectionContent } from "./behavior/sections";
import { strategyOverlay } from "./behavior/strategies";

/**
 * Parte estática do prompt (identidade, comunicação, estratégia, base, regras).
 * Fica no início e igual entre turnos para aproveitar o cache de prompt da OpenAI.
 */
export function buildSystemPrompt(
  sections: Pick<SectionContent, "key" | "title" | "content">[],
  prices: PriceItem[] = [],
  strategy: SalesStrategy = "padrao",
): string {
  const body = sections.map((s) => `## ${s.title}\n${s.content.trim()}`).join("\n\n");
  const overlay = strategyOverlay(strategy);
  return `Você atende pacientes pelo WhatsApp em nome do consultório odontológico da Dra. Mel.

${PROTECTED_RULES}

${body}

${buildPriceSection(prices)}
${overlay ? `\n${overlay}\n` : ""}
${OUTPUT_CONTRACT}`;
}

/** Parte dinâmica: o que já sabemos do contato e o momento atual. Vai no fim, logo antes da resposta. */
export function buildContextMessage(input: {
  contact: Contact;
  requests: AppointmentRequest[];
  events: CrmEvent[];
  isFirstReply: boolean;
  disclosures?: PriceDisclosure[];
  prices?: PriceItem[];
  now?: Date;
}): string {
  const now = input.now ?? new Date();
  const when = now.toLocaleString("pt-BR", {
    timeZone: "America/Cuiaba",
    weekday: "long",
    day: "2-digit",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
  const c = input.contact;
  const lines = [
    `Agora: ${when} (horário de Cuiabá).`,
    input.isFirstReply ? "Esta é a sua primeira resposta nesta conversa." : "Você já se apresentou nesta conversa; não se apresente de novo.",
    `Nome do contato: ${c.name ? `${c.name} (pode ser só o nome do perfil do WhatsApp)` : "desconhecido"}.`,
    `Origem: ${c.origin ? `${ORIGIN_LABEL[c.origin] ?? c.origin} (${c.originEvidence})` : "desconhecida"}.${c.originEvidence === "confirmada" ? " Já sabemos a origem: não pergunte como conheceu o consultório." : ""}`,
    `Memória do que já sabemos: ${c.summary ?? "nada ainda."}`,
  ];
  const open = input.requests.filter((r) => r.status === "pendente");
  if (open.length)
    lines.push(
      `Solicitações de agendamento já registradas e aguardando a equipe: ${open.map((r) => `${r.procedure} (${r.preferredPeriod})`).join("; ")}. Não registre de novo a mesma solicitação.`,
    );
  const disclosed = input.disclosures ?? [];
  const nameOf = (k: string) => input.prices?.find((p) => p.key === k)?.name ?? k;
  if (disclosed.length)
    lines.push(`Valores já informados nesta conversa (não repita sem necessidade): ${disclosed.map((d) => `${nameOf(d.itemKey)} ${brl(d.amountBrl)}`).join("; ")}.`);
  if (!disclosed.some((d) => d.itemKey === "primeira_consulta"))
    lines.push(
      "O valor da primeira consulta ainda não foi informado. Não o mencione por iniciativa própria; informe quando a pessoa perguntar ou na resposta em que registrar o pedido de primeira consulta (em urgência, só se perguntarem).",
    );
  if (input.events.length)
    lines.push(`Registros comerciais anteriores: ${input.events.map((e) => `${e.type} ${e.category ?? ""}: ${e.description}`).join("; ")}.`);
  return `Contexto interno (não mencionar ao paciente):\n${lines.map((l) => `- ${l}`).join("\n")}\n\nAnalise a última mensagem do paciente no contexto da conversa e responda.`;
}
