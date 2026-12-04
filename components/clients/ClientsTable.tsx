"use client";

import * as React from "react";
import { useState, useEffect, useMemo } from "react";
import {
  Search,
  MoreHorizontal,
  X,
  ArrowUpRight,
  PlusCircle,
  Mail,
  Phone,
  Tag,
  LayoutGrid,
  List,
  MessageCircle,
  SlidersHorizontal,
} from "lucide-react";
import StatusBadge from "@/components/shared/StatusBadge";
import {
  formatCurrency,
  convertAmount,
  type Currency,
  type RatesMap,
} from "@/lib/currency/format";
import { useValuesVisibility } from "@/lib/contexts/ValuesVisibilityContext";
import { sourceLabel, CLIENT_SOURCES, NONE_COLOR } from "@/lib/clientSources";
import Link from "next/link";

const HIDDEN = "••••••";
const ACCENT = "oklch(0.89 0.2 128)";
const ACCENT2 = "oklch(0.74 0.12 300)";
const STAKE_INK = "oklch(0.24 0.06 135)";
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

const SOURCE_HEX: Record<string, string> = Object.fromEntries([
  ...CLIENT_SOURCES.map((s) => [s.code, s.color]),
  ["none", NONE_COLOR],
]);

const MONTH_STATUS_BADGE: Record<
  "paid" | "pending" | "overdue" | "none",
  { label: string; cls: string }
> = {
  paid: {
    label: "Pago",
    cls: "bg-[#c8f560]/12 text-[#c8f560] border-[#c8f560]/25",
  },
  pending: {
    label: "A vencer",
    cls: "bg-amber-500/15 text-amber-300 border-amber-500/25",
  },
  overdue: {
    label: "Em aberto",
    cls: "bg-[#b695f8]/15 text-[#b695f8] border-[#b695f8]/30",
  },
  none: {
    label: "Sem ciclo",
    cls: "bg-zinc-800/70 text-zinc-500 border-white/10",
  },
};

type QuickFilter = "all" | "active" | "overdue_month" | "pending_month" | "inactive";
type SortBy = "mrr" | "name" | "status";
type ViewMode = "cards" | "table";

