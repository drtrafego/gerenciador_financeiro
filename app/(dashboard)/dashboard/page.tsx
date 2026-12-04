export const dynamic = "force-dynamic";

import { getDashboardData } from "@/lib/db/queries";
import PeriodBar from "@/components/shared/PeriodBar";
import { resolvePeriod, formatPeriodLabel } from "@/lib/period";
import BusinessBentoDashboard from "@/components/dashboard/BusinessBentoDashboard";
import DashboardViewContainer from "@/components/dashboard/DashboardViewContainer";
import { stackServerApp } from "@/stack/server";
import {
  getPersonalCustomTransactions,
  getPersonalDeletedIds,
  getPersonalCategories,
  deduplicateTransactions,
  PersonalTransaction,
} from "@/lib/agent/services/personalTransactions";
import { PERSONAL_TRANSACTIONS } from "@/lib/transactionData";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; month?: string; year?: string }>;
}) {
  const sp = await searchParams;
  const period = resolvePeriod(sp);
  const { from, to } = period;
  const data = await getDashboardData(from, to);

  let userEmail = "";
  let userName = "";
  try {
    const stackUser = await stackServerApp.getUser();
    userEmail = stackUser?.primaryEmail || "";
    userName = stackUser?.displayName || "";
  } catch {}

  const isAmanda = userEmail.toLowerCase().includes("amanda");
  const currentUser = {
    email: userEmail,
    name: userName || (isAmanda ? "Amanda" : "Gastão"),
    role: (isAmanda ? "Amanda" : "Gastão") as "Amanda" | "Gastão",
  };

  const [customTxs, deletedSet, customCategories] = await Promise.all([
    getPersonalCustomTransactions(),
    getPersonalDeletedIds(),
    getPersonalCategories(),
  ]);

  const allMerged = [...customTxs, ...(PERSONAL_TRANSACTIONS as any[])].filter(
    (t) => !deletedSet.has(t.id)
  );
  const serverTxs: PersonalTransaction[] = deduplicateTransactions(allMerged);

  const periodBalance = data.periodReceived - data.periodExpense;
  const periodLabel = formatPeriodLabel(period);
  const comparadoCom = formatPeriodLabel(data.previousPeriod);

  return (
    <DashboardViewContainer
      displayCurrency={data.displayCurrency}
      rate={data.rate}
      initialTransactions={serverTxs}
      initialCategories={customCategories.length > 0 ? customCategories : undefined}
      currentUser={currentUser}
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h1 className="text-lg font-semibold text-zinc-200">Visão geral da Empresa</h1>
        </div>

        <PeriodBar from={from} to={to} />

        <BusinessBentoDashboard
          userName={currentUser.name}
          from={from}
          to={to}
          periodLabel={periodLabel}
          comparadoCom={comparadoCom}
          displayCurrency={data.displayCurrency}
          rate={data.rate}
          received={data.periodReceived}
          toReceive={data.periodToReceive}
          expense={data.periodExpense}
          balance={periodBalance}
          mrr={data.mrr}
          activeClients={data.activeClients}
          contratosNovos={data.contratosNovos}
          contratosEncerrados={data.contratosEncerrados}
          steppedActiveCount={data.steppedActiveCount}
          overdueClients={data.overdueClients}
          overdueAmount={data.overdueAmount}
          previous={data.previous}
          dailyPulse={data.dailyPulse}
          chartData={data.chartData}
          chartCurrency={data.chartCurrency}
          sourceBreakdown={data.sourceBreakdown}
          sourceTrendData={data.sourceTrendData}
          sourceSeries={data.sourceSeries}
          recentInvoices={data.recentInvoices}
          overdueInvoices={data.overdueInvoices}
          upcomingInvoices={data.upcomingInvoices}
          expiringContracts={data.expiringContracts}
        />
      </div>
    </DashboardViewContainer>
  );
}
