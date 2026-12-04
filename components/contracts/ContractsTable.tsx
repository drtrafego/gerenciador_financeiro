"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Search,
  X,
  ArrowUpRight,
  CalendarClock,
  Layers,
  LayoutGrid,
  List,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCurrency, convertAmount, asCurrency } from "@/lib/currency/format";
import { useValuesVisibility } from "@/lib/contexts/ValuesVisibilityContext";
import type { Currency, RatesMap } from "@/lib/currency/format";
import {
  effectiveContractStatus,
  isFixedTerm,
  contractAmountFor,
  hasSteppedPricing,
  normalizePricingSchedule,
  contractBillingMonthForDate,
  CONTRACT_STATUS_LABELS,
  CONTRACT_STATUS_STYLES,
  type PricingStep,
} from "@/lib/contracts";

const HIDDEN = "••••••";
const ACCENT = "oklch(0.89 0.2 128)";
const ACCENT2 = "oklch(0.74 0.12 300)";
const STAKE_INK = "oklch(0.24 0.06 135)";

const typeLabels: Record<string, string> = {
  fixed_fee: "Fee Fixo",
  fixed_plus_percentage: "Fixo + %",
  project: "Projeto",
};

type ContractRow = {
  contract: {
    id: string;
    name: string | null;
    type: string;
    fixedAmount: string | null;
    percentage: string | null;
    currency: string | null;
    billingDay: number | null;
    startDate?: string | null;
    status: string | null;
    endDate: string | null;
    autoRenew?: boolean | null;
    pricingSchedule?: PricingStep[] | null;
  };
  clientName: string | null;
};

type ContractFilter = "all" | "active" | "stepped" | "expiring" | "inactive";
type ViewMode = "cards" | "table";

function daysUntilIso(fromIso: string, targetIso: string): number {
  const a = new Date(fromIso + "T12:00:00Z").getTime();
  const b = new Date(targetIso + "T12:00:00Z").getTime();
  return Math.round((b - a) / (24 * 3600 * 1000));
}

