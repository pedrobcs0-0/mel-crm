"use client";

import { useId, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import clsx from "clsx";
import type { ConversationDetail } from "@/lib/data";
import { brl, CATEGORY_LABEL, type ProcedureCategory } from "@/lib/comercial/catalogo";
import { formatDateTime } from "@/lib/format";

type SetDetail = (fn: (d: ConversationDetail) => ConversationDetail) => void;

const TREATMENT: [string, string][] = [
  ["", "Ainda não sabemos"],
  ["sem_plano", "Sem plano de tratamento"],
  ["proposto", "Plano proposto, aguardando"],
  ["aceito", "Tratamento aceito"],
  ["aceito_parcial", "Aceito em parte / por etapas"],
  ["recusado", "Recusado"],
];

export const ATTENDANCE_LABEL: Record<string, string> = { compareceu: "Compareceu", faltou: "Faltou", desmarcou: "Desmarcou" };

const heading = "mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400";

/** Momento em que cada valor foi informado (alimenta as métricas). */
export function PriceMoments({ detail }: { detail: ConversationDetail }) {
  const { conversation, disclosures } = detail;
  return (
    <section>
      <h3 className={heading}>Valores e procedimento</h3>
      <dl className="space-y-1.5 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-zinc-500">Procura</dt>
          <dd className="text-right font-medium">{conversation.procedureInterest ? CATEGORY_LABEL[conversation.procedureInterest as ProcedureCategory] ?? conversation.procedureInterest : "Não identificado"}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-zinc-500">Perguntou valor</dt>
          <dd className="text-right font-medium">{conversation.priceAskedTurn ? `na ${conversation.priceAskedTurn}ª mensagem` : "Não"}</dd>
        </div>
      </dl>
      {disclosures.length > 0 ? (
        <ul className="mt-2 space-y-1.5 text-sm">
          {disclosures.map((d) => (
            <li key={d.id} className="rounded-lg bg-zinc-50 px-2.5 py-1.5">
              <span className="font-medium">
                {detail.priceName[d.itemKey] ?? d.itemKey} · {brl(d.amountBrl)}
              </span>
              <span className="block text-xs text-zinc-500">
                {d.sentBy === "humano" ? "pela equipe" : "pela IA"} após a {d.patientTurn}ª mensagem do paciente
                {d.patientAsked ? " · paciente tinha perguntado" : " · sem o paciente perguntar"}
                {d.needUnderstood === false && " · antes de entender a necessidade"}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-zinc-500">Nenhum valor informado ainda.</p>
      )}
    </section>
  );
}

/** Resultado real do atendimento: tratamento, satisfação e receita recebida. */
export function OutcomePanel({ detail, setDetail }: { detail: ConversationDetail; setDetail: SetDetail }) {
  const { contact, revenue } = detail;
  const [amount, setAmount] = useState("");
  const [desc, setDesc] = useState("");
  const [date, setDate] = useState(() => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Cuiaba" }));
  const [error, setError] = useState<string | null>(null);
  const [proposed, setProposed] = useState(contact.treatmentProposedBrl?.toString() ?? "");
  const uid = useId(); // o painel aparece duas vezes (lateral e gaveta): ids precisam ser únicos

  async function patch(body: Record<string, unknown>) {
    setError(null);
    const res = await fetch(`/api/contacts/${contact.id}/outcome`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) return setError("Não foi possível salvar.");
    setDetail((d) => ({ ...d, contact: { ...d.contact, ...body } }));
  }

  async function addRevenue(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const value = Number(amount.replace(/\./g, "").replace(",", "."));
    if (!(value > 0)) return setError("Informe um valor maior que zero.");
    const res = await fetch(`/api/contacts/${contact.id}/revenue`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ amountBrl: value, description: desc || undefined, receivedOn: date }),
    });
    if (!res.ok) return setError((await res.json().catch(() => ({}))).error ?? "Não foi possível salvar.");
    const { entry } = await res.json();
    setDetail((d) => ({ ...d, revenue: [entry, ...d.revenue] }));
    setAmount("");
    setDesc("");
  }

  async function removeRevenue(id: string) {
    if (!window.confirm("Remover este lançamento de receita?")) return;
    const res = await fetch(`/api/revenue/${id}`, { method: "DELETE" });
    if (res.ok) setDetail((d) => ({ ...d, revenue: d.revenue.filter((r) => r.id !== id) }));
  }

  const total = revenue.reduce((a, r) => a + r.amountBrl, 0);
  const input = "w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 text-base outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10 md:text-sm";

  return (
    <section>
      <h3 className={heading}>Resultado do atendimento</h3>
      <p className="mb-3 text-xs text-zinc-400">Preenchido pela equipe. Alimenta a tela Resultados.</p>
      <label htmlFor={`${uid}-treatment`} className="mb-1 block text-sm text-zinc-500">
        Tratamento
      </label>
      <select id={`${uid}-treatment`} value={contact.treatmentStatus ?? ""} onChange={(e) => patch({ treatmentStatus: e.target.value || null })} className={clsx(input, "bg-white")}>
        {TREATMENT.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      {contact.treatmentStatus && contact.treatmentStatus !== "sem_plano" && (
        <div className="mt-2">
          <label htmlFor={`${uid}-proposed`} className="mb-1 block text-sm text-zinc-500">
            Valor do plano proposto (R$)
          </label>
          <input
            id={`${uid}-proposed`}
            inputMode="decimal"
            value={proposed}
            onChange={(e) => setProposed(e.target.value)}
            onBlur={() => {
              const v = proposed.trim() ? Number(proposed.replace(/\./g, "").replace(",", ".")) : null;
              if (v === null || v >= 0) patch({ treatmentProposedBrl: v });
            }}
            className={input}
          />
        </div>
      )}

      <p className="mb-1 mt-3 text-sm text-zinc-500">Satisfação do paciente</p>
      <div className="flex gap-1" role="radiogroup" aria-label="Satisfação de 1 a 5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            role="radio"
            aria-checked={contact.satisfaction === n}
            onClick={() => patch({ satisfaction: contact.satisfaction === n ? null : n })}
            className={clsx(
              "h-9 flex-1 rounded-lg text-sm font-medium ring-1 transition",
              contact.satisfaction === n ? "bg-teal-700 text-white ring-teal-700" : "text-zinc-600 ring-zinc-200 hover:bg-zinc-50",
            )}
          >
            {n}
          </button>
        ))}
      </div>

      <p className="mb-1 mt-4 text-sm text-zinc-500">
        Receita recebida <span className="font-medium text-zinc-800">{brl(total)}</span>
      </p>
      {revenue.length > 0 && (
        <ul className="mb-2 space-y-1 text-sm">
          {revenue.map((r) => (
            <li key={r.id} className="flex items-center gap-2 rounded-lg bg-zinc-50 px-2.5 py-1.5">
              <span className="font-medium">{brl(r.amountBrl)}</span>
              <span className="min-w-0 flex-1 truncate text-zinc-500">
                {r.receivedOn.split("-").reverse().join("/")}
                {r.description ? ` · ${r.description}` : ""}
              </span>
              <button onClick={() => removeRevenue(r.id)} className="rounded p-1 text-zinc-400 hover:bg-zinc-200 hover:text-red-600" aria-label="Remover lançamento">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={addRevenue} className="grid grid-cols-2 gap-2">
        <input aria-label="Valor recebido (R$)" placeholder="Valor (R$)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={input} />
        <input aria-label="Data do recebimento" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} />
        <input aria-label="Descrição" placeholder="Descrição (opcional)" maxLength={200} value={desc} onChange={(e) => setDesc(e.target.value)} className={clsx(input, "col-span-2")} />
        <button type="submit" className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-300 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50">
          <Plus className="h-4 w-4" /> Lançar receita
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {detail.conversation.createdAt && <p className="mt-3 text-xs text-zinc-400">Atendimento iniciado em {formatDateTime(detail.conversation.createdAt)}</p>}
    </section>
  );
}
