"use client";

import { useState, useMemo, useEffect } from "react";
import {
  MoreHorizontal,
  Search,
  X,
  ArrowUpRight,
  ExternalLink,
  CheckCircle2,
  LayoutGrid,
  List,
} from "lucide-react";
import StatusBadge from "@/components/shared/StatusBadge";
import { formatCurrency } from "@/lib/currency/format";
import Link from "next/link";
import { markInvoicePaid } from "@/server/actions/invoices";
import { useRouter } from "next/navigation";
import { useValuesVisibility } from "@/lib/contexts/ValuesVisibilityContext";
import type { Currency } from "@/lib/currency/format";

const HIDDEN = "••••••";
const ACCENT = "oklch(0.89 0.2 128)";
const ACCENT2 = "oklch(0.74 0.12 300)";
const STAKE_INK = "oklch(0.24 0.06 135)";

const STATUSES = ["all", "draft", "sent", "paid", "overdue", "cancelled"];
const STATUS_LABELS: Record<string, string> = {
  all: "Todas",
  draft: "Rascunho",
  sent: "Enviado",
  paid: "Pago",
  overdue: "Em Atraso",
  cancelled: "Cancelado",
};

type ViewMode = "cards" | "table";

export default function InvoicesTable({ invoices }: { invoices: any[] }) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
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

  const summary = useMemo(() => {
    let paidCount = 0;
    let overdueCount = 0;
    let sentCount = 0;
    const paidByCur = new Map<string, number>();
    const overdueByCur = new Map<string, number>();
    const sentByCur = new Map<string, number>();

    for (const inv of invoices) {
      const cur = inv.currency ?? "BRL";
      const amt = Number(inv.amount || 0);
      if (inv.status === "paid") {
        paidCount++;
        paidByCur.set(cur, (paidByCur.get(cur) ?? 0) + amt);
      } else if (inv.status === "overdue") {
        overdueCount++;
        overdueByCur.set(cur, (overdueByCur.get(cur) ?? 0) + amt);
      } else if (inv.status === "sent") {
        sentCount++;
        sentByCur.set(cur, (sentByCur.get(cur) ?? 0) + amt);
      }
    }

    const fmtMap = (m: Map<string, number>) =>
      m.size === 0
        ? fmtAmount(0, "BRL")
        : Array.from(m.entries())
            .map(([c, v]) => fmtAmount(v, c))
            .join(" + ");

    return {
      total: invoices.length,
      paidCount,
      overdueCount,
      sentCount,
      paidStr: fmtMap(paidByCur),
      overdueStr: fmtMap(overdueByCur),
      sentStr: fmtMap(sentByCur),
    };
  }, [invoices, hidden]);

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
    <div className="flex flex-col gap-4">
      {/* ─── FAIXA BENTO DE FATURAS ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div
          className="rounded-[24px] p-5 space-y-1.5"
          style={{ background: ACCENT, color: STAKE_INK }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider opacity-75">
              Faturas Pagas
            </span>
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-mono font-semibold"
              style={{ background: "oklch(0.24 0.06 135 / 0.12)" }}
            >
              {summary.paidCount}
            </span>
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums">{summary.paidStr}</p>
        </div>

        <div className="rounded-[24px] border border-white/10 bg-[#18181b] p-5 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              Enviadas / Aguardando
            </span>
            <span className="rounded-full px-2.5 py-0.5 text-[11px] font-mono font-semibold bg-sky-500/15 text-sky-300">
              {summary.sentCount}
            </span>
          </div>
          <p className="text-2xl font-bold font-mono text-white tabular-nums">
            {summary.sentStr}
          </p>
        </div>

        <div className="rounded-[24px] border border-[#b695f8]/30 bg-[#18181b] p-5 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#d4c0fc]">
              Em Atraso
            </span>
            <span className="rounded-full px-2.5 py-0.5 text-[11px] font-mono font-semibold bg-[#b695f8]/15 text-[#b695f8]">
              {summary.overdueCount}
            </span>
          </div>
          <p
            className="text-2xl font-bold font-mono tabular-nums"
            style={{ color: ACCENT2 }}
          >
            {summary.overdueStr}
          </p>
        </div>
      </div>

      {/* Busca + Filtro + Totalizador + Modo */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
          <div className="relative sm:max-w-xs flex-1">
            <Search
              size={14}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nº fatura ou cliente..."
              className="w-full bg-[#18181b] border border-white/10 rounded-full pl-9 pr-3 py-2 text-xs sm:text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/30"
            />
          </div>

          <div className="flex items-center gap-1 bg-[#18181b] border border-white/10 rounded-full p-1 overflow-x-auto">
            {STATUSES.map((s) => (
              <button
                key={s}
                onClick={() => setFilter(s)}
                className={`flex-shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-all ${
                  filter === s
                    ? "bg-white text-zinc-950 font-semibold"
                    : "text-zinc-400 hover:text-zinc-100"
                }`}
              >
                {STATUS_LABELS[s]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 self-start lg:self-auto">
          <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono tabular-nums bg-[#18181b] border border-white/10 rounded-full px-3.5 py-2">
            <span>{filtered.length} fatura(s)</span>
            {totalsByCurrency.length > 0 && (
              <>
                <span className="text-zinc-600">·</span>
                <span className="text-white font-semibold">
                  {totalsByCurrency.map(([cur, sum]) => fmtAmount(sum, cur)).join(" + ")}
                </span>
              </>
            )}
          </div>

          <div className="inline-flex items-center bg-[#18181b] border border-white/10 rounded-full p-1">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`p-1.5 rounded-full transition-colors ${
                viewMode === "cards"
                  ? "bg-white text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
              title="Cards Bento"
            >
              <LayoutGrid size={14} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`p-1.5 rounded-full transition-colors ${
                viewMode === "table"
                  ? "bg-white text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
              title="Tabela"
            >
              <List size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* ─── CARDS BENTO (PADRÃO) ─── */}
      {viewMode === "cards" && (
        <>
          {filtered.length === 0 ? (
            <div className="rounded-[24px] border border-white/10 bg-[#18181b] p-12 text-center text-sm text-zinc-500">
              Nenhuma fatura encontrada
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filtered.map((inv) => (
                <div
                  key={inv.id}
                  onClick={() => setDrawerInv(inv)}
                  className="group rounded-[24px] border border-white/10 bg-[#18181b] p-5 flex flex-col justify-between gap-4 cursor-pointer transition-all hover:border-white/25 hover:-translate-y-0.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-[#c8f560]">
                        {inv.invoice_number}
                      </p>
                      <h3 className="text-sm font-semibold text-white truncate mt-0.5">
                        {inv.client_name ?? "Sem cliente"}
                      </h3>
                      <p className="text-[11px] text-zinc-500 capitalize">
                        {inv.type}
                      </p>
                    </div>
                    <StatusBadge status={inv.status} />
                  </div>

                  <div className="flex items-end justify-between gap-2">
                    <p className="text-2xl font-bold font-mono text-white tabular-nums">
                      {fmtAmount(Number(inv.amount), inv.currency ?? "BRL")}
                    </p>
                    <span className="text-xs font-mono text-zinc-400">
                      {inv.due_date
                        ? new Date(inv.due_date + "T12:00:00").toLocaleDateString("pt-BR")
                        : "—"}
                    </span>
                  </div>

                  <div
                    className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2 text-[11px]"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Link
                      href={`/invoice/${inv.id}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 text-zinc-400 hover:text-white transition-colors"
                    >
                      <ExternalLink size={11} />
                      <span>Link público</span>
                    </Link>

                    {inv.status !== "paid" && inv.status !== "cancelled" ? (
                      <button
                        type="button"
                        disabled={busyId === inv.id}
                        onClick={() => handleMarkPaid(inv.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#c8f560]/12 hover:bg-[#c8f560]/20 text-[#c8f560] font-semibold transition-colors"
                      >
                        <CheckCircle2 size={11} />
                        <span>{busyId === inv.id ? "..." : "Pagar"}</span>
                      </button>
                    ) : (
                      <Link
                        href={`/invoices/${inv.id}`}
                        className="inline-flex items-center gap-1 text-zinc-300 hover:text-white"
                      >
                        <span>Detalhes</span>
                        <ArrowUpRight size={11} />
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ─── TABELA (OPCIONAL NO TOGGLE) ─── */}
      {viewMode === "table" && (
        <div className="bg-[#18181b] border border-white/10 rounded-[24px] overflow-x-auto">
          <table className="w-full min-w-[700px]">
            <thead>
              <tr className="border-b border-white/10">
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
                    className="text-left px-4 py-3.5 text-[11px] font-medium text-zinc-500 uppercase tracking-wider"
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
                  className="border-b border-white/[0.05] last:border-0 hover:bg-white/[0.03] transition-colors cursor-pointer"
                >
                  <td className="px-4 py-3 text-sm font-mono text-[#c8f560]">
                    {inv.invoice_number}
                  </td>
                  <td className="px-4 py-3 text-sm text-zinc-200">
                    {inv.client_name ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-zinc-500 capitalize">
                    {inv.type}
                  </td>
                  <td className="px-4 py-3 text-sm font-semibold text-white font-mono tabular-nums">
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
                        className="text-zinc-500 hover:text-zinc-200 p-2 rounded-full hover:bg-white/10"
                      >
                        <MoreHorizontal size={14} />
                      </button>
                      {openMenu === inv.id && (
                        <div className="absolute right-0 top-8 bg-[#18181b] border border-white/10 rounded-xl shadow-2xl z-10 py-1 w-40">
                          <Link
                            href={`/invoices/${inv.id}`}
                            className="block px-3 py-2 text-xs text-zinc-300 hover:bg-white/5"
                          >
                            Ver detalhes
                          </Link>
                          {inv.status !== "paid" && (
                            <button
                              onClick={() => handleMarkPaid(inv.id)}
                              className="block w-full text-left px-3 py-2 text-xs text-[#c8f560] hover:bg-white/5"
                            >
                              Marcar como pago
                            </button>
                          )}
                          <Link
                            href={`/invoice/${inv.id}`}
                            target="_blank"
                            className="block px-3 py-2 text-xs text-zinc-300 hover:bg-white/5"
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
      )}

      {/* ─── SLIDE-OVER DRAWER BENTO DA FATURA ─── */}
      {drawerInv && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
          onClick={() => setDrawerInv(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#121214] border-l border-white/10 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="p-5 border-b border-white/10 flex items-start justify-between gap-3 bg-[#18181b]/80">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold font-mono text-[#c8f560]">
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
                className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div
                className="rounded-[20px] p-4 space-y-1"
                style={{ background: ACCENT, color: STAKE_INK }}
              >
                <p className="text-[10px] uppercase tracking-wider font-semibold opacity-75">
                  Valor da fatura
                </p>
                <p className="text-2xl font-bold font-mono tabular-nums">
                  {fmtAmount(Number(drawerInv.amount), drawerInv.currency ?? "BRL")}
                </p>
                <p className="text-xs font-medium opacity-75">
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
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold transition-transform active:scale-[0.98] disabled:opacity-50"
                    style={{ background: ACCENT, color: STAKE_INK }}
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
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[#18181b] hover:bg-white/10 border border-white/10 text-zinc-200 text-xs font-semibold transition-colors"
                >
                  <ExternalLink size={14} />
                  <span>Abrir fatura pública</span>
                </Link>

                <Link
                  href={`/invoices/${drawerInv.id}`}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[#18181b] hover:bg-white/10 border border-white/10 text-zinc-200 text-xs font-semibold transition-colors"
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
