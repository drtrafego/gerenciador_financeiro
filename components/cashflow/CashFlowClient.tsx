"use client";

import { useMemo, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Plus, FileText, RefreshCw, Search } from "lucide-react";
import { formatCurrency, convertAmount } from "@/lib/currency/format";
import MetricCard from "@/components/dashboard/MetricCard";
import TransactionModal from "@/components/cashflow/TransactionModal";
import PaymentButton from "@/components/cashflow/PaymentButton";
import PeriodBar from "@/components/shared/PeriodBar";
import { useValuesVisibility } from "@/lib/contexts/ValuesVisibilityContext";
import type { Currency } from "@/lib/currency/format";

type ContractIncome = {
  id: string;
  type: "income";
  category: string;
  description: string;
  amount: string;
  currency: string;
  date: string;
  isContract: true;
  contractId: string;
  dueDate: string;
  clientName: string | null;
  confirmed: boolean;
};

type AnyTransaction = {
  id: string;
  type: string;
  category: string;
  description: string;
  amount: string | null;
  currency: string | null;
  date: string;
  isRecurring?: string | null;
  recurringActive?: string | null;
  recurringEndsAt?: string | null;
  isContract?: true;
  isProjected?: true;
  contractId?: string;
  dueDate?: string;
  clientName?: string | null;
  confirmed?: boolean;
};

type CashFilterTab = "all" | "income" | "expense" | "upcoming" | "overdue" | "contracts";

const HIDDEN = "••••••";
const ACCENT = "oklch(0.89 0.2 128)";
const ACCENT2 = "oklch(0.74 0.12 300)";

