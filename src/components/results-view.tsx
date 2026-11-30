import Link from "next/link";
import clsx from "clsx";
import { STRATEGY_LABEL } from "@/lib/attendant/behavior/strategies";
import { brl, CATEGORY_LABEL, type ProcedureCategory } from "@/lib/comercial/catalogo";
import { groupBy, summarize, type FunnelRow, type FunnelSummary } from "@/lib/comercial/metricas";
import { ORIGIN_LABEL } from "@/lib/format";
import type { SalesStrategy } from "@/db/schema";

const OBJECTION_LABEL: Record<string, string> = {
  preco: "Preço",
  pesquisando_outros: "Pesquisando outros lugares",
  medo: "Medo",
  tempo: "Tempo",
  distancia: "Distância",
  decisao_compartilhada: "Decide com outra pessoa",
  confianca: "Confiança",
  outro: "Outro",
};

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "–");

type Metric = { label: string; hint?: string; value: (s: FunnelSummary) => string; sub?: (s: FunnelSummary) => string };

const FUNNEL: Metric[] = [
  { label: "Contatos", value: (s) => String(s.contatos) },
  { label: "Perguntaram valor", value: (s) => String(s.pediramValor), sub: (s) => pct(s.pediramValor, s.contatos) },
  { label: "Receberam algum valor", value: (s) => String(s.valorInformado), sub: (s) => pct(s.valorInformado, s.contatos) },
  { label: "Valor já na 1ª resposta", hint: "Valor informado logo após a primeira mensagem do paciente", value: (s) => String(s.valorNaPrimeiraMensagem), sub: (s) => pct(s.valorNaPrimeiraMensagem, s.valorInformado) },
  { label: "Valor antes de entender a necessidade", hint: "Referência de procedimento informada antes de a IA entender o caso (não conta a consulta)", value: (s) => String(s.valorAntesDaNecessidade), sub: (s) => pct(s.valorAntesDaNecessidade, s.contatos) },
  { label: "Abandono após valor", hint: "Recebeu valor, não pediu agendamento e a conversa parou há 24 h ou mais", value: (s) => String(s.abandonoAposValor), sub: (s) => pct(s.abandonoAposValor, s.valorInformado) },
  { label: "Sem resposta após valor", hint: "Não escreveu mais nada depois do valor (24 h ou mais)", value: (s) => String(s.semRespostaAposValor), sub: (s) => pct(s.semRespostaAposValor, s.valorInformado) },
  { label: "Declararam objeção", value: (s) => String(s.comObjecao), sub: (s) => pct(s.comObjecao, s.contatos) },
  { label: "Pediram agendamento", value: (s) => String(s.solicitaram), sub: (s) => pct(s.solicitaram, s.contatos) },
  { label: "Agendados", hint: "Equipe marcou como agendado", value: (s) => String(s.agendados), sub: (s) => pct(s.agendados, s.contatos) },
  { label: "Compareceram", value: (s) => String(s.compareceram), sub: (s) => `${pct(s.compareceram, s.agendados)} dos agendados` },
  { label: "Faltaram", value: (s) => String(s.faltaram), sub: (s) => `${pct(s.faltaram, s.agendados)} dos agendados` },
  { label: "Tratamento proposto", value: (s) => String(s.tratamentoProposto), sub: (s) => pct(s.tratamentoProposto, s.contatos) },
  { label: "Tratamento aceito", hint: "Inclui aceito em parte / por etapas", value: (s) => String(s.tratamentoAceito), sub: (s) => `${pct(s.tratamentoAceito, s.tratamentoProposto)} dos propostos` },
  { label: "Receita recebida", value: (s) => brl(s.receitaTotal) },
  { label: "Receita por contato", value: (s) => brl(Math.round(s.receitaPorContato)) },
  { label: "Satisfação média (1 a 5)", value: (s) => (s.satisfacaoMedia == null ? "–" : s.satisfacaoMedia.toFixed(1)), sub: (s) => (s.satisfacaoN ? `${s.satisfacaoN} avaliações` : "") },
];

