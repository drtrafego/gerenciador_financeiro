"use client";

import { useState, useMemo, useEffect } from "react";
import {
  MoreHorizontal,
  Eye,
  Search,
  X,
  ArrowUpRight,
  ExternalLink,
  CheckCircle2,
} from "lucide-react";
import StatusBadge from "@/components/shared/StatusBadge";
import { formatCurrency } from "@/lib/currency/format";
import Link from "next/link";
import { markInvoicePaid } from "@/server/actions/invoices";
import { useRouter } from "next/navigation";
import { useValuesVisibility } from "@/lib/contexts/ValuesVisibilityContext";
import type { Currency } from "@/lib/currency/format";

const HIDDEN = "••••••";

const STATUSES = ["all", "draft", "sent", "paid", "overdue", "cancelled"];
const STATUS_LABELS: Record<string, string> = {
  all: "Todas",
  draft: "Rascunho",
  sent: "Enviado",
  paid: "Pago",
  overdue: "Em Atraso",
  cancelled: "Cancelado",
};

export default function InvoicesTable({ invoices }: { invoices: any[] }) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [drawerInv, setDrawerInv] = useState<any | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const router = useRouter();
  const { hidden } = useValuesVisibility();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerInv(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const fmtAmount = (amount: number, currency: string = "BRL") =>
    hidden ? HIDDEN : formatCurrency(amount, currency as Currency);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((i) => {
      if (filter !== "all" && i.status !== filter) return false;
      if (q) {
        const num = (i.invoice_number ?? "").toLowerCase();
        const cli = (i.client_name ?? "").toLowerCase();
        if (!num.includes(q) && !cli.includes(q)) return false;
      }
      return true;
    });
  }, [invoices, filter, search]);

  const totalsByCurrency = useMemo(() => {
    const map = new Map<string, number>();
    for (const inv of filtered) {
      const cur = inv.currency ?? "BRL";
      map.set(cur, (map.get(cur) ?? 0) + Number(inv.amount || 0));
    }
    return Array.from(map.entries());
  }, [filtered]);

  const handleMarkPaid = async (id: string) => {
    setBusyId(id);
    try {
      await markInvoicePaid(id);
      router.refresh();
      setOpenMenu(null);
      setDrawerInv((prev: any) => (prev?.id === id ? { ...prev, status: "paid" } : prev));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Busca + Filtro + Totalizador */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
          <div className="relative sm:max-w-xs flex-1">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nº fatura ou cliente..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center gap-1 bg-zinc-800 rounded-lg p-1 overflow-x-auto">
            {STATUSES.map((s) => (
              <button
                key={s}
                onClick={() => setFilter(s)}
                className={`flex-shrink-0 inline-flex items-center h-10 sm:h-auto px-3 sm:py-1.5 rounded-md text-xs font-medium transition-all ${
                  filter === s
                    ? "bg-zinc-700 text-zinc-200"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {STATUS_LABELS[s]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono tabular-nums bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 self-start lg:self-auto">
          <span>{filtered.length} fatura(s)</span>
          {totalsByCurrency.length > 0 && (
            <>
              <span className="text-zinc-600">·</span>
              <span className="text-zinc-200 font-semibold">
                {totalsByCurrency
                  .map(([cur, sum]) => fmtAmount(sum, cur))
                  .join(" + ")}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Mobile cards */}
      <div className="flex flex-col gap-2 sm:hidden">
        {filtered.length === 0 && (
          <p className="text-center text-sm text-zinc-600 py-8">
            Nenhuma fatura encontrada
          </p>
        )}
        {filtered.map((inv) => (
          <div
            key={inv.id}
            onClick={() => setDrawerInv(inv)}
            className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 cursor-pointer hover:border-zinc-700 transition-colors"
          >
            <div className="flex items-start justify-between mb-2">
              <div>
                <p className="text-xs font-mono text-indigo-400">
                  {inv.invoice_number}
                </p>
                <p className="text-sm font-medium text-zinc-200 mt-0.5">
                  {inv.client_name}
                </p>
              </div>
              <StatusBadge status={inv.status} />
            </div>
            <div className="flex items-center justify-between mt-3">
              <span className="text-base font-bold text-zinc-100 font-mono tabular-nums">
                {fmtAmount(Number(inv.amount), inv.currency ?? "BRL")}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-500">
                  Vence:{" "}
                  {inv.due_date
                    ? new Date(inv.due_date + "T12:00:00").toLocaleDateString("pt-BR")
                    : "—"}
                </span>
                <Link
                  href={`/invoices/${inv.id}`}
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`Ver fatura ${inv.invoice_number}`}
                  className="text-zinc-500 hover:text-zinc-300 flex h-10 w-10 items-center justify-center -my-2.5 -mr-2.5"
                >
                  <Eye size={14} />
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop table */}
      <div className="hidden sm:block bg-zinc-900 border border-zinc-800 rounded-xl overflow-x-auto">
        <table className="w-full min-w-[700px]">
          <thead>
            <tr className="border-b border-zinc-800">
              {[
                "Nº Fatura",
                "Cliente",
                "Tipo",
                "Valor",
                "Vencimento",
                "Status",
                "Ações",
              ].map((h) => (
                <th
                  key={h}
                  className="text-left px-4 py-3 text-xs font-medium text-zinc-500 uppercase tracking-wide"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="text-center py-10 text-sm text-zinc-600">
                  Nenhuma fatura encontrada
                </td>
              </tr>
            )}
            {filtered.map((inv) => (
              <tr
                key={inv.id}
                onClick={() => setDrawerInv(inv)}
                className="border-b border-zinc-800/50 hover:bg-zinc-800/30 transition-colors cursor-pointer"
              >
                <td className="px-4 py-3 text-sm font-mono text-indigo-400">
                  {inv.invoice_number}
                </td>
                <td className="px-4 py-3 text-sm text-zinc-200">
                  {inv.client_name ?? "—"}
                </td>
                <td className="px-4 py-3 text-xs text-zinc-500 capitalize">
                  {inv.type}
                </td>
                <td className="px-4 py-3 text-sm font-semibold text-zinc-200 font-mono tabular-nums">
                  {fmtAmount(Number(inv.amount), inv.currency ?? "BRL")}
                </td>
                <td className="px-4 py-3 text-sm text-zinc-400 font-mono">
                  {inv.due_date
                    ? new Date(inv.due_date + "T12:00:00").toLocaleDateString("pt-BR")
                    : "—"}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={inv.status} />
                </td>
                <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                  <div className="relative">
                    <button
                      onClick={() =>
                        setOpenMenu(openMenu === inv.id ? null : inv.id)
                      }
                      className="text-zinc-500 hover:text-zinc-300 p-2.5 -m-1.5 rounded hover:bg-zinc-700"
                    >
                      <MoreHorizontal size={14} />
                    </button>
                    {openMenu === inv.id && (
                      <div className="absolute right-0 top-8 bg-zinc-800 border border-zinc-700 rounded-lg shadow-xl z-10 py-1 w-40">
                        <Link
                          href={`/invoices/${inv.id}`}
                          className="block px-3 py-2 text-xs text-zinc-300 hover:bg-zinc-700"
                        >
                          Ver detalhes
                        </Link>
                        {inv.status !== "paid" && (
                          <button
                            onClick={() => handleMarkPaid(inv.id)}
                            className="block w-full text-left px-3 py-2 text-xs text-green-400 hover:bg-zinc-700"
                          >
                            Marcar como pago
                          </button>
                        )}
                        <Link
                          href={`/invoice/${inv.id}`}
                          target="_blank"
                          className="block px-3 py-2 text-xs text-zinc-300 hover:bg-zinc-700"
                        >
                          Ver fatura pública
                        </Link>
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ─── SLIDE-OVER DRAWER DA FATURA ─── */}
      {drawerInv && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
          onClick={() => setDrawerInv(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-zinc-950 border-l border-zinc-800 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="p-5 border-b border-zinc-800 flex items-start justify-between gap-3 bg-zinc-900/60">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold font-mono text-indigo-400">
                    {drawerInv.invoice_number}
                  </h3>
                  <StatusBadge status={drawerInv.status} />
                </div>
                <p className="text-xs text-zinc-400 mt-1">
                  {drawerInv.client_name ?? "Sem cliente"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerInv(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-1">
                <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                  Valor da fatura
                </p>
                <p className="text-2xl font-bold font-mono text-white tabular-nums">
                  {fmtAmount(Number(drawerInv.amount), drawerInv.currency ?? "BRL")}
                </p>
                <p className="text-xs text-zinc-500">
                  Vencimento:{" "}
                  {drawerInv.due_date
                    ? new Date(drawerInv.due_date + "T12:00:00").toLocaleDateString(
                        "pt-BR"
                      )
                    : "—"}
                </p>
              </div>

              <div className="space-y-2">
                {drawerInv.status !== "paid" && (
                  <button
                    type="button"
                    disabled={busyId === drawerInv.id}
                    onClick={() => handleMarkPaid(drawerInv.id)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                  >
                    <CheckCircle2 size={14} />
                    <span>
                      {busyId === drawerInv.id
                        ? "Confirmando..."
                        : "Marcar como pago"}
                    </span>
                  </button>
                )}

                <Link
                  href={`/invoice/${drawerInv.id}`}
                  target="_blank"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-semibold transition-colors"
                >
                  <ExternalLink size={14} />
                  <span>Abrir fatura pública</span>
                </Link>

                <Link
                  href={`/invoices/${drawerInv.id}`}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
                >
                  <span>Abrir página completa</span>
                  <ArrowUpRight size={14} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
