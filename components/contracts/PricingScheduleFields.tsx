"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { PricingStep } from "@/lib/contracts";
import { contractBillingMonthForDate, normalizePricingSchedule } from "@/lib/contracts";

interface StepRow {
  month: number;
  amount: string;
}

function buildInitialSteps(defaultSchedule: PricingStep[] | null | undefined): StepRow[] {
  const normalized = normalizePricingSchedule(defaultSchedule);
  return normalized.map((s) => ({
    month: s.month,
    amount: s.amount.replace(".", ","),
  }));
}

export default function PricingScheduleFields({
  defaultFixedAmount = "",
  defaultSchedule,
  startDate,
  billingDay,
  compact = false,
}: {
  defaultFixedAmount?: string;
  defaultSchedule?: PricingStep[] | null;
  startDate?: string | null;
  billingDay?: number | null;
  compact?: boolean;
}) {
  const initialSteps = buildInitialSteps(defaultSchedule);
  const [enabled, setEnabled] = useState(initialSteps.length > 0);
  const [steps, setSteps] = useState<StepRow[]>(
    initialSteps.length > 0
      ? initialSteps
      : [
          { month: 1, amount: "" },
          { month: 2, amount: "" },
          { month: 3, amount: "" },
        ]
  );

  const todayIso = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
    new Date()
  );
  const currentMonthIndex =
    startDate && enabled ? contractBillingMonthForDate(startDate, billingDay, todayIso) : null;

  const serializedSteps = enabled
    ? JSON.stringify(
        steps
          .map((s) => ({
            month: s.month,
            amount: s.amount.trim().replace(",", "."),
          }))
          .filter((s) => s.amount !== "" && !Number.isNaN(Number(s.amount)) && Number(s.amount) >= 0)
      )
    : "";

  const handleToggle = (checked: boolean) => {
    setEnabled(checked);
    if (checked && steps.length === 0) {
      setSteps([
        { month: 1, amount: "" },
        { month: 2, amount: "" },
        { month: 3, amount: "" },
      ]);
    }
  };

  const handleAddStep = () => {
    const nextMonth = steps.length > 0 ? Math.max(...steps.map((s) => s.month)) + 1 : 1;
    if (nextMonth > 12) return;
    setSteps([...steps, { month: nextMonth, amount: "" }]);
  };

  const handleRemoveStep = (idx: number) => {
    const next = steps
      .filter((_, i) => i !== idx)
      .map((s, i) => ({ month: i + 1, amount: s.amount }));
    setSteps(next);
  };

  const handleAmountChange = (idx: number, value: string) => {
    setSteps(steps.map((s, i) => (i === idx ? { ...s, amount: value } : s)));
  };

  const labelClass = compact
    ? "block text-xs text-zinc-400 mb-1"
    : "block text-sm font-medium text-zinc-300 mb-1.5";
  const inputClass = compact
    ? "w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
    : "w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500";

  const maxStepMonth = steps.length > 0 ? Math.max(...steps.map((s) => s.month)) : 0;

  return (
    <>
      <div>
        <label className={labelClass}>
          {enabled ? "Valor Fixo (após escalonamento) *" : "Valor Fixo *"}
        </label>
        <input
          name="fixedAmount"
          required
          defaultValue={defaultFixedAmount}
          placeholder="0,00"
          className={inputClass}
        />
        {enabled && (
          <p className="mt-1 text-xs text-zinc-500">
            Passa a valer do Mês {maxStepMonth + 1} em diante.
          </p>
        )}
      </div>

      <div className="sm:col-span-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-4 space-y-3">
        <input type="hidden" name="pricingSchedule" value={serializedSteps} />

        <div className="flex items-center justify-between gap-3">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => handleToggle(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-700 bg-zinc-800 text-indigo-500"
            />
            <span className="text-sm font-medium text-zinc-200">
              Cobrança escalonada (primeiros meses com valores diferentes)
            </span>
          </label>
          {currentMonthIndex !== null && (
            <span className="shrink-0 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-xs text-indigo-300">
              Ciclo atual: Mês {currentMonthIndex}
            </span>
          )}
        </div>

        {enabled && (
          <div className="space-y-3 pt-1">
            <p className="text-xs text-zinc-400">
              Defina o valor dos primeiros meses (ex.: Mês 1, Mês 2, Mês 3, Mês 4). Do Mês{" "}
              <strong className="text-zinc-200">{maxStepMonth + 1}</strong> em diante será cobrado o{" "}
              <strong className="text-zinc-200">Valor Fixo</strong>.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {steps.map((step, idx) => {
                const isCurrent = currentMonthIndex === step.month;
                return (
                  <div
                    key={step.month}
                    className={`flex items-center gap-2 rounded-lg border p-2.5 ${
                      isCurrent
                        ? "border-indigo-500/50 bg-indigo-950/20"
                        : "border-zinc-800 bg-zinc-900"
                    }`}
                  >
                    <span className="w-16 shrink-0 text-xs font-medium text-zinc-300">
                      Mês {step.month}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={step.amount}
                      onChange={(e) => handleAmountChange(idx, e.target.value)}
                      placeholder="0,00"
                      className="min-w-0 flex-1 rounded-md border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveStep(idx)}
                      title={`Remover Mês ${step.month}`}
                      className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-red-400 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            {steps.length < 12 && (
              <button
                type="button"
                onClick={handleAddStep}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/80 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar Mês {maxStepMonth + 1}
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}
