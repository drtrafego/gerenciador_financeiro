import { canonicalDueDateFor, firstDueDateFor } from '@/lib/billing/schedule';

// Status efetivo do contrato.
// "Finalizado" é DERIVADO da data de término exclusivamente para projetos pontuais
// (type === 'project'). Contratos de mensalidade e fee fixo recorrente (fixed_fee,
// fixed_plus_percentage) com status 'active' têm RENOVAÇÃO AUTOMÁTICA: se não foram
// cancelados ou pausados pelo dono, continuam ativos indefinidamente.
// "Cancelado" continua sendo uma ação manual (interrupção do contrato).

export type EffectiveContractStatus = 'active' | 'paused' | 'cancelled' | 'finished';

export type PricingStep = {
  month: number; // 1 = primeiro vencimento real do contrato, 2 = segundo, etc.
  amount: string; // valor decimal como string (ex: "1000.00")
};

export const CONTRACT_STATUS_LABELS: Record<EffectiveContractStatus, string> = {
  active: 'Ativo',
  paused: 'Pausado',
  cancelled: 'Cancelado',
  finished: 'Finalizado',
};

export const CONTRACT_STATUS_STYLES: Record<EffectiveContractStatus, string> = {
  active: 'bg-green-500/10 text-green-400 border-green-500/20',
  paused: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  cancelled: 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20',
  finished: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
};

export function effectiveContractStatus(
  status: string | null | undefined,
  endDate: string | null | undefined,
  fixedTerm?: boolean
): EffectiveContractStatus {
  if (status === 'cancelled') return 'cancelled';
  if (status === 'paused') return 'paused';
  // Apenas projetos pontuais (não recorrentes) são finalizados pela data de término.
  // Contratos mensais ativos contam com renovação automática contínua.
  if (fixedTerm && endDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const end = new Date(endDate + 'T00:00:00');
    if (end < today) return 'finished';
  }
  return 'active';
}

// Conta como receita recorrente viva? (ativo e dentro do prazo / renovado)
export function isContractEarning(
  status: string | null | undefined,
  endDate: string | null | undefined,
  fixedTerm?: boolean
): boolean {
  return effectiveContractStatus(status, endDate, fixedTerm) === 'active';
}

// Contrato com prazo fechado: projeto pontual ou mensalidade com renovação automática desligada.
export function isFixedTerm(type: string | null | undefined, autoRenew: boolean | null | undefined): boolean {
  return type === 'project' || autoRenew === false;
}

// Normaliza e ordena os degraus de escalonamento vindos do banco, formulário ou API.
export function normalizePricingSchedule(raw: unknown): PricingStep[] {
  let list: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      list = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];

  const byMonth = new Map<number, string>();
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const m = Number((item as { month?: unknown }).month);
    const rawAmt = (item as { amount?: unknown }).amount;
    const amtStr = String(rawAmt ?? '').trim().replace(',', '.');
    const amtNum = Number(amtStr);
    if (!Number.isInteger(m) || m < 1 || m > 36) continue;
    if (!amtStr || !Number.isFinite(amtNum) || amtNum < 0) continue;
    byMonth.set(m, amtNum.toFixed(2));
  }

  return [...byMonth.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([month, amount]) => ({ month, amount }));
}

export function hasSteppedPricing(
  contract: { pricingSchedule?: PricingStep[] | unknown } | null | undefined
): boolean {
  return normalizePricingSchedule(contract?.pricingSchedule).length > 0;
}

// Retorna o número da parcela/mês do contrato (1, 2, 3...) na data de referência.
// O Mês 1 é o primeiro vencimento real do contrato (firstDueDateFor).
// Se a data de referência cair antes do primeiro vencimento (ex.: contrato assinado
// dia 20 com vencimento dia 10), devolve 1 para que o MRR do mês inicial já reflita
// o valor da 1ª mensalidade.
export function contractBillingMonthForDate(
  startDateIso: string,
  billingDay: number | null | undefined,
  refDateIso: string
): number {
  const firstDue = firstDueDateFor(startDateIso, billingDay);
  const refDue = canonicalDueDateFor(refDateIso, billingDay);
  if (refDue <= firstDue) return 1;

  const firstYear = Number(firstDue.slice(0, 4));
  const firstMonth = Number(firstDue.slice(5, 7));
  const refYear = Number(refDue.slice(0, 4));
  const refMonth = Number(refDue.slice(5, 7));

  return Math.max(1, (refYear - firstYear) * 12 + (refMonth - firstMonth) + 1);
}

// Valor do contrato vigente na data/vencimento informada.
// Usa o degrau correspondente em pricingSchedule quando houver; após os meses
// iniciais configurados, aplica o fixedAmount definitivo.
export function contractAmountFor(
  contract:
    | {
        fixedAmount: string | null | undefined;
        startDate?: string | null | undefined;
        billingDay?: number | null | undefined;
        pricingSchedule?: PricingStep[] | unknown;
      }
    | null
    | undefined,
  refDateIso: string
): string {
  const fallback = contract?.fixedAmount ?? '0';
  if (!contract?.startDate) return fallback;

  const schedule = normalizePricingSchedule(contract.pricingSchedule);
  if (schedule.length === 0) return fallback;

  const monthNum = contractBillingMonthForDate(contract.startDate, contract.billingDay, refDateIso);
  const step = schedule.find((s) => s.month === monthNum);
  return step ? step.amount : fallback;
}
