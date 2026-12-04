import { getClients, getContracts, getUninvoicedIncomeTransactions } from '@/lib/db/queries';
import NewInvoiceForm from '@/components/invoices/NewInvoiceForm';

export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<{ clientId?: string; contractId?: string }>;
}) {
  const { clientId, contractId } = await searchParams;
  const [clients, contractRows, avulsaRows] = await Promise.all([
    getClients(),
    getContracts(),
    getUninvoicedIncomeTransactions(),
  ]);

  const now = new Date();
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 5);
  const defaultDue = nextMonth.toISOString().split('T')[0]!;

  const contracts = contractRows.map(({ contract, clientName }) => ({
    id: contract.id,
    name: contract.name ?? null,
    type: contract.type,
    fixedAmount: contract.fixedAmount,
    startDate: contract.startDate,
    billingDay: contract.billingDay ?? 5,
    pricingSchedule: contract.pricingSchedule ?? null,
    currency: contract.currency ?? 'BRL',
    clientId: contract.clientId ?? null,
    clientName: clientName ?? null,
  }));

  const avulsas = avulsaRows.map(({ transaction, clientName }) => ({
    id: transaction.id,
    description: transaction.description,
    amount: transaction.amount,
    currency: transaction.currency ?? 'BRL',
    date: transaction.date,
    clientId: transaction.clientId ?? null,
    clientName: clientName ?? null,
  }));

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Nova Fatura</h1>
        <p className="text-sm text-zinc-400">O número será gerado automaticamente</p>
      </div>
      <NewInvoiceForm
        clients={clients}
        contracts={contracts}
        avulsas={avulsas}
        defaultClientId={clientId}
        defaultContractId={contractId}
        defaultDue={defaultDue}
      />
    </div>
  );
}