export default function ContractsTable({
  rows,
  displayCurrency,
  rate,
}: {
  rows: ContractRow[];
  displayCurrency: Currency;
  rate: RatesMap;
}) {
  const { hidden } = useValuesVisibility();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ContractFilter>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [drawerRow, setDrawerRow] = useState<ContractRow | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerRow(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const fmtAmount = (amount: string | null, currency: string | null) =>
    hidden
      ? HIDDEN
      : formatCurrency(
          convertAmount(
            parseFloat(amount ?? "0"),
            asCurrency(currency),
            displayCurrency,
            rate
          ),
          displayCurrency
        );

  const fmtOriginal = (amount: string | null, currency: string | null) =>
    formatCurrency(parseFloat(amount ?? "0"), asCurrency(currency));

  const todayIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date());

  const isExpiringSoon = (c: ContractRow["contract"]) => {
    if (!c.endDate || c.status !== "active") return false;
    const d = daysUntilIso(todayIso, c.endDate);
    return d >= 0 && d <= 30;
  };

  const steppedProgress = (c: ContractRow["contract"]) => {
    const steps = normalizePricingSchedule(c.pricingSchedule);
    if (steps.length === 0) return null;
    const maxMonth = steps[steps.length - 1]!.month;
    const curMonth = c.startDate
      ? contractBillingMonthForDate(c.startDate, c.billingDay, todayIso)
      : 1;
    const inStepPhase = curMonth <= maxMonth;
    return { curMonth, maxMonth, inStepPhase, steps };
  };

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(({ contract, clientName }) => {
      const eff = effectiveContractStatus(
        contract.status,
        contract.endDate,
        isFixedTerm(contract.type, contract.autoRenew)
      );
      if (filter === "active" && eff !== "active") return false;
      if (filter === "stepped" && !hasSteppedPricing(contract)) return false;
      if (filter === "expiring" && !isExpiringSoon(contract)) return false;
      if (filter === "inactive" && eff === "active") return false;
      if (q) {
        const matchCli = (clientName ?? "").toLowerCase().includes(q);
        const matchName = (contract.name ?? "").toLowerCase().includes(q);
        if (!matchCli && !matchName) return false;
      }
      return true;
    });
  }, [rows, filter, search, todayIso]);

  const stats = useMemo(() => {
    let active = 0;
    let stepped = 0;
    let expiring = 0;
    let inactive = 0;
    let mrrDisplay = 0;
    let fixedFee = 0;
    let fixedPct = 0;
    let project = 0;

    for (const { contract } of rows) {
      const eff = effectiveContractStatus(
        contract.status,
        contract.endDate,
        isFixedTerm(contract.type, contract.autoRenew)
      );
      if (eff === "active") {
        active++;
        const amt = parseFloat(contractAmountFor(contract, todayIso) ?? "0");
        mrrDisplay += convertAmount(
          amt,
          asCurrency(contract.currency),
          displayCurrency,
          rate
        );
      } else {
        inactive++;
      }
      if (hasSteppedPricing(contract)) stepped++;
      if (isExpiringSoon(contract)) expiring++;
      if (contract.type === "fixed_fee") fixedFee++;
      else if (contract.type === "fixed_plus_percentage") fixedPct++;
      else project++;
    }

    return {
      all: rows.length,
      active,
      stepped,
      expiring,
      inactive,
      mrrDisplay,
      fixedFee,
      fixedPct,
      project,
    };
  }, [rows, todayIso, displayCurrency, rate]);

  const valorFixo = (contract: ContractRow["contract"]) => {
    const activeAmount = contractAmountFor(contract, todayIso);
    const stepInfo = steppedProgress(contract);
    return (
      <>
        <span className="font-mono tabular-nums">
          {fmtAmount(activeAmount, contract.currency)}
        </span>
        {contract.type === "fixed_plus_percentage" && contract.percentage && (
          <span className="ml-1 font-normal text-zinc-500">
            + {contract.percentage}%
          </span>
        )}
        {stepInfo && (
          <span className="inline-flex items-center gap-1 mt-0.5 text-[11px] font-normal text-[#b695f8]">
            <Layers size={11} />
            {stepInfo.inStepPhase
              ? `Mês ${stepInfo.curMonth}/${stepInfo.maxMonth} · fixo ${fmtAmount(
                  contract.fixedAmount,
                  contract.currency
                )}`
              : `Escalonado (fixo ativo)`}
          </span>
        )}
        {!hidden && asCurrency(contract.currency) !== displayCurrency && (
          <span className="block text-xs font-normal text-zinc-600 font-mono tabular-nums">
            {fmtOriginal(activeAmount, contract.currency)}
          </span>
        )}
      </>
    );
  };

  const chipStatus = (eff: keyof typeof CONTRACT_STATUS_LABELS) => (
    <span
      className={cn(
        "shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-mono font-semibold",
        CONTRACT_STATUS_STYLES[eff]
      )}
    >
      {CONTRACT_STATUS_LABELS[eff]}
    </span>
  );

  const renderExpiringBadge = (c: ContractRow["contract"]) => {
    if (!isExpiringSoon(c) || !c.endDate) return null;
    const d = daysUntilIso(todayIso, c.endDate);
    return (
      <span className="inline-flex items-center gap-1 mt-1 rounded-full bg-amber-500/15 border border-amber-500/25 px-2 py-0.5 text-[10px] font-mono font-medium text-amber-300">
        <CalendarClock size={10} />
        {d === 0 ? "Vence hoje" : `Fim em ${d}d`} ·{" "}
        {c.autoRenew === false || c.type === "project" ? "Prazo fixo" : "Renov. auto"}
      </span>
    );
  };

  const totalTypes = Math.max(1, stats.fixedFee + stats.fixedPct + stats.project);

  return (
    <div className="flex flex-col gap-4">
      {/* ─── FAIXA BENTO DE CONTRATOS ─── */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* Tile 1 (2 cols): Composição dos Contratos */}
        <section className="md:col-span-2 rounded-[26px] border border-white/10 bg-[#18181b] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                Carteira de Contratos
              </p>
              <div className="flex items-baseline gap-2.5 mt-0.5">
                <p className="text-3xl font-semibold text-white font-mono tabular-nums">
                  {stats.all}
                </p>
                <span className="text-xs text-zinc-400">
                  {stats.active} vigentes · {stats.inactive} pausados/cancelados
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] text-zinc-400">Composição por modelo</p>
            <div className="flex gap-1 h-7">
              {stats.fixedFee > 0 && (
                <div
                  style={{
                    flexBasis: `${(stats.fixedFee / totalTypes) * 100}%`,
                    background: ACCENT,
                  }}
                  className="rounded-lg h-full"
                  title={`Fee Fixo: ${stats.fixedFee}`}
                />
              )}
              {stats.fixedPct > 0 && (
                <div
                  style={{
                    flexBasis: `${(stats.fixedPct / totalTypes) * 100}%`,
                    background: ACCENT2,
                  }}
                  className="rounded-lg h-full"
                  title={`Fixo + %: ${stats.fixedPct}`}
                />
              )}
              {stats.project > 0 && (
                <div
                  style={{
                    flexBasis: `${(stats.project / totalTypes) * 100}%`,
                    background: "#71717a",
                  }}
                  className="rounded-lg h-full"
                  title={`Projeto: ${stats.project}`}
                />
              )}
            </div>
            <div className="flex flex-wrap gap-4 text-[11px] text-zinc-400 font-mono">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full" style={{ background: ACCENT }} />
                Fee Fixo ({stats.fixedFee})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full" style={{ background: ACCENT2 }} />
                Fixo + % ({stats.fixedPct})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-zinc-500" />
                Projeto ({stats.project})
              </span>
            </div>
          </div>
        </section>

        {/* Tile 2 (1 col): MRR Ativo em Acento Verde-Limão */}
        <section
          className="rounded-[26px] p-5 flex flex-col justify-between gap-3"
          style={{ background: ACCENT, color: STAKE_INK }}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold opacity-75">MRR Contratado</h3>
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold font-mono"
              style={{ background: "oklch(0.24 0.06 135 / 0.12)" }}
            >
              {stats.active} ativos
            </span>
          </div>
          <div>
            <p className="text-3xl font-bold font-mono tabular-nums tracking-tight leading-none">
              {hidden ? HIDDEN : formatCurrency(stats.mrrDisplay, displayCurrency)}
            </p>
            <p className="text-xs font-medium opacity-75 mt-2">
              Inclui degraus vigentes hoje
            </p>
          </div>
        </section>

        {/* Tile 3 (1 col): Saúde & Alertas Clicáveis */}
        <section className="rounded-[26px] border border-white/10 bg-[#18181b] p-5 flex flex-col justify-between gap-2">
          <h3 className="text-xs font-medium text-zinc-400 mb-1">Destaques</h3>
          <button
            type="button"
            onClick={() => setFilter((f) => (f === "stepped" ? "all" : "stepped"))}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs transition-colors ${
              filter === "stepped"
                ? "bg-[#b695f8]/20 border-[#b695f8]/40 text-white"
                : "bg-white/[0.02] border-white/5 text-zinc-300 hover:border-white/15"
            }`}
          >
            <span className="flex items-center gap-2">
              <Layers size={13} className="text-[#b695f8]" />
              Escalonados
            </span>
            <span className="font-mono font-semibold tabular-nums">{stats.stepped}</span>
          </button>

          <button
            type="button"
            onClick={() => setFilter((f) => (f === "expiring" ? "all" : "expiring"))}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs transition-colors ${
              filter === "expiring"
                ? "bg-amber-500/15 border-amber-500/40 text-white"
                : "bg-white/[0.02] border-white/5 text-zinc-300 hover:border-white/15"
            }`}
          >
            <span className="flex items-center gap-2">
              <CalendarClock size={13} className="text-amber-300" />
              Vencendo em 30d
            </span>
            <span className="font-mono font-semibold tabular-nums">{stats.expiring}</span>
          </button>
        </section>
      </div>

      {/* ─── BUSCA + FILTROS + MODO (CARDS | TABELA) ─── */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] md:max-w-xs">
            <Search
              size={14}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cliente ou serviço..."
              className="w-full bg-[#18181b] border border-white/10 rounded-full pl-9 pr-3 py-2 text-xs sm:text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/30"
            />
          </div>

          <div className="flex items-center gap-1 bg-[#18181b] border border-white/10 rounded-full p-1 overflow-x-auto">
            {(
              [
                { id: "all", label: "Todos", count: stats.all },
                { id: "active", label: "Ativos", count: stats.active },
                { id: "stepped", label: "Escalonados", count: stats.stepped },
                { id: "expiring", label: "30d", count: stats.expiring },
                { id: "inactive", label: "Inativos", count: stats.inactive },
              ] as { id: ContractFilter; label: string; count: number }[]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  filter === f.id
                    ? "bg-white text-zinc-950 font-semibold"
                    : "text-zinc-400 hover:text-zinc-100"
                }`}
              >
                <span>{f.label}</span>
                <span className="text-[10px] font-mono opacity-70">{f.count}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="inline-flex items-center bg-[#18181b] border border-white/10 rounded-full p-1 self-end md:self-auto">
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            title="Visualização em Cards Bento"
            className={`p-1.5 rounded-full transition-colors ${
              viewMode === "cards"
                ? "bg-white text-zinc-950"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <LayoutGrid size={14} />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("table")}
            title="Visualização em Tabela"
            className={`p-1.5 rounded-full transition-colors ${
              viewMode === "table"
                ? "bg-white text-zinc-950"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <List size={14} />
          </button>
        </div>
      </div>

      {/* ─── VISUALIZAÇÃO CARDS BENTO (PADRÃO) ─── */}
      {viewMode === "cards" && (
        <>
          {filteredRows.length === 0 ? (
            <div className="rounded-[24px] border border-white/10 bg-[#18181b] p-12 text-center text-sm text-zinc-500">
              Nenhum contrato encontrado neste filtro
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredRows.map((row) => {
                const { contract, clientName } = row;
                const eff = effectiveContractStatus(
                  contract.status,
                  contract.endDate,
                  isFixedTerm(contract.type, contract.autoRenew)
                );
                const stepInfo = steppedProgress(contract);
                const activeAmount = contractAmountFor(contract, todayIso);

                return (
                  <div
                    key={contract.id}
                    onClick={() => setDrawerRow(row)}
                    className="group rounded-[24px] border border-white/10 bg-[#18181b] p-5 flex flex-col justify-between gap-4 cursor-pointer transition-all hover:border-white/25 hover:-translate-y-0.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-white truncate group-hover:text-[#c8f560] transition-colors">
                          {clientName ?? "—"}
                        </h3>
                        <p className="text-xs text-zinc-400 truncate mt-0.5">
                          {contract.name ?? "Serviço"} ·{" "}
                          {typeLabels[contract.type] ?? contract.type}
                        </p>
                        {renderExpiringBadge(contract)}
                      </div>
                      {chipStatus(eff)}
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                            Valor vigente
                          </p>
                          <p className="text-2xl font-bold font-mono text-white tabular-nums leading-tight mt-0.5">
                            {fmtAmount(activeAmount, contract.currency)}
                          </p>
                          {!hidden &&
                            asCurrency(contract.currency) !== displayCurrency && (
                              <p className="text-[11px] font-mono text-zinc-500 mt-0.5">
                                {fmtOriginal(activeAmount, contract.currency)}
                              </p>
                            )}
                        </div>
                        <span className="text-xs font-mono text-zinc-400">
                          Dia {contract.billingDay ?? 5}
                        </span>
                      </div>

                      {/* Mini stepper visual do escalonamento */}
                      {stepInfo && (
                        <div className="space-y-1.5 pt-1">
                          <div className="flex items-center justify-between text-[10px] font-mono text-[#b695f8]">
                            <span className="inline-flex items-center gap-1">
                              <Layers size={10} />
                              {stepInfo.inStepPhase
                                ? `Escalonado · Mês ${stepInfo.curMonth}/${stepInfo.maxMonth}`
                                : "Escalonamento concluído (Fixo)"}
                            </span>
                            <span>
                              Fixo {fmtAmount(contract.fixedAmount, contract.currency)}
                            </span>
                          </div>
                          <div className="flex gap-1 h-1.5">
                            {stepInfo.steps.map((s) => (
                              <span
                                key={s.month}
                                className="flex-1 rounded-full"
                                style={{
                                  background:
                                    s.month <= stepInfo.curMonth
                                      ? ACCENT2
                                      : "rgba(255,255,255,0.08)",
                                }}
                              />
                            ))}
                            <span
                              className="flex-1 rounded-full"
                              style={{
                                background: !stepInfo.inStepPhase
                                  ? ACCENT
                                  : "rgba(255,255,255,0.08)",
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div
                      className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px]"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="text-zinc-500 font-mono">
                        {contract.autoRenew === false || contract.type === "project"
                          ? "Prazo fechado"
                          : "Renovação auto"}
                      </span>
                      <Link
                        href={`/contracts/${contract.id}`}
                        className="inline-flex items-center gap-1 text-zinc-200 hover:text-[#c8f560] font-medium transition-colors"
                      >
                        <span>Editar</span>
                        <ArrowUpRight size={12} />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ─── VISUALIZAÇÃO TABELA (OPCIONAL NO TOGGLE) ─── */}
      {viewMode === "table" && (
        <div className="rounded-[24px] border border-white/10 bg-[#18181b] overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-white/10">
                <th className="text-left px-4 py-3.5 text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
                  Cliente
                </th>
                <th className="text-left px-4 py-3.5 text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
                  Serviço
                </th>
                <th className="text-left px-4 py-3.5 text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
                  Tipo
                </th>
                <th className="text-left px-4 py-3.5 text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
                  Valor Mensal
                </th>
                <th className="text-left px-4 py-3.5 text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
                  Venc.
                </th>
                <th className="text-left px-4 py-3.5 text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
                  Status
                </th>
                <th />
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {filteredRows.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-sm text-zinc-600">
                    Nenhum contrato encontrado neste filtro
                  </td>
                </tr>
              )}
              {filteredRows.map((row) => {
                const { contract, clientName } = row;
                const eff = effectiveContractStatus(
                  contract.status,
                  contract.endDate,
                  isFixedTerm(contract.type, contract.autoRenew)
                );
                return (
                  <tr
                    key={contract.id}
                    onClick={() => setDrawerRow(row)}
                    className="hover:bg-white/[0.03] transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3 font-medium text-white">
                      <div>{clientName ?? "—"}</div>
                      {renderExpiringBadge(contract)}
                    </td>
                    <td className="px-4 py-3 text-zinc-300">
                      {contract.name ?? <span className="text-zinc-600">—</span>}
                    </td>
                    <td className="px-4 py-3 text-zinc-400">
                      {typeLabels[contract.type] ?? contract.type}
                    </td>
                    <td className="px-4 py-3 text-white">{valorFixo(contract)}</td>
                    <td className="px-4 py-3 text-zinc-400 whitespace-nowrap font-mono">
                      Dia {contract.billingDay}
                    </td>
                    <td className="px-4 py-3">{chipStatus(eff)}</td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <Link
                        href={`/contracts/${contract.id}`}
                        className="text-xs text-[#c8f560] hover:underline font-medium"
                      >
                        Ver →
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ─── SLIDE-OVER DRAWER BENTO DO CONTRATO ─── */}
      {drawerRow && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
          onClick={() => setDrawerRow(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#121214] border-l border-white/10 shadow-2xl flex flex-col overflow-hidden"
          >
            {(() => {
              const { contract, clientName } = drawerRow;
              const eff = effectiveContractStatus(
                contract.status,
                contract.endDate,
                isFixedTerm(contract.type, contract.autoRenew)
              );
              const stepInfo = steppedProgress(contract);
              const activeAmount = contractAmountFor(contract, todayIso);

              return (
                <>
                  <div className="p-5 border-b border-white/10 flex items-start justify-between gap-3 bg-[#18181b]/80">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-bold text-white truncate">
                          {clientName ?? "Contrato"}
                        </h3>
                        {chipStatus(eff)}
                      </div>
                      <p className="text-xs text-zinc-400 mt-1">
                        {contract.name ?? "Serviço"} ·{" "}
                        {typeLabels[contract.type] ?? contract.type}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDrawerRow(null)}
                      className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-5 space-y-5">
                    <div
                      className="rounded-[20px] p-4 space-y-1"
                      style={{ background: ACCENT, color: STAKE_INK }}
                    >
                      <p className="text-[10px] uppercase tracking-wider font-semibold opacity-75">
                        Valor vigente hoje
                      </p>
                      <p className="text-2xl font-bold font-mono tabular-nums">
                        {fmtAmount(activeAmount, contract.currency)}
                      </p>
                      <p className="text-xs font-medium opacity-75">
                        Vencimento todo dia {contract.billingDay ?? 5} ·{" "}
                        {contract.autoRenew === false || contract.type === "project"
                          ? "Prazo fixo"
                          : "Renovação automática"}
                      </p>
                    </div>

                    <div className="rounded-[20px] border border-white/10 bg-[#18181b] p-4 space-y-2.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-zinc-500">Início</span>
                        <span className="text-zinc-200 font-mono">
                          {contract.startDate
                            ? new Date(contract.startDate + "T12:00:00").toLocaleDateString(
                                "pt-BR"
                              )
                            : "—"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-500">Término</span>
                        <span className="text-zinc-200 font-mono">
                          {contract.endDate
                            ? new Date(contract.endDate + "T12:00:00").toLocaleDateString(
                                "pt-BR"
                              )
                            : "Indeterminado"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-500">Valor fixo padrão</span>
                        <span className="text-zinc-200 font-mono tabular-nums">
                          {fmtAmount(contract.fixedAmount, contract.currency)}
                        </span>
                      </div>
                    </div>

                    {stepInfo && (
                      <div className="rounded-[20px] border border-[#b695f8]/30 bg-[#b695f8]/10 p-4 space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#d4c0fc] flex items-center gap-1.5">
                            <Layers size={13} />
                            Escalonamento mensal
                          </span>
                          <span className="text-[#d4c0fc] font-mono">
                            Parcela Mês {stepInfo.curMonth}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {stepInfo.steps.map((s) => (
                            <div
                              key={s.month}
                              className={`flex items-center justify-between text-xs px-3 py-1.5 rounded-xl ${
                                s.month === stepInfo.curMonth
                                  ? "bg-[#b695f8] text-[#1e1130] font-semibold"
                                  : "bg-[#18181b] text-zinc-400"
                              }`}
                            >
                              <span>Mês {s.month}</span>
                              <span className="font-mono tabular-nums">
                                {fmtAmount(s.amount, contract.currency)}
                              </span>
                            </div>
                          ))}
                          <div
                            className={`flex items-center justify-between text-xs px-3 py-1.5 rounded-xl ${
                              !stepInfo.inStepPhase
                                ? "bg-[#c8f560] text-[#18240c] font-semibold"
                                : "bg-[#18181b] text-zinc-400"
                            }`}
                          >
                            <span>Mês {stepInfo.maxMonth + 1}+ (Fixo)</span>
                            <span className="font-mono tabular-nums">
                              {fmtAmount(contract.fixedAmount, contract.currency)}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    <Link
                      href={`/contracts/${contract.id}`}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold transition-transform active:scale-[0.98]"
                      style={{ background: ACCENT, color: STAKE_INK }}
                    >
                      <span>Abrir / editar contrato completo</span>
                      <ArrowUpRight size={14} />
                    </Link>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
