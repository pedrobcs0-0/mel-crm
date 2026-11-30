"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff, Lock, ShieldQuestion } from "lucide-react";
import clsx from "clsx";
import type { PriceItem, PricePolicy } from "@/db/schema";
import { brl, isDisclosable, POLICY_LABEL } from "@/lib/comercial/catalogo";

const POLICY_STYLE: Record<PricePolicy, string> = {
  divulgacao_direta: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  referencia_autorizada: "bg-sky-50 text-sky-700 ring-sky-200",
  uso_interno: "bg-zinc-100 text-zinc-600 ring-zinc-200",
  confirmar_com_mel: "bg-amber-50 text-amber-700 ring-amber-200",
};

export function PriceTable({ items }: { items: PriceItem[] }) {
  return (
    <div className="mt-5 space-y-4">
      <div className="rounded-2xl bg-white p-4 text-sm text-zinc-600 shadow-sm ring-1 ring-zinc-200">
        <p>
          Fonte: guia interno da secretaria (novembro de 2026). Os valores internos não ficam no código do sistema: cadastre-os aqui uma vez (toque no item, preencha o valor e salve). <b className="font-medium text-zinc-800">Conhecer um valor não autoriza divulgá-lo:</b> só os itens
          com divulgação direta ou referência autorizada chegam à secretária virtual. Os de uso interno ou que dependem da Mel ela nem conhece, e qualquer resposta com valor fora
          da lista é bloqueada antes de ser enviada.
        </p>
        <ul className="mt-3 grid gap-1.5 md:grid-cols-2">
          {(Object.keys(POLICY_LABEL) as PricePolicy[]).map((p) => (
            <li key={p} className="flex items-start gap-2">
              <span className={clsx("mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1", POLICY_STYLE[p])}>{POLICY_LABEL[p].label}</span>
              <span className="text-xs text-zinc-500">{POLICY_LABEL[p].hint}</span>
            </li>
          ))}
        </ul>
      </div>
      <ul className="space-y-3">
        {items.map((i) => (
          <PriceRow key={i.key} item={i} />
        ))}
      </ul>
    </div>
  );
}

function PriceRow({ item }: { item: PriceItem }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: item.name, value: item.valueBrl == null ? "" : String(item.valueBrl).replace(".", ","), unit: item.unit ?? "", policy: item.policy, guidance: item.guidance, active: item.active });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const Icon = !item.active ? EyeOff : isDisclosable(item.policy) ? Eye : item.policy === "uso_interno" ? Lock : ShieldQuestion;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const res = await fetch(`/api/prices/${item.key}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: form.name, valueBrl: form.value.trim() ? Number(form.value.replace(/\./g, "").replace(",", ".")) : null, unit: form.unit || null, policy: form.policy, guidance: form.guidance, active: form.active }),
    });
    setSaving(false);
    setMsg(res.ok ? { ok: true, text: "Salvo. Vale a partir da próxima resposta." } : { ok: false, text: (await res.json().catch(() => ({}))).error ?? "Não foi possível salvar." });
    if (res.ok) router.refresh();
  }

  const input = "w-full rounded-lg border border-zinc-300 px-2.5 py-2 text-base outline-none focus:border-teal-600 focus:ring-4 focus:ring-teal-600/10 md:text-sm";
  return (
    <li className={clsx("rounded-2xl bg-white shadow-sm ring-1 ring-zinc-200", !item.active && "opacity-60")}>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 p-4 text-left">
        <Icon className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-medium">{item.name}</p>
          <p className="truncate text-xs text-zinc-500">{item.guidance}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-semibold tabular-nums">
            {item.valueBrl == null ? <span className="text-sm font-medium text-amber-700">Valor a cadastrar</span> : brl(item.valueBrl)}
            {item.unit && item.valueBrl != null && <span className="text-xs font-normal text-zinc-500"> {item.unit}</span>}
          </p>
          <span className={clsx("rounded-full px-2 py-0.5 text-[11px] font-medium ring-1", POLICY_STYLE[item.policy])}>{POLICY_LABEL[item.policy].label}</span>
        </div>
      </button>
      {open && (
        <form onSubmit={save} className="grid gap-3 border-t border-zinc-100 p-4 md:grid-cols-2">
          <label className="text-sm text-zinc-600">
            Procedimento
            <input className={clsx(input, "mt-1")} value={form.name} maxLength={120} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-sm text-zinc-600">
              Valor (R$)
              <input className={clsx(input, "mt-1")} inputMode="decimal" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
            </label>
            <label className="text-sm text-zinc-600">
              Unidade
              <input className={clsx(input, "mt-1")} placeholder="ex.: por sessão" maxLength={40} value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
            </label>
          </div>
          <label className="text-sm text-zinc-600">
            Política de divulgação
            <select className={clsx(input, "mt-1 bg-white")} value={form.policy} onChange={(e) => setForm({ ...form, policy: e.target.value as PricePolicy })}>
              {(Object.keys(POLICY_LABEL) as PricePolicy[]).map((p) => (
                <option key={p} value={p}>
                  {POLICY_LABEL[p].label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-zinc-600">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="h-4 w-4 accent-teal-700" />
            Procedimento ativo (a Mel realiza)
          </label>
          <label className="text-sm text-zinc-600 md:col-span-2">
            Como orientar
            <textarea className={clsx(input, "mt-1")} rows={2} maxLength={500} value={form.guidance} onChange={(e) => setForm({ ...form, guidance: e.target.value })} />
          </label>
          <div className="flex flex-wrap items-center gap-3 md:col-span-2">
            <button type="submit" disabled={saving} className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-40">
              Salvar
            </button>
            {msg && <span className={clsx("text-sm", msg.ok ? "text-teal-700" : "text-red-600")}>{msg.text}</span>}
          </div>
        </form>
      )}
    </li>
  );
}
