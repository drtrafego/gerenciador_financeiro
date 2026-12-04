export const dynamic = "force-dynamic";

import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getContractById, getClients } from '@/lib/db/queries';
import { updateContractAction } from '../actions';
import { DeleteContractButton } from './delete-contract-button';
import { formatCurrency } from '@/lib/currency/format';
import type { Currency } from '@/lib/currency/format';
import { cn } from '@/lib/utils';
import { FileText } from 'lucide-react';
import {
  effectiveContractStatus,
  isFixedTerm,
  contractAmountFor,
  hasSteppedPricing,
  CONTRACT_STATUS_LABELS,
  CONTRACT_STATUS_STYLES,
} from '@/lib/contracts';
import PricingScheduleFields from '@/components/contracts/PricingScheduleFields';

const typeLabels: Record<string, string> = {
  fixed_fee: 'Fee Fixo',
  fixed_plus_percentage: 'Fixo + % sobre verba',
  project: 'Projeto',
};

export default async function ContractDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erroPdf?: string }>;
}) {
  const { id } = await params;
  const { erroPdf } = await searchParams;
  const [contract, clients] = await Promise.all([getContractById(id), getClients()]);
  if (!contract) notFound();

  const updateWithId = updateContractAction.bind(null, id);

  return (
    <div className="max-w-2xl space-y-6">
      {/* O upload recusa arquivo que não é PDF de verdade e arquivo acima de 4MB.
          A action devolve o motivo por aqui em vez de estourar erro genérico. */}
      {erroPdf && (
        <div className="rounded-lg border border-red-900 bg-red-950/50 px-4 py-3 text-sm text-red-300">
          {erroPdf}
        </div>
      )}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-white">
              {contract.name ?? typeLabels[contract.type] ?? contract.type}
            </h1>
            {(() => {
              const eff = effectiveContractStatus(contract.status, contract.endDate, isFixedTerm(contract.type, contract.autoRenew));
              return (
                <span className={cn('rounded-full border px-2.5 py-0.5 text-xs font-medium', CONTRACT_STATUS_STYLES[eff])}>
                  {CONTRACT_STATUS_LABELS[eff]}
                </span>
              );
            })()}
          </div>
          <p className="text-sm text-zinc-400">
            {(() => {
              const todayIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
              const currentAmt = contractAmountFor(contract, todayIso);
              const cur = (contract.currency as Currency) ?? 'BRL';
              return (
                <>
                  {formatCurrency(parseFloat(currentAmt ?? '0'), cur)}
                  {hasSteppedPricing(contract) && currentAmt !== contract.fixedAmount && (
                    <span className="ml-2 text-xs text-indigo-400">
                      (escalonado · depois {formatCurrency(parseFloat(contract.fixedAmount ?? '0'), cur)})
                    </span>
                  )}
                </>
              );
            })()}
            {contract.type === 'fixed_plus_percentage' && contract.percentage && (
              <> + {contract.percentage}% sobre verba</>
            )}
          </p>
        </div>
        <DeleteContractButton contractId={id} />
      </div>

      <form action={updateWithId} encType="multipart/form-data" className="space-y-5">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6 space-y-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs text-zinc-400 mb-1">Nome do Serviço</label>
              <input
                name="name"
                defaultValue={contract.name ?? ''}
                placeholder="Ex: Gestão de Tráfego Meta Ads, Google Ads..."
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs text-zinc-400 mb-1">Cliente *</label>
              <select
                name="clientId"
                required
                defaultValue={contract.clientId ?? ''}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Tipo</label>
              <select
                name="type"
                defaultValue={contract.type}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="fixed_fee">Fee Fixo</option>
                <option value="fixed_plus_percentage">Fixo + %</option>
                <option value="project">Projeto</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Moeda</label>
              <select
                name="currency"
                defaultValue={contract.currency ?? 'BRL'}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="BRL">BRL</option>
                <option value="USD">USD</option>
                <option value="ARS">ARS</option>
              </select>
            </div>

            <PricingScheduleFields
              defaultFixedAmount={contract.fixedAmount ?? ''}
              defaultSchedule={contract.pricingSchedule}
              startDate={contract.startDate}
              billingDay={contract.billingDay}
              compact
            />

            <div>
              <label className="block text-xs text-zinc-400 mb-1">% sobre verba</label>
              <input
                name="percentage"
                defaultValue={contract.percentage ?? ''}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Verba gerenciada</label>
              <input
                name="adBudget"
                defaultValue={contract.adBudget ?? ''}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Dia de cobrança</label>
              <input
                name="billingDay"
                type="number"
                min="1"
                max="31"
                defaultValue={String(contract.billingDay ?? 5)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Status</label>
              <select
                name="status"
                defaultValue={contract.status ?? 'active'}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="active">Ativo</option>
                <option value="paused">Pausado</option>
                <option value="cancelled">Cancelado</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Data início</label>
              <input
                name="startDate"
                type="date"
                required
                defaultValue={contract.startDate}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Data término</label>
              <input
                name="endDate"
                type="date"
                defaultValue={contract.endDate ?? ''}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="sm:col-span-2 flex items-center gap-2">
              <input
                id="autoRenew"
                name="autoRenew"
                type="checkbox"
                defaultChecked={contract.autoRenew}
                className="h-4 w-4 rounded border-zinc-700 bg-zinc-800 text-indigo-500"
              />
              <label htmlFor="autoRenew" className="text-sm text-zinc-300">
                Renovação automática (segue cobrando após a data de término, até cancelar)
              </label>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs text-zinc-400 mb-1">Descrição</label>
              <textarea
                name="description"
                rows={3}
                defaultValue={contract.description ?? ''}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs text-zinc-400 mb-1">
                Contrato em PDF
                <span className="text-zinc-600 font-normal ml-1">(deixe em branco para manter o atual)</span>
              </label>
              {/* Sem campo oculto com a URL atual de propósito: o servidor lê o
                  pdfUrl do banco na hora de salvar. Mandar de volta o valor lido
                  na renderização fazia duas abas abertas no mesmo contrato
                  reescreverem uma o arquivo da outra. */}
              <input
                name="pdfFile"
                type="file"
                accept="application/pdf"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-300 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-600 file:px-3 file:py-1 file:text-xs file:font-medium file:text-white hover:file:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {contract.pdfUrl && (
                <a
                  href={`/api/contracts/pdf?id=${contract.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 mt-2 text-xs text-indigo-400 hover:text-indigo-300"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Ver PDF atual
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="rounded-lg bg-indigo-500 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-600 transition-colors"
          >
            Salvar Alterações
          </button>
          <Link
            href="/contracts"
            className="rounded-lg border border-zinc-700 px-5 py-2.5 text-sm font-medium text-zinc-300 hover:bg-zinc-800 transition-colors"
          >
            Voltar
          </Link>
        </div>
      </form>
    </div>
  );
}
