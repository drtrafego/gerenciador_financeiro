export const dynamic = "force-dynamic";

import { db } from "@/lib/db";
import { invoices, clients } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import InvoicesTable from "@/components/invoices/InvoicesTable";
import Link from "next/link";
import { Plus } from "lucide-react";

export default async function InvoicesPage() {
  const data = await db
    .select({
      id: invoices.id,
      invoice_number: invoices.invoiceNumber,
      amount: invoices.amount,
      currency: invoices.currency,
      status: invoices.status,
      due_date: invoices.dueDate,
      type: invoices.type,
      client_name: clients.name,
    })
    .from(invoices)
    .leftJoin(clients, eq(invoices.clientId, clients.id))
    .orderBy(desc(invoices.createdAt));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg sm:text-xl font-semibold text-white tracking-tight">
            Faturas & Propostas
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Emitidas, pagas, em aberto e links públicos de cobrança
          </p>
        </div>
        <Link
          href="/invoices/new"
          className="ml-auto inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-transform active:scale-[0.98]"
          style={{ background: "oklch(0.89 0.2 128)", color: "#18240c" }}
        >
          <Plus size={14} />
          <span>Nova Fatura</span>
        </Link>
      </div>
      <InvoicesTable invoices={data} />
    </div>
  );
}
