export const dynamic = "force-dynamic";

import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getClientWithDetails } from '@/lib/db/queries';
import { deleteClientAction, updateClientAction } from '../actions';
import { formatCurrency } from '@/lib/currency/format';
import type { Currency } from '@/lib/currency/format';
import { cn } from '@/lib/utils';
import { Mail, Phone, Plus, MessageCircle } from 'lucide-react';
import DeleteClientButton from '@/components/clients/DeleteClientButton';
import MaskedCurrency from '@/components/shared/MaskedCurrency';
import { CLIENT_SOURCES, sourceLabel } from '@/lib/clientSources';
import { effectiveContractStatus, isFixedTerm, contractAmountFor, hasSteppedPricing, CONTRACT_STATUS_LABELS } from '@/lib/contracts';
import { todayBrt } from '@/lib/period';

const contractStatusText: Record<string, string> = {
  active: 'text-[#c8f560]',
  paused: 'text-amber-300',
  finished: 'text-sky-300',
  cancelled: 'text-zinc-500',
};

const statusStyles: Record<string, string> = {
  active: 'bg-[#c8f560]/12 text-[#c8f560] border-[#c8f560]/25',
  inactive: 'bg-zinc-500/10 text-zinc-400 border-white/10',
  overdue: 'bg-[#b695f8]/15 text-[#b695f8] border-[#b695f8]/30',
};
const statusLabels: Record<string, string> = {
  active: 'Ativo',
  inactive: 'Inativo',
  overdue: 'Inadimplente',
};
const invoiceStatusStyles: Record<string, string> = {
  draft: 'text-zinc-400',
  sent: 'text-sky-300',
  paid: 'text-[#c8f560]',
  overdue: 'text-[#b695f8]',
  cancelled: 'text-zinc-600',
};
const invoiceStatusLabels: Record<string, string> = {
  draft: 'Rascunho',
  sent: 'Enviado',
  paid: 'Pago',
  overdue: 'Vencido',
  cancelled: 'Cancelado',
};

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getClientWithDetails(id);
  if (!data) notFound();

  const deleteWithId = deleteClientAction.bind(null, id);
  const updateWithId = updateClientAction.bind(null, id);

  const todayIso = todayBrt();
  const activeContracts = data.contracts.filter(
    (c) =>
      effectiveContractStatus(c.status, c.endDate, isFixedTerm(c.type, c.autoRenew)) === 'active' &&
      c.startDate <= todayIso &&
      (c.endDate == null || c.endDate >= todayIso)
  );
  const clientMrrNative = activeContracts.reduce(
    (s, c) => s + parseFloat(contractAmountFor(c, todayIso) ?? '0'),
    0
  );
  const clientCurrency = (data.currency as Currency) ?? 'BRL';
  const phoneDigits = (data.phone ?? '').replace(/\D/g, '');

  const inputCls =
    'w-full rounded-xl border border-white/10 bg-[#121214] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30';

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Header Bento */}
      <div className="rounded-[26px] border border-white/10 bg-[#18181b] p-5 sm:p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#c8f560]/12 border border-[#c8f560]/25 text-[#c8f560] font-bold font-mono shrink-0">
            {data.name.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-bold text-white truncate">{data.name}</h1>
              <span
                className={cn(
                  'rounded-full border px-2.5 py-0.5 text-[11px] font-mono font-semibold',
                  statusStyles[data.status ?? 'active']
                )}
              >
                {statusLabels[data.status ?? 'active']}
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              {data.contactName ? `${data.contactName} · ` : ''}
              {sourceLabel(data.source)} · {clientCurrency}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="rounded-2xl px-4 py-2 text-left sm:text-right"
            style={{ background: 'oklch(0.89 0.2 128)', color: '#18240c' }}
          >
            <p className="text-[10px] uppercase tracking-wider font-semibold opacity-75">
              MRR vigente
            </p>
            <p className="text-lg font-bold font-mono tabular-nums leading-tight">
              {formatCurrency(clientMrrNative, clientCurrency)}
            </p>
          </div>
          {phoneDigits.length >= 8 && (
            <a
              href={`https://wa.me/${phoneDigits}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] hover:bg-white/10 px-3.5 py-2 text-xs font-medium text-[#c8f560] transition-colors"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp
            </a>
          )}
          <DeleteClientButton action={deleteWithId} />
        </div>
      </div>

      {/* Info + Edição */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Info */}
        <div className="rounded-[24px] border border-white/10 bg-[#18181b] p-5 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Informações
          </h2>
          {data.email && (
            <div className="flex items-center gap-2 text-sm text-zinc-100">
              <Mail className="h-4 w-4 text-zinc-500 shrink-0" />
              <span className="truncate">{data.email}</span>
            </div>
          )}
          {data.phone && (
            <div className="flex items-center gap-2 text-sm text-zinc-100">
              <Phone className="h-4 w-4 text-zinc-500 shrink-0" />
              <span>{data.phone}</span>
            </div>
          )}
          <div className="text-sm text-zinc-400">
            Moeda: <span className="text-white font-mono">{data.currency ?? 'BRL'}</span>
          </div>
          <div className="text-sm text-zinc-400">
            Origem: <span className="text-white">{sourceLabel(data.source)}</span>
          </div>
          {data.notes && (
            <div className="rounded-2xl bg-[#121214] border border-white/5 p-3.5 text-xs text-zinc-300 leading-relaxed">
              {data.notes}
            </div>
          )}
        </div>

        {/* Editar */}
        <div className="lg:col-span-2 rounded-[24px] border border-white/10 bg-[#18181b] p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-4">
            Editar Cliente
          </h2>
          <form action={updateWithId} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs text-zinc-400 mb-1">Nome *</label>
                <input name="name" required defaultValue={data.name} className={inputCls} />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Contato</label>
                <input
                  name="contactName"
                  defaultValue={data.contactName ?? ''}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Email</label>
                <input
                  name="email"
                  type="email"
                  defaultValue={data.email ?? ''}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Telefone</label>
                <input name="phone" defaultValue={data.phone ?? ''} className={inputCls} />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Moeda</label>
                <select
                  name="currency"
                  defaultValue={data.currency ?? 'BRL'}
                  className={inputCls}
                >
                  <option value="BRL">BRL</option>
                  <option value="USD">USD</option>
                  <option value="ARS">ARS</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Status</label>
                <select
                  name="status"
                  defaultValue={data.status ?? 'active'}
                  className={inputCls}
                >
                  <option value="active">Ativo</option>
                  <option value="inactive">Inativo</option>
                  <option value="overdue">Inadimplente</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="flex items-center gap-2 text-sm text-zinc-300">
                  <input
                    type="checkbox"
                    name="isTest"
                    defaultChecked={data.isTest}
                    className="h-4 w-4 rounded border-white/20 bg-zinc-900"
                  />
                  Cliente de teste (fora dos números)
                </label>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-zinc-400 mb-1">Origem do Cliente</label>
                <select name="source" defaultValue={data.source ?? ''} className={inputCls}>
                  <option value="">Não informado</option>
                  {CLIENT_SOURCES.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-zinc-400 mb-1">Observações</label>
                <textarea
                  name="notes"
                  rows={2}
                  defaultValue={data.notes ?? ''}
                  className={`${inputCls} resize-none`}
                />
              </div>
            </div>
            <button
              type="submit"
              className="rounded-full px-5 py-2 text-xs font-semibold transition-transform active:scale-[0.98]"
              style={{ background: 'oklch(0.89 0.2 128)', color: '#18240c' }}
            >
              Salvar Alterações
            </button>
          </form>
        </div>
      </div>

      {/* Contratos */}
      <div className="rounded-[24px] border border-white/10 bg-[#18181b] p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Contratos ({data.contracts.length})
          </h2>
          <Link
            href={`/contracts/new?clientId=${id}`}
            className="flex items-center gap-1.5 rounded-full bg-white/[0.05] hover:bg-white/10 border border-white/10 px-3 py-1.5 text-xs text-zinc-200 transition-colors"
          >
            <Plus className="h-3 w-3" />
            Novo contrato
          </Link>
        </div>
        {data.contracts.length === 0 ? (
          <p className="text-sm text-zinc-500">Nenhum contrato vinculado</p>
        ) : (
          <div className="space-y-2">
            {data.contracts.map((c) => (
              <Link
                key={c.id}
                href={`/contracts/${c.id}`}
                className="flex items-center justify-between rounded-2xl bg-white/[0.02] border border-white/[0.05] p-3.5 hover:bg-white/[0.05] hover:border-white/15 transition-colors"
              >
                <div>
                  <p className="text-sm font-medium text-white capitalize">
                    {c.name || c.type.replace(/_/g, ' ')}
                  </p>
                  <p className="text-xs text-zinc-500">
                    Desde {new Date(c.startDate + 'T12:00:00').toLocaleDateString('pt-BR')} · Dia{' '}
                    {c.billingDay}
                  </p>
                </div>
                <div className="text-right">
                  {(() => {
                    const currentAmt = contractAmountFor(c, todayIso);
                    return (
                      <>
                        <p className="text-sm font-semibold text-white font-mono tabular-nums">
                          {formatCurrency(
                            parseFloat(currentAmt ?? '0'),
                            (c.currency as Currency) ?? 'BRL'
                          )}
                        </p>
                        {hasSteppedPricing(c) && (
                          <p className="text-[11px] text-[#b695f8] font-mono">
                            Escalonado · fixo{' '}
                            {formatCurrency(
                              parseFloat(c.fixedAmount ?? '0'),
                              (c.currency as Currency) ?? 'BRL'
                            )}
                          </p>
                        )}
                      </>
                    );
                  })()}
                  {(() => {
                    const eff = effectiveContractStatus(
                      c.status,
                      c.endDate,
                      isFixedTerm(c.type, c.autoRenew)
                    );
                    return (
                      <p className={cn('text-xs font-mono', contractStatusText[eff])}>
                        {CONTRACT_STATUS_LABELS[eff]}
                      </p>
                    );
                  })()}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Receitas avulsas / Transações */}
      <div className="rounded-[24px] border border-white/10 bg-[#18181b] p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Receitas avulsas e lançamentos ({data.transactions.length})
          </h2>
          <Link
            href={`/cash-flow?new=income&clientId=${id}`}
            className="flex items-center gap-1.5 rounded-full bg-white/[0.05] hover:bg-white/10 border border-white/10 px-3 py-1.5 text-xs text-zinc-200 transition-colors"
          >
            <Plus className="h-3 w-3" />
            Novo lançamento
          </Link>
        </div>
        {data.transactions.length === 0 ? (
          <p className="text-sm text-zinc-500">
            Nenhum lançamento avulso. Use para mentoria/consultoria pontual, comissão por venda ou parcelas.
          </p>
        ) : (
          <div className="space-y-2">
            {data.transactions.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-2xl bg-white/[0.02] border border-white/[0.05] p-3.5 hover:bg-white/[0.04] transition-colors"
              >
                <div>
                  <p className="text-sm font-medium text-white">{t.description}</p>
                  <p className="text-xs text-zinc-500">
                    {t.category} · {new Date(t.date + 'T12:00:00').toLocaleDateString('pt-BR')}
                  </p>
                </div>
                <MaskedCurrency
                  amount={parseFloat(t.amount ?? '0')}
                  currency={(t.currency as Currency) ?? 'BRL'}
                  className={cn(
                    'text-sm font-semibold font-mono tabular-nums',
                    t.type === 'income' ? 'text-[#c8f560]' : 'text-[#b695f8]'
                  )}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Faturas */}
      <div className="rounded-[24px] border border-white/10 bg-[#18181b] p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Faturas ({data.invoices.length})
          </h2>
          <Link
            href={`/invoices/new?clientId=${id}`}
            className="flex items-center gap-1.5 rounded-full bg-white/[0.05] hover:bg-white/10 border border-white/10 px-3 py-1.5 text-xs text-zinc-200 transition-colors"
          >
            <Plus className="h-3 w-3" />
            Nova fatura
          </Link>
        </div>
        {data.invoices.length === 0 ? (
          <p className="text-sm text-zinc-500">Nenhuma fatura vinculada</p>
        ) : (
          <div className="space-y-2">
            {data.invoices.slice(0, 5).map((inv) => (
              <Link
                key={inv.id}
                href={`/invoices/${inv.id}`}
                className="flex items-center justify-between rounded-2xl bg-white/[0.02] border border-white/[0.05] p-3.5 hover:bg-white/[0.05] transition-colors"
              >
                <div>
                  <p className="text-sm font-medium font-mono text-white">
                    {inv.invoiceNumber ?? '—'}
                  </p>
                  <p className="text-xs text-zinc-500">
                    Venc. {new Date(inv.dueDate + 'T12:00:00').toLocaleDateString('pt-BR')}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-white font-mono tabular-nums">
                    {formatCurrency(
                      parseFloat(inv.amount ?? '0'),
                      (inv.currency as Currency) ?? 'BRL'
                    )}
                  </p>
                  <p className={cn('text-xs font-mono', invoiceStatusStyles[inv.status ?? 'draft'])}>
                    {invoiceStatusLabels[inv.status ?? 'draft']}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