export function ResultsView({ rows, lab }: { rows: FunnelRow[]; lab: boolean }) {
  const total = summarize(rows);
  const byStrategy = lab
    ? (["padrao", "A", "B"] as SalesStrategy[]).map((k) => ({ key: k, rows: rows.filter((r) => r.strategy === k) })).filter((g) => g.rows.length)
    : [];
  const small = byStrategy.some((g) => g.rows.length < 30);

  return (
    <main className="h-full overflow-y-auto pb-24 md:pb-8">
      <div className="mx-auto max-w-5xl px-4 pt-[max(1.25rem,env(safe-area-inset-top))] md:px-8 md:pt-8">
        <h1 className="text-xl font-semibold">Resultados comerciais</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Do primeiro contato à receita. Comparecimento, tratamento, satisfação e receita são registrados pela equipe no painel de cada conversa.
        </p>
        <div className="mt-5 inline-flex rounded-full bg-zinc-100 p-0.5 text-sm font-medium">
          <Link href="/resultados?base=real" className={clsx("rounded-full px-3.5 py-1.5", !lab ? "bg-white shadow-sm" : "text-zinc-500")}>
            Pacientes reais
          </Link>
          <Link href="/resultados?base=lab" className={clsx("rounded-full px-3.5 py-1.5", lab ? "bg-white shadow-sm" : "text-zinc-500")}>
            Laboratório
          </Link>
        </div>

        {rows.length === 0 ? (
          <p className="mt-8 rounded-2xl bg-white p-6 text-center text-sm text-zinc-500 shadow-sm ring-1 ring-zinc-200">
            {lab ? "Nenhuma conversa de laboratório ainda." : "Ainda não há pacientes reais. Por enquanto, todos os contatos são do laboratório."}
          </p>
        ) : (
          <>
            <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-6">
              <Kpi label="Contatos" value={String(total.contatos)} />
              <Kpi label="Agendados" value={pct(total.agendados, total.contatos)} sub={`${total.agendados}`} />
              <Kpi label="Compareceram" value={pct(total.compareceram, total.agendados)} sub="dos agendados" />
              <Kpi label="Tratamento aceito" value={pct(total.tratamentoAceito, total.tratamentoProposto)} sub="dos propostos" />
              <Kpi label="Receita por contato" value={brl(Math.round(total.receitaPorContato))} />
              <Kpi label="Satisfação" value={total.satisfacaoMedia == null ? "–" : total.satisfacaoMedia.toFixed(1)} sub={total.satisfacaoN ? `${total.satisfacaoN} aval.` : "sem dados"} />
            </div>

            {lab && byStrategy.length > 0 && (
              <section className="mt-6">
                <h2 className="font-semibold">Comparação de estratégias (laboratório)</h2>
                <p className="mt-1 text-sm text-zinc-500">
                  Mesmo modelo e mesmas instruções; muda só o momento de informar a referência de valor. Uma estratégia não é melhor só por gerar mais agendamentos:
                  compare comparecimento, aceitação de tratamento, satisfação e receita por contato.
                  {small && " Com menos de 30 conversas por estratégia, as diferenças ainda podem ser acaso."}
                </p>
                <MetricTable groups={byStrategy.map((g) => ({ label: STRATEGY_LABEL[g.key].label, rows: g.rows }))} metrics={FUNNEL} />
              </section>
            )}

            {!lab && (
              <section className="mt-6">
                <h2 className="font-semibold">Funil</h2>
                <MetricTable groups={[{ label: "Total", rows }]} metrics={FUNNEL} />
              </section>
            )}

            <Breakdown title="Por origem do contato" groups={groupBy(rows, (r) => (r.origin ? `${ORIGIN_LABEL[r.origin] ?? r.origin} (${r.originEvidence})` : "Desconhecida"))} />
            <Breakdown title="Por procedimento procurado" groups={groupBy(rows, (r) => CATEGORY_LABEL[(r.procedure ?? "indefinido") as ProcedureCategory] ?? r.procedure ?? "Não identificado")} />

            <section className="mt-6">
              <h2 className="font-semibold">Objeções declaradas</h2>
              {Object.keys(total.objecoes).length === 0 ? (
                <p className="mt-2 text-sm text-zinc-500">Nenhuma objeção registrada.</p>
              ) : (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {Object.entries(total.objecoes)
                    .sort((a, b) => b[1] - a[1])
                    .map(([k, n]) => (
                      <li key={k} className="rounded-full bg-amber-50 px-3 py-1 text-sm text-amber-900 ring-1 ring-amber-200">
                        {OBJECTION_LABEL[k] ?? k}: <b>{n}</b>
                      </li>
                    ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-zinc-200">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums">{value}</p>
      {sub && <p className="text-xs text-zinc-400">{sub}</p>}
    </div>
  );
}

function MetricTable({ groups, metrics }: { groups: { label: string; rows: FunnelRow[] }[]; metrics: Metric[] }) {
  const sums = groups.map((g) => summarize(g.rows));
  return (
    <div className="mt-3 overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-zinc-200">
      <table className="w-full min-w-[420px] text-sm">
        <thead>
          <tr className="border-b border-zinc-100 text-left text-xs text-zinc-500">
            <th className="px-4 py-2.5 font-medium">Indicador</th>
            {groups.map((g) => (
              <th key={g.label} className="px-4 py-2.5 text-right font-medium">
                {g.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {metrics.map((m) => (
            <tr key={m.label} className="border-b border-zinc-50 last:border-0">
              <td className="px-4 py-2 text-zinc-700" title={m.hint}>
                {m.label}
                {m.hint && <span className="block text-[11px] text-zinc-400">{m.hint}</span>}
              </td>
              {sums.map((s, i) => (
                <td key={i} className="px-4 py-2 text-right tabular-nums">
                  <span className="font-medium">{m.value(s)}</span>
                  {m.sub && m.sub(s) && <span className="block text-[11px] text-zinc-400">{m.sub(s)}</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Breakdown({ title, groups }: { title: string; groups: { key: string; rows: FunnelRow[] }[] }) {
  return (
    <section className="mt-6">
      <h2 className="font-semibold">{title}</h2>
      <div className="mt-3 overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-zinc-200">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-zinc-100 text-left text-xs text-zinc-500">
              <th className="px-4 py-2.5 font-medium"></th>
              <th className="px-3 py-2.5 text-right font-medium">Contatos</th>
              <th className="px-3 py-2.5 text-right font-medium">Abandono após valor</th>
              <th className="px-3 py-2.5 text-right font-medium">Agendados</th>
              <th className="px-3 py-2.5 text-right font-medium">Compareceram</th>
              <th className="px-3 py-2.5 text-right font-medium">Aceitaram</th>
              <th className="px-3 py-2.5 text-right font-medium">Receita/contato</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => {
              const s = summarize(g.rows);
              return (
                <tr key={g.key} className="border-b border-zinc-50 last:border-0">
                  <td className="px-4 py-2 text-zinc-700">{g.key}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{s.contatos}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{pct(s.abandonoAposValor, s.valorInformado)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{pct(s.agendados, s.contatos)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{pct(s.compareceram, s.agendados)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{pct(s.tratamentoAceito, s.tratamentoProposto)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{brl(Math.round(s.receitaPorContato))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
