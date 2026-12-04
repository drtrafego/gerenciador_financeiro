"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { formatCurrency, convertAmount, asCurrency } from "@/lib/currency/format";
import { useValuesVisibility } from "@/lib/contexts/ValuesVisibilityContext";
import type { Currency, RatesMap } from "@/lib/currency/format";
import {
  effectiveContractStatus,
  isFixedTerm,
  contractAmountFor,
  hasSteppedPricing,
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

  // Contrato é o maior valor desta tela e era o único que ficava só na moeda
  // nativa: as receitas avulsas e as recorrentes já saem convertidas. Mesmo par
  // do fluxo de caixa, valor na moeda de exibição com o original embaixo.
  const fmtAmount = (amount: string | null, currency: string | null) =>
    hidden
      ? HIDDEN
      : formatCurrency(
          convertAmount(parseFloat(amount ?? "0"), asCurrency(currency), displayCurrency, rate),
          displayCurrency
        );

  const fmtOriginal = (amount: string | null, currency: string | null) =>
    formatCurrency(parseFloat(amount ?? "0"), asCurrency(currency));

  const todayIso = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
    new Date()
  );

  // Valor fixo montado uma única vez e reusado no card do celular e na linha da
  // tabela. Duplicar a expressão nos dois blocos é o jeito garantido de um dia o
  // celular mostrar um número e o computador mostrar outro.
  const valorFixo = (contract: ContractRow["contract"]) => {
    const activeAmount = contractAmountFor(contract, todayIso);
    const stepped = hasSteppedPricing(contract);
    return (
      <>
        {fmtAmount(activeAmount, contract.currency)}
        {contract.type === "fixed_plus_percentage" && contract.percentage && (
          <span className="ml-1 font-normal text-zinc-500">+ {contract.percentage}%</span>
        )}
        {stepped && (
          <span className="block text-[11px] font-normal text-indigo-400">
            Escalonado · fixo {fmtAmount(contract.fixedAmount, contract.currency)}
          </span>
        )}
        {!hidden && asCurrency(contract.currency) !== displayCurrency && (
          <span className="block text-xs font-normal text-zinc-600">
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

  return (
    <div className="flex flex-col gap-2">
      {/* Celular: card clicável inteiro, então a coluna "Ver" não precisa existir aqui */}
      <div className="flex flex-col gap-2 sm:hidden">
        {rows.map(({ contract, clientName }) => {
          const eff = effectiveContractStatus(contract.status, contract.endDate, isFixedTerm(contract.type, contract.autoRenew));
          return (
            <Link
              key={contract.id}
              href={`/contracts/${contract.id}`}
              className="rounded-xl border border-zinc-800 bg-zinc-900 p-4 hover:border-zinc-700 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium text-white">{clientName ?? "—"}</p>
                {chipStatus(eff)}
              </div>
              <p className="mt-0.5 text-xs text-zinc-500">
                {contract.name ?? "—"} · {typeLabels[contract.type] ?? contract.type}
              </p>
              <div className="mt-2 flex items-end justify-between gap-3">
                <p className="text-sm font-semibold text-white">{valorFixo(contract)}</p>
                <span className="shrink-0 text-xs text-zinc-500">Dia {contract.billingDay}</span>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Computador: sete colunas, largura mínima explícita para o overflow-x-auto
          do pai ter o que rolar. Sem o min-w a tabela encolhe e espreme. */}
      <div className="hidden sm:block rounded-xl border border-zinc-800 bg-zinc-900 overflow-x-auto">
      <table className="w-full min-w-[820px] text-sm">
        <thead>
          <tr className="border-b border-zinc-800">
            <th className="text-left px-4 py-3 text-xs font-medium text-zinc-400">Cliente</th>
            <th className="text-left px-4 py-3 text-xs font-medium text-zinc-400">Serviço</th>
            <th className="text-left px-4 py-3 text-xs font-medium text-zinc-400">Tipo</th>
            <th className="text-left px-4 py-3 text-xs font-medium text-zinc-400">Valor Fixo</th>
            <th className="text-left px-4 py-3 text-xs font-medium text-zinc-400">Venc.</th>
            <th className="text-left px-4 py-3 text-xs font-medium text-zinc-400">Status</th>
            <th />
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-800">
          {rows.map(({ contract, clientName }) => {
            const eff = effectiveContractStatus(contract.status, contract.endDate, isFixedTerm(contract.type, contract.autoRenew));
            return (
            <tr key={contract.id} className="hover:bg-zinc-800/50 transition-colors">
              <td className="px-4 py-3 font-medium text-white">{clientName ?? "—"}</td>
              <td className="px-4 py-3 text-zinc-300">
                {contract.name ?? <span className="text-zinc-600">—</span>}
              </td>
              <td className="px-4 py-3 text-zinc-400">
                {typeLabels[contract.type] ?? contract.type}
              </td>
              <td className="px-4 py-3 text-white">{valorFixo(contract)}</td>
              <td className="px-4 py-3 text-zinc-400 whitespace-nowrap">Dia {contract.billingDay}</td>
              <td className="px-4 py-3">{chipStatus(eff)}</td>
              <td className="px-4 py-3 text-right">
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
    </div>
  );
}
