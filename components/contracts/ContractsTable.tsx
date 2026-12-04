"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { Search, X, ArrowUpRight, CalendarClock, Layers } from "lucide-react";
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

  const counts = useMemo(() => {
    let active = 0;
    let stepped = 0;
    let expiring = 0;
    let inactive = 0;
    for (const { contract } of rows) {
      const eff = effectiveContractStatus(
        contract.status,
        contract.endDate,
        isFixedTerm(contract.type, contract.autoRenew)
      );
      if (eff === "active") active++;
      else inactive++;
      if (hasSteppedPricing(contract)) stepped++;
      if (isExpiringSoon(contract)) expiring++;
    }
    return { all: rows.length, active, stepped, expiring, inactive };
  }, [rows, todayIso]);

  const valorFixo = (contract: ContractRow["contract"]) => {
    const activeAmount = contractAmountFor(contract, todayIso);
    const stepInfo = steppedProgress(contract);
    return (
      <>
        <span className="font-mono tabular-nums">{fmtAmount(activeAmount, contract.currency)}</span>
        {contract.type === "fixed_plus_percentage" && contract.percentage && (
          <span className="ml-1 font-normal text-zinc-500">+ {contract.percentage}%</span>
        )}
        {stepInfo && (
          <span className="inline-flex items-center gap-1 mt-0.5 text-[11px] font-normal text-indigo-400">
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
        "shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium",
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
      <span className="inline-flex items-center gap-1 mt-1 rounded-full bg-amber-500/15 border border-amber-500/25 px-2 py-0.5 text-[10px] font-medium text-amber-300">
        <CalendarClock size={10} />
        {d === 0 ? "Vence hoje" : `Fim em ${d}d`} ·{" "}
        {c.autoRenew === false || c.type === "project" ? "Prazo fixo" : "Renov. auto"}
      </span>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Busca + Filtros */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
        <div className="relative flex-1 md:max-w-xs">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente ou serviço..."
            className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-xl p-1 overflow-x-auto">
          {(
            [
              { id: "all", label: "Todos", count: counts.all },
              { id: "active", label: "Ativos", count: counts.active },
              { id: "stepped", label: "Escalonados", count: counts.stepped },
              { id: "expiring", label: "Vencendo 30d", count: counts.expiring },
              { id: "inactive", label: "Paus./Canc.", count: counts.inactive },
            ] as { id: ContractFilter; label: string; count: number }[]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                filter === f.id
                  ? "bg-zinc-800 text-white"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <span>{f.label}</span>
              <span className="text-[10px] font-mono text-zinc-500">{f.count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Celular */}
      <div className="flex flex-col gap-2 sm:hidden">
        {filteredRows.length === 0 && (
          <p className="text-center text-sm text-zinc-600 py-8">
            Nenhum contrato encontrado
          </p>
        )}
        {filteredRows.map((row) => {
          const { contract, clientName } = row;
          const eff = effectiveContractStatus(
            contract.status,
            contract.endDate,
            isFixedTerm(contract.type, contract.autoRenew)
          );
          return (
            <div
              key={contract.id}
              onClick={() => setDrawerRow(row)}
              className="rounded-xl border border-zinc-800 bg-zinc-900 p-4 hover:border-zinc-700 transition-colors cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium text-white">{clientName ?? "—"}</p>
                {chipStatus(eff)}
              </div>
              <p className="mt-0.5 text-xs text-zinc-500">
                {contract.name ?? "—"} · {typeLabels[contract.type] ?? contract.type}
              </p>
              {renderExpiringBadge(contract)}
              <div className="mt-2 flex items-end justify-between gap-3">
                <p className="text-sm font-semibold text-white">{valorFixo(contract)}</p>
                <span className="shrink-0 text-xs text-zinc-500">
                  Dia {contract.billingDay}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Computador */}
      <div className="hidden sm:block rounded-xl border border-zinc-800 bg-zinc-900 overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead>
            <tr className="border-b border-zinc-800">
              <th className="text-left px-4 py-3 text-xs font-medium text-zinc-400">
                Cliente
              </th>
              <th className="text-left px-4 py-3 text-xs font-medium text-zinc-400">
                Serviço
              </th>
              <th className="text-left px-4 py-3 text-xs font-medium text-zinc-400">
                Tipo
              </th>
              <th className="text-left px-4 py-3 text-xs font-medium text-zinc-400">
                Valor Mensal
              </th>
              <th className="text-left px-4 py-3 text-xs font-medium text-zinc-400">
                Venc.
              </th>
              <th className="text-left px-4 py-3 text-xs font-medium text-zinc-400">
                Status
              </th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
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
                  className="hover:bg-zinc-800/50 transition-colors cursor-pointer"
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
                      className="text-xs text-indigo-400 hover:text-indigo-300"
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

      {/* ─── SLIDE-OVER DRAWER DO CONTRATO ─── */}
      {drawerRow && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
          onClick={() => setDrawerRow(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-zinc-950 border-l border-zinc-800 shadow-2xl flex flex-col overflow-hidden"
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
                  <div className="p-5 border-b border-zinc-800 flex items-start justify-between gap-3 bg-zinc-900/60">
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
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-5 space-y-5">
                    <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-1">
                      <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                        Valor vigente hoje
                      </p>
                      <p className="text-2xl font-bold font-mono text-white tabular-nums">
                        {fmtAmount(activeAmount, contract.currency)}
                      </p>
                      <p className="text-xs text-zinc-500">
                        Vencimento todo dia {contract.billingDay ?? 5} ·{" "}
                        {contract.autoRenew === false || contract.type === "project"
                          ? "Prazo fixo"
                          : "Renovação automática"}
                      </p>
                    </div>

                    <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-2.5 text-xs">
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
                      <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/8 p-4 space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-indigo-300 flex items-center gap-1.5">
                            <Layers size={13} />
                            Escalonamento mensal
                          </span>
                          <span className="text-indigo-200 font-mono">
                            Parcela atual: Mês {stepInfo.curMonth}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {stepInfo.steps.map((s) => (
                            <div
                              key={s.month}
                              className={`flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg ${
                                s.month === stepInfo.curMonth
                                  ? "bg-indigo-500/20 text-white font-semibold"
                                  : "bg-zinc-900/70 text-zinc-400"
                              }`}
                            >
                              <span>Mês {s.month}</span>
                              <span className="font-mono tabular-nums">
                                {fmtAmount(s.amount, contract.currency)}
                              </span>
                            </div>
                          ))}
                          <div
                            className={`flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg ${
                              !stepInfo.inStepPhase
                                ? "bg-indigo-500/20 text-white font-semibold"
                                : "bg-zinc-900/70 text-zinc-400"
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
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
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
