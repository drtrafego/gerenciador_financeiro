export const dynamic = "force-dynamic";

import { db } from "@/lib/db";
import { clients, contracts, paymentConfirmations } from "@/lib/db/schema";
import { and, desc, eq, gte, lte } from "drizzle-orm";
import ClientsTable from "@/components/clients/ClientsTable";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getDisplaySettings } from "@/lib/db/queries";
import { todayBrt } from "@/lib/period";
import { contractAmountFor, isContractEarning, isFixedTerm } from "@/lib/contracts";
import { canonicalDueDateFor } from "@/lib/billing/schedule";
import { convertAmount, type Currency } from "@/lib/currency/format";

export default async function ClientsPage() {
  const today = todayBrt();
  const monthStart = `${today.slice(0, 7)}-01`;
  const monthEnd = canonicalDueDateFor(today, 31);

  const [clientList, activeContracts, confirmations, display] = await Promise.all([
    db.select().from(clients).orderBy(desc(clients.createdAt)),
    db.select().from(contracts).where(eq(contracts.status, "active")),
    db
      .select({
        contractId: paymentConfirmations.contractId,
        dueDate: paymentConfirmations.dueDate,
      })
      .from(paymentConfirmations)
      .where(
        and(
          gte(paymentConfirmations.dueDate, monthStart),
          lte(paymentConfirmations.dueDate, monthEnd)
        )
      ),
    getDisplaySettings(),
  ]);

  const confirmedSet = new Set(
    confirmations.map((c) => `${c.contractId}|${c.dueDate}`)
  );

  const contractsByClient = new Map<string, typeof activeContracts>();
  for (const c of activeContracts) {
    if (!c.clientId) continue;
    const list = contractsByClient.get(c.clientId) ?? [];
    list.push(c);
    contractsByClient.set(c.clientId, list);
  }

  const enrichedClients = clientList.map((client) => {
    const cliContracts = contractsByClient.get(client.id) ?? [];
    let activeMrrBrl = 0;
    let activeContractsCount = 0;
    let hasOverdue = false;
    let hasPending = false;
    let hasPaid = false;

    for (const c of cliContracts) {
      if (!isContractEarning(c.status, c.endDate, isFixedTerm(c.type, c.autoRenew))) {
        continue;
      }
      if (c.startDate <= today && (c.endDate == null || c.endDate >= today)) {
        activeContractsCount += 1;
        activeMrrBrl += convertAmount(
          parseFloat(contractAmountFor(c, today) ?? "0"),
          (c.currency ?? "BRL") as Currency,
          "BRL",
          display.rate
        );
      }

      const due = canonicalDueDateFor(today, c.billingDay ?? 5);
      if (due >= c.startDate && (c.endDate == null || due <= c.endDate)) {
        if (confirmedSet.has(`${c.id}|${due}`)) {
          hasPaid = true;
        } else if (due <= today) {
          hasOverdue = true;
        } else {
          hasPending = true;
        }
      }
    }

    const monthPaymentStatus: "paid" | "pending" | "overdue" | "none" = hasOverdue
      ? "overdue"
      : hasPending
      ? "pending"
      : hasPaid
      ? "paid"
      : "none";

    return {
      ...client,
      activeMrrBrl,
      activeContractsCount,
      monthPaymentStatus,
    };
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-zinc-200 hidden sm:block">
          Todos os Clientes
        </h2>
        <Link
          href="/clients/new"
          className="ml-auto flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        >
          <Plus size={14} />
          <span className="hidden sm:inline">Novo Cliente</span>
          <span className="sm:hidden">Novo</span>
        </Link>
      </div>
      <ClientsTable
        clients={enrichedClients}
        displayCurrency={display.displayCurrency}
        rate={display.rate}
      />
    </div>
  );
}
