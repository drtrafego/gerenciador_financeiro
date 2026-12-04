"use client";

import { useState, useEffect } from "react";
import {
  Search,
  MoreHorizontal,
  X,
  ArrowUpRight,
  PlusCircle,
  Mail,
  Phone,
  Tag,
} from "lucide-react";
import StatusBadge from "@/components/shared/StatusBadge";
import {
  formatCurrency,
  convertAmount,
  type Currency,
  type RatesMap,
} from "@/lib/currency/format";
import { useValuesVisibility } from "@/lib/contexts/ValuesVisibilityContext";
import { sourceLabel } from "@/lib/clientSources";
import Link from "next/link";

const HIDDEN = "••••••";

const MONTH_STATUS_BADGE: Record<
  "paid" | "pending" | "overdue" | "none",
  { label: string; cls: string }
> = {
  paid: {
    label: "Pago",
    cls: "bg-emerald-500/15 text-emerald-400 border-emerald-500/25",
  },
  pending: {
    label: "A vencer",
    cls: "bg-amber-500/15 text-amber-300 border-amber-500/25",
  },
  overdue: {
    label: "Em aberto",
    cls: "bg-rose-500/15 text-rose-400 border-rose-500/25",
  },
  none: {
    label: "Sem ciclo",
    cls: "bg-zinc-800 text-zinc-500 border-zinc-700",
  },
};

