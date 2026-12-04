export const dynamic = "force-dynamic";

import PersonalCategoriesClient from "@/components/personal/PersonalCategoriesClient";
import { getDashboardData } from "@/lib/db/queries";
import { resolvePeriod } from "@/lib/period";
import {
  getPersonalCustomTransactions,
  getPersonalDeletedIds,
  getPersonalCategories,
  deduplicateTransactions,
  PersonalTransaction,
} from "@/lib/agent/services/personalTransactions";
import { PERSONAL_TRANSACTIONS } from "@/lib/transactionData";

export default async function PersonalCategoriesPage() {
  const { from, to } = resolvePeriod({});
  const [data, customTxs, deletedSet, customCategories] = await Promise.all([
    getDashboardData(from, to),
    getPersonalCustomTransactions(),
    getPersonalDeletedIds(),
    getPersonalCategories(),
  ]);

  const allMerged = [...customTxs, ...(PERSONAL_TRANSACTIONS as any[])].filter(
    (t) => !deletedSet.has(t.id)
  );
  const serverTxs: PersonalTransaction[] = deduplicateTransactions(allMerged);

  return (
    <PersonalCategoriesClient
      displayCurrency={data.displayCurrency}
      rate={data.rate}
      initialTransactions={serverTxs}
      initialCategories={customCategories.length > 0 ? customCategories : undefined}
    />
  );
}