export default function CashFlowClient({
  transactions,
  contractIncomes = [],
  rate,
  displayCurrency,
  from,
  to,
  clients = [],
  abrirNovo,
  clienteInicial,
}: {
  transactions: AnyTransaction[];
  contractIncomes?: ContractIncome[];
  rate: { usd_brl: number; usd_ars: number };
  displayCurrency: Currency;
  from: string;
  to: string;
  clients?: { id: string; name: string }[];
  /** Vem do atalho ?new=income|expense da ficha do cliente. */
  abrirNovo?: "income" | "expense";
  /** Cliente já validado pelo servidor, vem do ?clientId do mesmo atalho. */
  clienteInicial?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  // A prop entra SÓ como valor inicial do estado. Nada de useEffect
  // sincronizando prop com estado: a prop continua chegando "income" no
  // re-render seguinte ao fechamento, e o modal reabriria na cara do usuário.
  const [showModal, setShowModal] = useState(!!abrirNovo);
  const [editingTx, setEditingTx] = useState<AnyTransaction | null>(null);
  const [search, setSearch] = useState("");
  const [filterTab, setFilterTab] = useState<CashFilterTab>("all");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const { hidden: valuesHidden } = useValuesVisibility();

  const toDisplay = (amount: number, currency: string) =>
    convertAmount(amount, currency as Currency, displayCurrency, rate);

  const todayStr = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  })();

  // Honorário de contrato tem estado próprio: é pago quando existe confirmação,
  // não quando a data chega.
  const isPending = (t: AnyTransaction) =>
    t.isContract ? !t.confirmed : t.date > todayStr;

  const isOverdue = (t: AnyTransaction) =>
    !!t.isContract && !t.confirmed && t.date <= todayStr;

  const allEntries: AnyTransaction[] = useMemo(
    () =>
      [...contractIncomes, ...transactions].sort((a, b) =>
        a.date > b.date ? -1 : a.date < b.date ? 1 : 0
      ),
    [contractIncomes, transactions]
  );

  const contractTotal = contractIncomes.reduce(
    (a, c) => a + toDisplay(Number(c.amount), c.currency ?? "BRL"),
    0
  );
  const txIncomeTotal = transactions
    .filter((t) => t.type === "income")
    .reduce((a, t) => a + toDisplay(Number(t.amount), t.currency ?? "BRL"), 0);
  const totalIn = contractTotal + txIncomeTotal;

  const receivedIncome = allEntries
    .filter((t) => t.type === "income" && !isPending(t))
    .reduce((a, t) => a + toDisplay(Number(t.amount), t.currency ?? "BRL"), 0);

  const collectionPct =
    totalIn > 0 ? Math.min(100, Math.round((receivedIncome / totalIn) * 100)) : 100;

  const totalOut = transactions
    .filter((t) => t.type === "expense")
    .reduce((a, t) => a + toDisplay(Number(t.amount), t.currency ?? "BRL"), 0);

  const balance = totalIn - totalOut;
  const entryCount = allEntries.length;
  const pendingCount = allEntries.filter(isPending).length;
  const overdueCount = allEntries.filter(isOverdue).length;
  const upcomingCount = allEntries.filter((t) => isPending(t) && !isOverdue(t)).length;

  // ─── Curva de Saldo Acumulado no Período ───
  const balanceCurve = useMemo(() => {
    const asc = [...allEntries].sort((a, b) => a.date.localeCompare(b.date));
    const byDate = new Map<string, { income: number; expense: number }>();
    for (const t of asc) {
      const d = t.date;
      const cur = byDate.get(d) ?? { income: 0, expense: 0 };
      const val = toDisplay(Number(t.amount), t.currency ?? "BRL");
      if (t.type === "income") cur.income += val;
      else cur.expense += val;
      byDate.set(d, cur);
    }
    let running = 0;
    return Array.from(byDate.entries()).map(([date, v]) => {
      running += v.income - v.expense;
      const [, mm, dd] = date.split("-");
      return {
        date,
        label: `${dd}/${mm}`,
        dayNet: v.income - v.expense,
        cumulative: running,
      };
    });
  }, [allEntries, displayCurrency, rate]);

  // ─── Filtros + Busca ───
  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allEntries.filter((t) => {
      if (filterTab === "income" && t.type !== "income") return false;
      if (filterTab === "expense" && t.type !== "expense") return false;
      if (filterTab === "upcoming" && !(isPending(t) && !isOverdue(t))) return false;
      if (filterTab === "overdue" && !isOverdue(t)) return false;
      if (filterTab === "contracts" && !t.isContract) return false;
      if (q) {
        const matchDesc = (t.description ?? "").toLowerCase().includes(q);
        const matchCat = (t.category ?? "").toLowerCase().includes(q);
        const matchCli = (t.clientName ?? "").toLowerCase().includes(q);
        if (!matchDesc && !matchCat && !matchCli) return false;
      }
      return true;
    });
  }, [allEntries, filterTab, search]);

  const fmtValue = (value: number, currency: Currency) =>
    valuesHidden ? HIDDEN : formatCurrency(value, currency);

  const fmtRaw = (amount: number, currency: string) =>
    valuesHidden ? HIDDEN : formatCurrency(Number(amount), currency as Currency);

  const fecharAtalho = () => {
    if (!abrirNovo) return;
    router.replace(`${pathname}?from=${from}&to=${to}`, { scroll: false });
  };

  const openEdit = (t: AnyTransaction) => {
    if (t.isContract) return;
    setEditingTx(t);
  };

  const renderStatusPill = (t: AnyTransaction) => {
    if (t.isContract) {
      if (t.confirmed) {
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#c8f560]/12 text-[#c8f560] border border-[#c8f560]/25">
            Pago
          </span>
        );
      }
      return t.date > todayStr ? (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/25">
          A vencer
        </span>
      ) : (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#b695f8]/15 text-[#b695f8] border border-[#b695f8]/30">
          Em aberto
        </span>
      );
    }
    if (isPending(t)) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/25">
          A vencer
        </span>
      );
    }
    return null;
  };

  // SVG path da curva de saldo
  const W = 600;
  const H = 96;
  const minCum = Math.min(...balanceCurve.map((p) => p.cumulative), 0);
  const maxCum = Math.max(...balanceCurve.map((p) => p.cumulative), 1);
  const curvePts = balanceCurve.map((p, i) => {
    const x =
      balanceCurve.length <= 1 ? W / 2 : (i / (balanceCurve.length - 1)) * W;
    const y =
      H - 12 - ((p.cumulative - minCum) / (maxCum - minCum || 1)) * (H - 24);
    return [x, y] as const;
  });
  const curveLine = curvePts
    .map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
  const activePoint =
    hoverIdx !== null ? balanceCurve[hoverIdx] : balanceCurve[balanceCurve.length - 1];

  const tabItems: { id: CashFilterTab; label: string; count: number }[] = [
    { id: "all", label: "Todos", count: allEntries.length },
    { id: "income", label: "Entradas", count: allEntries.filter((t) => t.type === "income").length },
    { id: "expense", label: "Saídas", count: allEntries.filter((t) => t.type === "expense").length },
    { id: "upcoming", label: "A vencer", count: upcomingCount },
    { id: "overdue", label: "Em aberto", count: overdueCount },
    { id: "contracts", label: "Contratos", count: contractIncomes.length },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Seletor de período + ações */}
      <PeriodBar from={from} to={to}>
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-transform active:scale-[0.98]"
          style={{ background: ACCENT, color: "#18240c" }}
        >
          <Plus size={14} />
          <span className="hidden sm:inline">Novo Lançamento</span>
          <span className="sm:hidden">Lançar</span>
        </button>
      </PeriodBar>

      {/* Métricas do período */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricCard
          label="Entradas"
          value={totalIn}
          currency={displayCurrency}
          icon="trending-up"
          color="green"
          hidden={valuesHidden}
          sub={
            pendingCount > 0
              ? overdueCount > 0
                ? `${pendingCount - overdueCount} a vencer, ${overdueCount} vencido(s) em aberto`
                : `${pendingCount} a vencer no período`
              : undefined
          }
        />
        <MetricCard
          label="Saídas"
          value={totalOut}
          currency={displayCurrency}
          icon="trending-down"
          color="red"
          hidden={valuesHidden}
        />
        <MetricCard
          label="Saldo do Período"
          value={balance}
          currency={displayCurrency}
          icon="bar-chart"
          color={balance >= 0 ? "indigo" : "red"}
          hidden={valuesHidden}
        />
        <MetricCard
          label="Lançamentos"
          value={entryCount}
          raw
          icon="dollar"
          color="indigo"
          sub={`${contractIncomes.length} de contrato`}
        />
      </div>

      {/* Card Bento: Progresso de Recebimento + Curva de Saldo Acumulado */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-4 rounded-[24px] border border-white/10 bg-[#18181b] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">Recebimento do período</span>
            <span className="text-xs font-mono font-semibold text-zinc-200 tabular-nums">
              {valuesHidden ? "••%" : `${collectionPct}%`}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-zinc-900 border border-white/5 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${collectionPct}%`, background: ACCENT }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-zinc-400 font-mono tabular-nums">
            <span>Recebido: {fmtValue(receivedIncome, displayCurrency)}</span>
            <span>Previsto: {fmtValue(totalIn, displayCurrency)}</span>
          </div>
        </div>

        <div className="lg:col-span-8 rounded-[24px] border border-white/10 bg-[#18181b] p-5 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-zinc-400">
              Evolução do saldo acumulado no período
            </span>
            {activePoint && (
              <span className="text-xs font-mono text-zinc-200 tabular-nums">
                {activePoint.label}:{" "}
                <strong style={{ color: activePoint.cumulative >= 0 ? ACCENT : ACCENT2 }}>
                  {fmtValue(activePoint.cumulative, displayCurrency)}
                </strong>
              </span>
            )}
          </div>

          {balanceCurve.length > 0 ? (
            <div
              className="relative h-20 w-full"
              onMouseLeave={() => setHoverIdx(null)}
              onMouseMove={(e) => {
                if (balanceCurve.length <= 1) return;
                const r = e.currentTarget.getBoundingClientRect();
                const rel = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
                setHoverIdx(Math.round(rel * (balanceCurve.length - 1)));
              }}
            >
              <svg
                viewBox={`0 0 ${W} ${H}`}
                preserveAspectRatio="none"
                className="w-full h-full"
                aria-hidden
              >
                <defs>
                  <linearGradient id="cf-cum-grad" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" style={{ stopColor: ACCENT, stopOpacity: 0.25 }} />
                    <stop offset="100%" style={{ stopColor: ACCENT, stopOpacity: 0 }} />
                  </linearGradient>
                </defs>
                {curvePts.length > 1 && (
                  <path
                    d={`${curveLine} L ${W} ${H} L 0 ${H} Z`}
                    fill="url(#cf-cum-grad)"
                  />
                )}
                {curvePts.length > 1 && (
                  <path
                    d={curveLine}
                    fill="none"
                    stroke={ACCENT}
                    strokeWidth={2}
                    vectorEffect="non-scaling-stroke"
                  />
                )}
              </svg>
              {curvePts[hoverIdx ?? curvePts.length - 1] && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute w-2.5 h-2.5 rounded-full border-2 border-[#18181b] -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${
                      (curvePts[hoverIdx ?? curvePts.length - 1]![0] / W) * 100
                    }%`,
                    top: `${
                      (curvePts[hoverIdx ?? curvePts.length - 1]![1] / H) * 100
                    }%`,
                    background: ACCENT,
                  }}
                />
              )}
            </div>
          ) : (
            <p className="text-xs text-zinc-600 py-5 text-center">
              Sem movimentações no período para traçar a curva.
            </p>
          )}
        </div>
      </div>

      {/* Barra de Busca + Abas Rápidas */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
        <div className="relative flex-1 md:max-w-xs">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar descrição, cliente ou categoria..."
            className="w-full bg-[#18181b] border border-white/10 rounded-full pl-9 pr-3 py-2 text-xs sm:text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/30"
          />
        </div>

        <div className="flex items-center gap-1 bg-[#18181b] border border-white/10 rounded-full p-1 overflow-x-auto">
          {tabItems.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                filterTab === tab.id
                  ? "bg-white text-zinc-950 font-semibold"
                  : "text-zinc-400 hover:text-zinc-100"
              }`}
            >
              <span>{tab.label}</span>
              <span className="text-[10px] font-mono opacity-70">{tab.count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Mobile cards */}
      <div className="flex flex-col gap-2 sm:hidden">
        {filteredEntries.length === 0 && (
          <p className="text-center text-sm text-zinc-600 py-8">
            Nenhum lançamento encontrado neste filtro
          </p>
        )}
        {filteredEntries.map((t) => (
          <div
            key={t.id}
            onClick={() => openEdit(t)}
            className={`bg-[#18181b] border border-white/10 rounded-[22px] p-4 flex items-center justify-between ${
              !t.isContract ? "cursor-pointer hover:border-white/25 transition-colors" : ""
            }`}
          >
            <div className="flex items-start gap-2 min-w-0">
              {t.isContract && <FileText size={14} className="text-indigo-400 mt-0.5 shrink-0" />}
              {t.isRecurring === "true" && !t.isContract && (
                <RefreshCw
                  size={14}
                  className={`mt-0.5 shrink-0 ${
                    t.recurringActive === "false" ? "text-zinc-600" : "text-orange-400"
                  }`}
                />
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-medium text-zinc-200 truncate">{t.description}</p>
                  {renderStatusPill(t)}
                </div>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {t.category} · {new Date(t.date + "T12:00:00").toLocaleDateString("pt-BR")}
                  {t.isProjected && " · recorrente"}
                </p>
                {t.isContract && t.contractId && t.dueDate && (
                  <div className="mt-2" onClick={(e) => e.stopPropagation()}>
                    <PaymentButton
                      contractId={t.contractId}
                      dueDate={t.dueDate}
                      confirmed={!!t.confirmed}
                      clientName={t.clientName ?? "este cliente"}
                    />
                  </div>
                )}
              </div>
            </div>
            <div className="ml-3 shrink-0 text-right">
              <span
                className={`text-sm font-bold font-mono tabular-nums ${
                  t.type === "income" ? "text-green-400" : "text-red-400"
                }`}
              >
                {t.type === "income" ? "+" : "-"}
                {fmtValue(toDisplay(Number(t.amount), t.currency ?? "BRL"), displayCurrency)}
              </span>
              {!valuesHidden && (t.currency ?? "BRL") !== displayCurrency && (
                <p className="text-xs text-zinc-600 mt-0.5 font-mono tabular-nums">
                  {fmtRaw(Number(t.amount), t.currency ?? "BRL")}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Desktop table */}
      <div className="hidden sm:block bg-[#18181b] border border-white/10 rounded-[24px] overflow-x-auto">
        <table className="w-full min-w-[600px]">
          <thead>
            <tr className="border-b border-zinc-800">
              {["Data", "Descrição", "Categoria", "Tipo", "Valor", ""].map((h, i) => (
                <th
                  key={h || `acao-${i}`}
                  className="text-left px-4 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wide"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filteredEntries.length === 0 && (
              <tr>
                <td colSpan={6} className="text-center py-10 text-sm text-zinc-600">
                  Nenhum lançamento encontrado neste filtro
                </td>
              </tr>
            )}
            {filteredEntries.map((t) => (
              <tr
                key={t.id}
                onClick={() => openEdit(t)}
                className={`border-b border-zinc-800/50 transition-colors ${
                  !t.isContract
                    ? "cursor-pointer hover:bg-zinc-800/40"
                    : "hover:bg-zinc-800/20"
                }`}
              >
                <td className="px-4 py-3 text-sm text-zinc-500 whitespace-nowrap font-mono tabular-nums">
                  {new Date(t.date + "T12:00:00").toLocaleDateString("pt-BR")}
                </td>
                <td className="px-4 py-3 text-sm text-zinc-200">
                  <div className="flex items-center gap-2 flex-wrap">
                    {t.isContract && <FileText size={12} className="text-indigo-400 shrink-0" />}
                    {t.isRecurring === "true" && !t.isContract && (
                      <RefreshCw
                        size={12}
                        className={
                          t.recurringActive === "false"
                            ? "text-zinc-600 shrink-0"
                            : "text-orange-400 shrink-0"
                        }
                      />
                    )}
                    <span>{t.description}</span>
                    {t.isProjected && (
                      <span className="text-xs text-zinc-500">(recorrente)</span>
                    )}
                    {renderStatusPill(t)}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`text-xs px-2 py-0.5 rounded font-medium ${
                      t.isContract
                        ? "bg-indigo-500/10 text-indigo-400"
                        : t.isRecurring === "true"
                        ? "bg-orange-500/10 text-orange-400"
                        : "bg-zinc-800 text-zinc-400"
                    }`}
                  >
                    {t.category}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`text-xs font-medium ${
                      t.type === "income" ? "text-green-400" : "text-red-400"
                    }`}
                  >
                    {t.type === "income" ? "↑ Entrada" : "↓ Saída"}
                  </span>
                </td>
                <td className="px-4 py-3 text-sm whitespace-nowrap font-mono tabular-nums">
                  <span
                    className={`font-semibold ${
                      t.type === "income" ? "text-green-400" : "text-red-400"
                    }`}
                  >
                    {t.type === "income" ? "+" : "-"}
                    {fmtValue(toDisplay(Number(t.amount), t.currency ?? "BRL"), displayCurrency)}
                  </span>
                  {!valuesHidden && (t.currency ?? "BRL") !== displayCurrency && (
                    <span className="block text-xs text-zinc-600 mt-0.5">
                      {fmtRaw(Number(t.amount), t.currency ?? "BRL")}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  {t.isContract && t.contractId && t.dueDate && (
                    <PaymentButton
                      contractId={t.contractId}
                      dueDate={t.dueDate}
                      confirmed={!!t.confirmed}
                      clientName={t.clientName ?? "este cliente"}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <TransactionModal
          onClose={() => {
            setShowModal(false);
            fecharAtalho();
          }}
          clients={clients}
          defaultType={abrirNovo}
          defaultClientId={clienteInicial}
        />
      )}
      {editingTx && (
        <TransactionModal
          onClose={() => setEditingTx(null)}
          transaction={editingTx as any}
          clients={clients}
        />
      )}
    </div>
  );
}