export default function ClientsTable({
  clients,
  displayCurrency = "BRL",
  rate = { usd_brl: 5.87, usd_ars: 1429 },
}: {
  clients: any[];
  displayCurrency?: Currency;
  rate?: RatesMap;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [drawerClient, setDrawerClient] = useState<any | null>(null);
  const { hidden } = useValuesVisibility();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerClient(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const fmtMrr = (brl: number) =>
    hidden
      ? HIDDEN
      : formatCurrency(convertAmount(brl, "BRL", displayCurrency, rate), displayCurrency);

  const filtered = clients.filter((c) => {
    const q = search.toLowerCase();
    const matchSearch =
      c.name.toLowerCase().includes(q) ||
      (c.contactName ?? "").toLowerCase().includes(q);
    const matchStatus = statusFilter === "all" || c.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="flex flex-col gap-3">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 sm:max-w-xs">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente..."
            className="w-full bg-zinc-800 border border-zinc-700 rounded-lg pl-9 pr-4 py-2 text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-300 focus:outline-none focus:border-indigo-500"
        >
          <option value="all">Todos os status</option>
          <option value="active">Ativos</option>
          <option value="overdue">Inadimplentes</option>
          <option value="inactive">Inativos</option>
        </select>
      </div>

      {/* Mobile cards */}
      <div className="flex flex-col gap-2 sm:hidden">
        {filtered.length === 0 && (
          <p className="text-center text-sm text-zinc-600 py-8">
            Nenhum cliente encontrado
          </p>
        )}
        {filtered.map((c) => {
          const ms =
            MONTH_STATUS_BADGE[
              (c.monthPaymentStatus as keyof typeof MONTH_STATUS_BADGE) ?? "none"
            ];
          return (
            <div
              key={c.id}
              onClick={() => setDrawerClient(c)}
              className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex items-center justify-between cursor-pointer hover:border-zinc-700 transition-colors"
            >
              <div className="min-w-0 pr-2">
                <p className="text-sm font-medium text-zinc-200 truncate">{c.name}</p>
                <p className="text-xs text-zinc-500 mt-0.5 truncate">
                  {c.contactName || "—"} · {c.currency}
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-xs font-semibold font-mono text-zinc-200 tabular-nums">
                    {fmtMrr(c.activeMrrBrl ?? 0)}
                  </span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${ms.cls}`}
                  >
                    {ms.label}
                  </span>
                </div>
              </div>
              <StatusBadge status={c.status} />
            </div>
          );
        })}
      </div>

      {/* Desktop table */}
      <div className="hidden sm:block bg-zinc-900 border border-zinc-800 rounded-xl overflow-x-auto">
        <table className="w-full min-w-[760px]">
          <thead>
            <tr className="border-b border-zinc-800">
              {["Cliente", "Contato", "MRR Ativo", "Mês Atual", "Status", ""].map((h) => (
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
                <td colSpan={6} className="text-center py-10 text-sm text-zinc-600">
                  Nenhum cliente encontrado
                </td>
              </tr>
            )}
            {filtered.map((c) => {
              const ms =
                MONTH_STATUS_BADGE[
                  (c.monthPaymentStatus as keyof typeof MONTH_STATUS_BADGE) ?? "none"
                ];
              return (
                <tr
                  key={c.id}
                  onClick={() => setDrawerClient(c)}
                  className="border-b border-zinc-800/50 hover:bg-zinc-800/30 transition-colors cursor-pointer"
                >
                  <td className="px-4 py-3">
                    <p className="text-sm font-medium text-zinc-200">{c.name}</p>
                    <p className="text-xs text-zinc-500">
                      {c.source ? sourceLabel(c.source) : c.notes?.slice(0, 38) || "—"}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-sm text-zinc-400">
                    {c.contactName ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-sm font-semibold font-mono text-zinc-200 tabular-nums whitespace-nowrap">
                    {fmtMrr(c.activeMrrBrl ?? 0)}
                    <span className="block text-[10px] font-normal text-zinc-500">
                      {c.activeContractsCount ?? 0} contrato(s) · {c.currency}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-medium ${ms.cls}`}
                    >
                      {ms.label}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <div className="relative">
                      <button
                        onClick={() => setOpenMenu(openMenu === c.id ? null : c.id)}
                        className="text-zinc-500 hover:text-zinc-300 p-2.5 -m-1.5 rounded hover:bg-zinc-700"
                      >
                        <MoreHorizontal size={14} />
                      </button>
                      {openMenu === c.id && (
                        <div className="absolute right-0 top-8 bg-zinc-800 border border-zinc-700 rounded-lg shadow-xl z-10 py-1 w-36">
                          <Link
                            href={`/clients/${c.id}`}
                            className="block px-3 py-2 text-xs text-zinc-300 hover:bg-zinc-700"
                          >
                            Ver detalhes
                          </Link>
                          <Link
                            href={`/cash-flow?new=income&clientId=${c.id}`}
                            className="block px-3 py-2 text-xs text-indigo-300 hover:bg-zinc-700"
                          >
                            Lançar entrada
                          </Link>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ─── SLIDE-OVER DRAWER DO CLIENTE ─── */}
      {drawerClient && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
          onClick={() => setDrawerClient(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-zinc-950 border-l border-zinc-800 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="p-5 border-b border-zinc-800 flex items-start justify-between gap-3 bg-zinc-900/60">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-white truncate">
                    {drawerClient.name}
                  </h3>
                  <StatusBadge status={drawerClient.status} />
                </div>
                <p className="text-xs text-zinc-400 mt-1">
                  {drawerClient.contactName || "Sem contato cadastrado"} · {drawerClient.currency}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerClient(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Resumo financeiro */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                    MRR Ativo
                  </p>
                  <p className="text-lg font-bold font-mono text-white tabular-nums mt-1">
                    {fmtMrr(drawerClient.activeMrrBrl ?? 0)}
                  </p>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    {drawerClient.activeContractsCount ?? 0} contrato(s) vigente(s)
                  </p>
                </div>

                <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                    Mês Atual
                  </p>
                  <div className="mt-2">
                    {(() => {
                      const ms =
                        MONTH_STATUS_BADGE[
                          (drawerClient.monthPaymentStatus as keyof typeof MONTH_STATUS_BADGE) ??
                            "none"
                        ];
                      return (
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-medium ${ms.cls}`}
                        >
                          {ms.label}
                        </span>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {/* Informações */}
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-3 text-xs">
                <div className="flex items-center gap-2 text-zinc-300">
                  <Mail size={14} className="text-zinc-500 shrink-0" />
                  <span className="truncate">{drawerClient.email || "Sem e-mail"}</span>
                </div>
                <div className="flex items-center gap-2 text-zinc-300">
                  <Phone size={14} className="text-zinc-500 shrink-0" />
                  <span>{drawerClient.phone || "Sem WhatsApp/telefone"}</span>
                </div>
                <div className="flex items-center gap-2 text-zinc-300">
                  <Tag size={14} className="text-zinc-500 shrink-0" />
                  <span>Origem: {sourceLabel(drawerClient.source)}</span>
                </div>
                {drawerClient.notes && (
                  <div className="pt-2 border-t border-zinc-800 text-zinc-400 leading-relaxed">
                    {drawerClient.notes}
                  </div>
                )}
              </div>

              {/* Ações rápidas */}
              <div className="space-y-2 pt-2">
                <Link
                  href={`/clients/${drawerClient.id}`}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
                >
                  <span>Abrir ficha completa / editar</span>
                  <ArrowUpRight size={14} />
                </Link>
                <Link
                  href={`/cash-flow?new=income&clientId=${drawerClient.id}`}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-semibold transition-colors"
                >
                  <PlusCircle size={14} />
                  <span>Lançar receita avulsa para este cliente</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
