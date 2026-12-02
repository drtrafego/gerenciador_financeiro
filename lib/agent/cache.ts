import { revalidateTag } from 'next/cache';

export const AGENT_CACHE_TAG = 'agent-finance-data';
export const AGENT_READ_CACHE_TTL_SECONDS = 3600; // 1 hora

export const CACHEABLE_AGENT_GET_PATHS = new Set([
  '/api/agent/v1/reports/overdue',
  '/api/agent/v1/invoices',
  '/api/agent/v1/dashboard/metrics',
  '/api/agent/v1/dashboard/cash-flow',
  '/api/agent/v1/clients',
  '/api/agent/v1/contracts',
  '/api/agent/v1/transactions',
  '/api/agent/v1/exchange-rates/latest',
]);

export function todayBrtIso(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

export function isReadOnlyPollingActor(actor: string): boolean {
  return actor === 'painel-os-readonly' || actor.endsWith('-readonly');
}

export function invalidateAgentReadCache(): void {
  try {
    revalidateTag(AGENT_CACHE_TAG, { expire: 0 });
  } catch {
    // Em scripts ou contextos fora de request do Next, ignora sem falhar.
  }
}