function waLink(phone?: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}`;
}

function useCountUp(target: number, enabled: boolean, duration = 900) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      setV(target * (1 - Math.pow(1 - p, 4)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, enabled, duration]);
  return enabled ? v : target;
}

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
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("all");
  const [sortBy, setSortBy] = useState<SortBy>("mrr");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [drawerClient, setDrawerClient] = useState<any | null>(null);
  const [hoverSource, setHoverSource] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const { hidden } = useValuesVisibility();

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerClient(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toDisp = (brl: number) =>
    convertAmount(brl, "BRL", displayCurrency, rate);

  const fmtMrr = (brl: number) =>
    hidden ? HIDDEN : formatCurrency(toDisp(brl), displayCurrency);

  // ─── Agregações para a faixa Bento ───
  const summary = useMemo(() => {
    const nonTest = clients.filter((c) => !c.isTest);
    const totalMrrBrl = nonTest.reduce((s, c) => s + (c.activeMrrBrl || 0), 0);
    const payingCount = nonTest.filter((c) => (c.activeMrrBrl || 0) > 0).length;
    const avgTicketBrl = payingCount > 0 ? totalMrrBrl / payingCount : 0;

    const activeCount = clients.filter((c) => c.status === "active").length;
    const overdueMonthCount = clients.filter(
      (c) => c.monthPaymentStatus === "overdue"
    ).length;
    const pendingMonthCount = clients.filter(
      (c) => c.monthPaymentStatus === "pending"
    ).length;
    const paidMonthCount = clients.filter(
      (c) => c.monthPaymentStatus === "paid"
    ).length;
    const inactiveCount = clients.filter((c) => c.status === "inactive").length;

    const bySource = new Map<string, { code: string; count: number; mrrBrl: number }>();
    for (const c of nonTest) {
      const code = c.source || "none";
      const cur = bySource.get(code) ?? { code, count: 0, mrrBrl: 0 };
      cur.count += 1;
      cur.mrrBrl += c.activeMrrBrl || 0;
      bySource.set(code, cur);
    }
    const sources = Array.from(bySource.values()).sort(
      (a, b) => b.count - a.count || b.mrrBrl - a.mrrBrl
    );

    const cycleTotal = paidMonthCount + pendingMonthCount + overdueMonthCount;
    const paidPct = cycleTotal > 0 ? Math.round((paidMonthCount / cycleTotal) * 100) : 100;

    return {
      totalClients: clients.length,
      nonTestCount: nonTest.length,
      totalMrrBrl,
      payingCount,
      avgTicketBrl,
      activeCount,
      overdueMonthCount,
      pendingMonthCount,
      paidMonthCount,
      inactiveCount,
      sources,
      paidPct,
    };
  }, [clients]);

  const shownTotalMrrDisp = useCountUp(toDisp(summary.totalMrrBrl), !hidden);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = clients.filter((c) => {
      if (q) {
        const matchName = c.name.toLowerCase().includes(q);
        const matchContact = (c.contactName ?? "").toLowerCase().includes(q);
        const matchSrc = sourceLabel(c.source).toLowerCase().includes(q);
        if (!matchName && !matchContact && !matchSrc) return false;
      }
      if (quickFilter === "active") return c.status === "active";
      if (quickFilter === "overdue_month") return c.monthPaymentStatus === "overdue";
      if (quickFilter === "pending_month") return c.monthPaymentStatus === "pending";
      if (quickFilter === "inactive") return c.status === "inactive";
      return true;
    });

    const sorted = [...list];
    if (sortBy === "mrr") {
      sorted.sort((a, b) => (b.activeMrrBrl || 0) - (a.activeMrrBrl || 0) || a.name.localeCompare(b.name, "pt-BR"));
    } else if (sortBy === "name") {
      sorted.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    } else {
      const rank = { overdue: 0, pending: 1, paid: 2, none: 3 } as const;
      sorted.sort(
        (a, b) =>
          (rank[a.monthPaymentStatus as keyof typeof rank] ?? 3) -
          (rank[b.monthPaymentStatus as keyof typeof rank] ?? 3)
      );
    }
    return sorted;
  }, [clients, search, quickFilter, sortBy]);

  return (
    <div className="flex flex-col gap-4">
      {/* ─── FAIXA BENTO DE RESUMO DA CARTEIRA ─── */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* Tile 1 (2 cols): Carteira & Canais de Aquisição */}
        <section className="md:col-span-2 rounded-[26px] border border-white/10 bg-[#18181b] p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                Base cadastrada
              </p>
              <div className="flex items-baseline gap-2.5 mt-0.5">
                <p className="text-3xl sm:text-4xl font-semibold text-white font-mono tabular-nums">
                  {summary.totalClients}
                </p>
                <span className="text-xs text-zinc-400">
                  {summary.activeCount} ativos · {summary.payingCount} pagantes recorrentes
                </span>
              </div>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                Ticket médio recorrente
              </p>
              <p className="text-xl font-semibold text-zinc-100 font-mono tabular-nums mt-0.5">
                {fmtMrr(summary.avgTicketBrl)}
              </p>
            </div>
          </div>

          {/* Barra segmentada por canal */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>Distribuição por canal de origem</span>
              {hoverSource && (() => {
                const s = summary.sources.find((x) => x.code === hoverSource);
                if (!s) return null;
                return (
                  <span className="font-mono text-zinc-200 tabular-nums">
                    {sourceLabel(s.code === "none" ? null : s.code)}: {s.count} cli. · {fmtMrr(s.mrrBrl)}
                  </span>
                );
              })()}
            </div>

            {summary.nonTestCount > 0 ? (
              <div
                className="flex gap-1 h-7"
                onMouseLeave={() => setHoverSource(null)}
              >
                {summary.sources.map((s) => {
                  const pct = (s.count / summary.nonTestCount) * 100;
                  const hex = SOURCE_HEX[s.code] || "#6366f1";
                  return (
                    <div
                      key={s.code}
                      onMouseEnter={() => setHoverSource(s.code)}
                      style={{
                        flexBasis: mounted ? `${Math.max(pct, 6)}%` : "20%",
                        background: hex,
                        opacity: hoverSource === null || hoverSource === s.code ? 1 : 0.28,
                        transition: `flex-basis 900ms ${EASE}, opacity 180ms ease`,
                      }}
                      className="rounded-lg h-full"
                    />
                  );
                })}
              </div>
            ) : (
              <div className="h-7 rounded-lg bg-zinc-900 border border-white/5" />
            )}

            <div className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5">
              {summary.sources.map((s) => {
                const hex = SOURCE_HEX[s.code] || "#6366f1";
                return (
                  <span
                    key={s.code}
                    onMouseEnter={() => setHoverSource(s.code)}
                    onMouseLeave={() => setHoverSource(null)}
                    className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400 cursor-default"
                  >
                    <span className="w-2 h-2 rounded-full" style={{ background: hex }} />
                    <span>{sourceLabel(s.code === "none" ? null : s.code)}</span>
                    <span className="font-mono text-zinc-500">{s.count}</span>
                  </span>
                );
              })}
            </div>
          </div>
        </section>

        {/* Tile 2 (1 col): MRR da Carteira em Acento Verde-Limão */}
        <section
          className="rounded-[26px] p-5 flex flex-col justify-between gap-4"
          style={{ background: ACCENT, color: STAKE_INK }}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold opacity-75">MRR da Carteira</h3>
            <span
              className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold font-mono"
              style={{ background: "oklch(0.24 0.06 135 / 0.12)" }}
            >
              Vigente hoje
            </span>
          </div>

          <div>
            <p className="text-3xl font-bold font-mono tabular-nums tracking-tight leading-none">
              {hidden ? HIDDEN : formatCurrency(shownTotalMrrDisp, displayCurrency)}
            </p>
            <p className="text-xs font-medium opacity-75 mt-2">
              {summary.payingCount} cliente(s) sustentam a recorrência
            </p>
          </div>

          <div
            className="rounded-2xl p-3 text-xs space-y-1"
            style={{ background: "oklch(0.24 0.06 135 / 0.1)" }}
          >
            <div className="flex justify-between font-semibold">
              <span className="opacity-75">Contratos ativos</span>
              <span className="font-mono tabular-nums">
                {clients.reduce((s, c) => s + (c.activeContractsCount || 0), 0)}
              </span>
            </div>
          </div>
        </section>

        {/* Tile 3 (1 col): Ciclo do Mês Atual */}
        <section className="rounded-[26px] border border-white/10 bg-[#18181b] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-medium text-zinc-400">Ciclo do mês atual</h3>
            <span className="text-xs font-mono font-semibold text-zinc-200 tabular-nums">
              {summary.paidPct}% em dia
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-zinc-900 border border-white/5 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{ width: `${summary.paidPct}%`, background: ACCENT }}
            />
          </div>

          <div className="space-y-1.5 text-xs">
            <button
              type="button"
              onClick={() =>
                setQuickFilter((f) => (f === "overdue_month" ? "all" : "overdue_month"))
              }
              className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl border transition-colors ${
                quickFilter === "overdue_month"
                  ? "bg-[#b695f8]/20 border-[#b695f8]/40 text-white"
                  : "bg-white/[0.02] border-white/5 text-zinc-300 hover:border-white/15"
              }`}
            >
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full" style={{ background: ACCENT2 }} />
                Em aberto
              </span>
              <span className="font-mono font-semibold tabular-nums">
                {summary.overdueMonthCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setQuickFilter((f) => (f === "pending_month" ? "all" : "pending_month"))
              }
              className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl border transition-colors ${
                quickFilter === "pending_month"
                  ? "bg-amber-500/15 border-amber-500/40 text-white"
                  : "bg-white/[0.02] border-white/5 text-zinc-300 hover:border-white/15"
              }`}
            >
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                A vencer
              </span>
              <span className="font-mono font-semibold tabular-nums">
                {summary.pendingMonthCount}
              </span>
            </button>

            <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-white/[0.02] border border-white/5 text-zinc-400">
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full" style={{ background: ACCENT }} />
                Pagos no mês
              </span>
              <span className="font-mono font-semibold text-zinc-200 tabular-nums">
                {summary.paidMonthCount}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* ─── TOOLBAR DE BUSCA, FILTROS, ORDENAÇÃO & MODO (CARDS | TABELA) ─── */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
            <Search
              size={14}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cliente, contato ou canal..."
              className="w-full bg-[#18181b] border border-white/10 rounded-full pl-9 pr-4 py-2 text-xs sm:text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-white/30"
            />
          </div>

          <div className="flex items-center gap-1 bg-[#18181b] border border-white/10 rounded-full p-1 overflow-x-auto">
            {(
              [
                { id: "all", label: "Todos" },
                { id: "active", label: "Ativos" },
                { id: "overdue_month", label: "Em aberto" },
                { id: "pending_month", label: "A vencer" },
                { id: "inactive", label: "Inativos" },
              ] as { id: QuickFilter; label: string }[]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setQuickFilter(f.id)}
                className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  quickFilter === f.id
                    ? "bg-white text-zinc-950 font-semibold"
                    : "text-zinc-400 hover:text-zinc-100"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2">
          <div className="inline-flex items-center bg-[#18181b] border border-white/10 rounded-full p-1 text-xs">
            <span className="px-2 text-zinc-500 hidden sm:inline">
              <SlidersHorizontal size={12} />
            </span>
            {(
              [
                { id: "mrr", label: "Maior MRR" },
                { id: "name", label: "A–Z" },
                { id: "status", label: "Ciclo" },
              ] as { id: SortBy; label: string }[]
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSortBy(s.id)}
                className={`px-2.5 py-1 rounded-full font-medium transition-colors ${
                  sortBy === s.id
                    ? "bg-white/10 text-white"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center bg-[#18181b] border border-white/10 rounded-full p-1">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              title="Visualização em Cards Bento"
              className={`p-1.5 rounded-full transition-colors ${
                viewMode === "cards"
                  ? "bg-white text-zinc-950"
                  : "text-zinc-400 hover:text-zinc-100"
              }`}
            >
              <LayoutGrid size={14} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              title="Visualização em Tabela"
              className={`p-1.5 rounded-full transition-colors ${
                viewMode === "table"
                  ? "bg-white text-zinc-950"
                  : "text-zinc-400 hover:text-zinc-100"
              }`}
            >
              <List size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* ─── VISUALIZAÇÃO CARDS BENTO (PADRÃO) ─── */}
      {viewMode === "cards" && (
        <>
          {filtered.length === 0 ? (
            <div className="rounded-[24px] border border-white/10 bg-[#18181b] p-12 text-center text-sm text-zinc-500">
              Nenhum cliente encontrado neste filtro
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filtered.map((c) => {
                const ms =
                  MONTH_STATUS_BADGE[
                    (c.monthPaymentStatus as keyof typeof MONTH_STATUS_BADGE) ?? "none"
                  ];
                const sharePct =
                  summary.totalMrrBrl > 0
                    ? ((c.activeMrrBrl || 0) / summary.totalMrrBrl) * 100
                    : 0;
                const srcHex = SOURCE_HEX[c.source || "none"] || "#6366f1";
                const whatsappHref = waLink(c.phone);

                return (
                  <div
                    key={c.id}
                    onClick={() => setDrawerClient(c)}
                    className="group rounded-[24px] border border-white/10 bg-[#18181b] p-5 flex flex-col justify-between gap-4 cursor-pointer transition-all hover:border-white/25 hover:-translate-y-0.5"
                  >
                    {/* Cabeçalho do Card */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-2xl flex items-center justify-center text-xs font-bold font-mono shrink-0 border border-white/10"
                          style={{
                            background: `${srcHex}20`,
                            color: srcHex,
                          }}
                        >
                          {c.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-white truncate group-hover:text-[#c8f560] transition-colors">
                            {c.name}
                          </h3>
                          <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                            {c.contactName || "Sem contato"} · {sourceLabel(c.source)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <StatusBadge status={c.status} />
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-mono font-semibold ${ms.cls}`}
                        >
                          {ms.label}
                        </span>
                      </div>
                    </div>

                    {/* MRR & Peso na Carteira */}
                    <div className="space-y-2">
                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                            MRR Ativo
                          </p>
                          <p className="text-2xl font-bold font-mono text-white tabular-nums leading-tight mt-0.5">
                            {fmtMrr(c.activeMrrBrl ?? 0)}
                          </p>
                        </div>
                        <div className="text-right text-[11px] font-mono text-zinc-400 tabular-nums">
                          <span>{c.activeContractsCount ?? 0} contrato(s)</span>
                          <span className="block text-zinc-500">{c.currency}</span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="h-1.5 w-full rounded-full bg-zinc-900 border border-white/5 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${Math.min(100, Math.max(sharePct > 0 ? 3 : 0, sharePct))}%`,
                              background: (c.activeMrrBrl || 0) > 0 ? ACCENT : "#3f3f46",
                            }}
                          />
                        </div>
                        <div className="flex justify-between text-[10px] font-mono text-zinc-500 tabular-nums">
                          <span>Peso na carteira</span>
                          <span>{hidden ? "••%" : `${sharePct.toFixed(1)}%`}</span>
                        </div>
                      </div>
                    </div>

                    {/* Rodapé de Ações Rápidas */}
                    <div
                      className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/clients/${c.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-white/10 text-[11px] font-medium text-zinc-200 transition-colors"
                        >
                          <span>Ficha</span>
                          <ArrowUpRight size={11} />
                        </Link>
                        <Link
                          href={`/cash-flow?new=income&clientId=${c.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-white/10 text-[11px] font-medium text-zinc-200 transition-colors"
                        >
                          <PlusCircle size={11} />
                          <span>Lançar</span>
                        </Link>
                      </div>

                      {whatsappHref && (
                        <a
                          href={whatsappHref}
                          target="_blank"
                          rel="noreferrer"
                          title="Abrir conversa no WhatsApp"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#c8f560]/12 hover:bg-[#c8f560]/20 text-[11px] font-medium text-[#c8f560] transition-colors"
                        >
                          <MessageCircle size={11} />
                          <span>WhatsApp</span>
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ─── VISUALIZAÇÃO TABELA (OPCIONAL NO TOGGLE) ─── */}
      {viewMode === "table" && (
        <div className="bg-[#18181b] border border-white/10 rounded-[24px] overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead>
              <tr className="border-b border-white/10">
                {["Cliente", "Contato", "MRR Ativo", "Mês Atual", "Status", ""].map((h) => (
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
                    className="border-b border-white/[0.05] last:border-0 hover:bg-white/[0.03] transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-zinc-100">{c.name}</p>
                      <p className="text-xs text-zinc-500">
                        {c.source ? sourceLabel(c.source) : c.notes?.slice(0, 38) || "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-sm text-zinc-400">
                      {c.contactName ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-sm font-semibold font-mono text-zinc-100 tabular-nums whitespace-nowrap">
                      {fmtMrr(c.activeMrrBrl ?? 0)}
                      <span className="block text-[10px] font-normal text-zinc-500">
                        {c.activeContractsCount ?? 0} contrato(s) · {c.currency}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-mono font-semibold ${ms.cls}`}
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
                          className="text-zinc-500 hover:text-zinc-200 p-2 rounded-full hover:bg-white/10"
                        >
                          <MoreHorizontal size={14} />
                        </button>
                        {openMenu === c.id && (
                          <div className="absolute right-0 top-8 bg-[#18181b] border border-white/10 rounded-xl shadow-2xl z-10 py-1 w-40">
                            <Link
                              href={`/clients/${c.id}`}
                              className="block px-3 py-2 text-xs text-zinc-200 hover:bg-white/5"
                            >
                              Ver ficha completa
                            </Link>
                            <Link
                              href={`/cash-flow?new=income&clientId=${c.id}`}
                              className="block px-3 py-2 text-xs text-[#c8f560] hover:bg-white/5"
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
      )}

      {/* ─── SLIDE-OVER DRAWER BENTO DO CLIENTE ─── */}
      {drawerClient && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
          onClick={() => setDrawerClient(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#121214] border-l border-white/10 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="p-5 border-b border-white/10 flex items-start justify-between gap-3 bg-[#18181b]/80">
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
                className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Resumo financeiro */}
              <div className="grid grid-cols-2 gap-3">
                <div
                  className="rounded-[20px] p-4"
                  style={{ background: ACCENT, color: STAKE_INK }}
                >
                  <p className="text-[10px] uppercase tracking-wider font-semibold opacity-75">
                    MRR Ativo
                  </p>
                  <p className="text-xl font-bold font-mono tabular-nums mt-1">
                    {fmtMrr(drawerClient.activeMrrBrl ?? 0)}
                  </p>
                  <p className="text-[11px] font-medium opacity-75 mt-0.5">
                    {drawerClient.activeContractsCount ?? 0} contrato(s)
                  </p>
                </div>

                <div className="rounded-[20px] border border-white/10 bg-[#18181b] p-4">
                  <p className="text-[10px] uppercase tracking-wider text-zinc-500">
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
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-mono font-semibold ${ms.cls}`}
                        >
                          {ms.label}
                        </span>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {/* Informações */}
              <div className="rounded-[20px] border border-white/10 bg-[#18181b] p-4 space-y-3 text-xs">
                <div className="flex items-center gap-2.5 text-zinc-200">
                  <Mail size={14} className="text-zinc-500 shrink-0" />
                  <span className="truncate">{drawerClient.email || "Sem e-mail"}</span>
                </div>
                <div className="flex items-center gap-2.5 text-zinc-200">
                  <Phone size={14} className="text-zinc-500 shrink-0" />
                  <span>{drawerClient.phone || "Sem WhatsApp/telefone"}</span>
                </div>
                <div className="flex items-center gap-2.5 text-zinc-200">
                  <Tag size={14} className="text-zinc-500 shrink-0" />
                  <span>Origem: {sourceLabel(drawerClient.source)}</span>
                </div>
                {drawerClient.notes && (
                  <div className="pt-2.5 border-t border-white/10 text-zinc-400 leading-relaxed">
                    {drawerClient.notes}
                  </div>
                )}
              </div>

              {/* Ações rápidas */}
              <div className="space-y-2 pt-1">
                <Link
                  href={`/clients/${drawerClient.id}`}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold transition-transform active:scale-[0.98]"
                  style={{ background: ACCENT, color: STAKE_INK }}
                >
                  <span>Abrir ficha completa / editar</span>
                  <ArrowUpRight size={14} />
                </Link>
                <Link
                  href={`/cash-flow?new=income&clientId=${drawerClient.id}`}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[#18181b] hover:bg-white/10 border border-white/10 text-zinc-200 text-xs font-semibold transition-colors"
                >
                  <PlusCircle size={14} />
                  <span>Lançar receita avulsa para este cliente</span>
                </Link>
                {waLink(drawerClient.phone) && (
                  <a
                    href={waLink(drawerClient.phone)!}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[#18181b] hover:bg-white/10 border border-white/10 text-[#c8f560] text-xs font-semibold transition-colors"
                  >
                    <MessageCircle size={14} />
                    <span>Conversar no WhatsApp</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
