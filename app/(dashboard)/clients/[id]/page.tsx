export const dynamic = "force-dynamic";

import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getClientWithDetails } from '@/lib/db/queries';
import { deleteClientAction, updateClientAction } from '../actions';
import { formatCurrency } from '@/lib/currency/format';
import type { Currency } from '@/lib/currency/format';
import { cn } from '@/lib/utils';
import { Mail, Phone, Pencil, FileText, Plus } from 'lucide-react';
import DeleteClientButton from '@/components/clients/DeleteClientButton';
import MaskedCurrency from '@/components/shared/MaskedCurrency';
import { CLIENT_SOURCES, sourceLabel } from '@/lib/clientSources';
import { effectiveContractStatus, isFixedTerm, contractAmountFor, hasSteppedPricing, CONTRACT_STATUS_LABELS } from '@/lib/contracts';

const contractStatusText: Record<string, string> = {
  active: 'text-green-400',
  paused: 'text-yellow-400',
  finished: 'text-blue-400',
  cancelled: 'text-zinc-400',
};

const statusStyles: Record<string, string> = {
  active: 'bg-green-500/10 text-green-400 border-green-500/20',
  inactive: 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20',
  overdue: 'bg-red-500/10 text-red-400 border-red-500/20',
};
const statusLabels: Record<string, string> = {
  active: 'Ativo',
  inactive: 'Inativo',
  overdue: 'Inadimplente',
};
const invoiceStatusStyles: Record<string, string> = {
  draft: 'text-zinc-400',
  sent: 'text-blue-400',
  paid: 'text-green-400',
  overdue: 'text-red-400',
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

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      {/* No celular o nome do cliente e o botão de excluir não dividem a mesma linha */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-400 font-bold">
            {data.name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">{data.name}</h1>
            {data.contactName && (
              <p className="text-sm text-zinc-400">{data.contactName}</p>
            )}
          </div>
          <span
            className={cn(
              'rounded-full border px-2.5 py-0.5 text-xs font-medium',
              statusStyles[data.status ?? 'active']
            )}
          >
            {statusLabels[data.status ?? 'active']}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <DeleteClientButton action={deleteWithId} />
        </div>
      </div>

      {/* Info + Edição */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Info */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5 space-y-3">
          <h2 className="text-sm font-medium text-zinc-400">Informações</h2>
          {data.email && (
            <div className="flex items-center gap-2 text-sm text-white">
              <Mail className="h-4 w-4 text-zinc-500" />
              {data.email}
            </div>
          )}
          {data.phone && (
            <div className="flex items-center gap-2 text-sm text-white">
              <Phone className="h-4 w-4 text-zinc-500" />
              {data.phone}
            </div>
          )}
          <div className="text-sm text-zinc-400">
            Moeda: <span className="text-white">{data.currency ?? 'BRL'}</span>
          </div>
          <div className="text-sm text-zinc-400">
            Origem: <span className="text-white">{sourceLabel(data.source)}</span>
          </div>
          {data.notes && (
            <div className="rounded-lg bg-zinc-800 p-3 text-sm text-zinc-300">
              {data.notes}
            </div>
          )}
        </div>

        {/* Editar */}
        <div className="lg:col-span-2 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <h2 className="text-sm font-medium text-zinc-400 mb-4">Editar Cliente</h2>
          <form action={updateWithId} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs text-zinc-400 mb-1">Nome *</label>
                <input
                  name="name"
                  required
                  defaultValue={data.name}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Contato</label>
                <input
                  name="contactName"
                  defaultValue={data.contactName ?? ''}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Email</label>
                <input
                  name="email"
                  type="email"
                  defaultValue={data.email ?? ''}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Telefone</label>
                <input
                  name="phone"
                  defaultValue={data.phone ?? ''}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Moeda</label>
                <select
                  name="currency"
                  defaultValue={data.currency ?? 'BRL'}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
                    className="h-4 w-4 rounded border-zinc-700 bg-zinc-800 text-indigo-500 focus:ring-indigo-500"
                  />
                  Cliente de teste (fora dos números)
                </label>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-zinc-400 mb-1">Origem do Cliente</label>
                <select
                  name="source"
                  defaultValue={data.source ?? ''}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Não informado</option>
                  {CLIENT_SOURCES.map((s) => (
                    <option key={s.code} value={s.code}>{s.label}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-zinc-400 mb-1">Observações</label>
                <textarea
                  name="notes"
                  rows={2}
                  defaultValue={data.notes ?? ''}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>
            </div>
            <button
              type="submit"
              className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-600 transition-colors"
            >
              Salvar Alterações
            </button>
          </form>
        </div>
      </div>

      {/* Contratos */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-medium text-zinc-400">
            Contratos ({data.contracts.length})
          </h2>
          <Link
            href={`/contracts/new?clientId=${id}`}
            className="flex items-center gap-1.5 rounded-lg bg-zinc-800 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-700 transition-colors"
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
                className="flex items-center justify-between rounded-lg p-3 hover:bg-zinc-800 transition-colors"
              >
                <div>
                  <p className="text-sm font-medium text-white capitalize">
                    {c.type.replace(/_/g, ' ')}
                  </p>
                  <p className="text-xs text-zinc-500">
                    Desde {new Date(c.startDate + 'T12:00:00').toLocaleDateString('pt-BR')}
                  </p>
                </div>
                <div className="text-right">
                  {(() => {
                    const todayIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
                    const currentAmt = contractAmountFor(c, todayIso);
                    return (
                      <>
                        <p className="text-sm font-semibold text-white">
                          {formatCurrency(parseFloat(currentAmt ?? '0'), (c.currency as Currency) ?? 'BRL')}
                        </p>
                        {hasSteppedPricing(c) && (
                          <p className="text-[11px] text-indigo-400">
                            Escalonado · fixo {formatCurrency(parseFloat(c.fixedAmount ?? '0'), (c.currency as Currency) ?? 'BRL')}
                          </p>
                        )}
                      </>
                    );
                  })()}
                  {(() => {
                    const eff = effectiveContractStatus(c.status, c.endDate, isFixedTerm(c.type, c.autoRenew));
                    return (
                      <p className={cn('text-xs', contractStatusText[eff])}>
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
      <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-medium text-zinc-400">
            Receitas avulsas e lançamentos ({data.transactions.length})
          </h2>
          {/* Leva para o fluxo de caixa e já abre o modal com este cliente
              selecionado. Sem from e sem to de propósito: quem vai lançar agora
              quer ver o mês corrente. Ao fechar o modal o usuário fica no fluxo
              de caixa, não volta para a ficha, e isso é aceito. */}
          <Link
            href={`/cash-flow?new=income&clientId=${id}`}
            className="flex items-center gap-1.5 rounded-lg bg-zinc-800 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-700 transition-colors"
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
                className="flex items-center justify-between rounded-lg p-3 hover:bg-zinc-800 transition-colors"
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
                    'text-sm font-semibold',
                    t.type === 'income' ? 'text-green-400' : 'text-red-400'
                  )}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Faturas */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-medium text-zinc-400">
            Faturas ({data.invoices.length})
          </h2>
          <Link
            href={`/invoices/new?clientId=${id}`}
            className="flex items-center gap-1.5 rounded-lg bg-zinc-800 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-700 transition-colors"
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
                className="flex items-center justify-between rounded-lg p-3 hover:bg-zinc-800 transition-colors"
              >
                <div>
                  <p className="text-sm font-medium text-white">{inv.invoiceNumber ?? '—'}</p>
                  <p className="text-xs text-zinc-500">
                    Venc. {new Date(inv.dueDate + 'T12:00:00').toLocaleDateString('pt-BR')}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-white">
                    {formatCurrency(parseFloat(inv.amount ?? '0'), (inv.currency as Currency) ?? 'BRL')}
                  </p>
                  <p className={cn('text-xs', invoiceStatusStyles[inv.status ?? 'draft'])}>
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
