import { ResultsView } from "@/components/results-view";
import { loadFunnelRows } from "@/lib/comercial/metricas";

export const dynamic = "force-dynamic";

export default async function ResultadosPage({ searchParams }: { searchParams: Promise<{ base?: string }> }) {
  const { base } = await searchParams;
  const all = await loadFunnelRows();
  const hasReal = all.some((r) => !r.isTest);
  const lab = base === "lab" || (base !== "real" && !hasReal);
  const rows = all.filter((r) => r.isTest === lab);
  return <ResultsView rows={rows} lab={lab} />;
}
