"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  ArrowDownRight,
  AlertCircle,
  Clock,
  CheckCircle2,
  CalendarClock,
  FileText,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import { formatCurrency, convertAmount, type Currency, type RatesMap } from "@/lib/currency/format";
import { useValuesVisibility } from "@/lib/contexts/ValuesVisibilityContext";
import { sourceLabel, CLIENT_SOURCES, NONE_COLOR } from "@/lib/clientSources";
import { markInvoicePaid } from "@/server/actions/invoices";
import SourceMrrTrend from "@/components/dashboard/SourceMrrTrend";

const HIDDEN = "••••••";
const ACCENT = "oklch(0.89 0.2 128)";
const ACCENT2 = "oklch(0.74 0.12 300)";
const STAKE_INK = "oklch(0.24 0.06 135)";
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (cb: () => void) => {
  const mq = window.matchMedia(REDUCED_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

function useReducedMotion() {
  return React.useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED_QUERY).matches,
    () => false
  );
}

function useMounted() {
  const [on, setOn] = React.useState(false);
  React.useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return on;
}

function useCountUp(target: number, enabled: boolean, duration = 1100) {
  const [v, setV] = React.useState(0);
  React.useEffect(() => {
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

function smoothPath(pts: ReadonlyArray<readonly [number, number]>) {
  return pts
    .map(([x, y], i) => {
      if (i === 0) return `M ${x.toFixed(1)} ${y.toFixed(1)}`;
      const [px, py] = pts[i - 1];
      const mx = (px + x) / 2;
      return `C ${mx.toFixed(1)} ${py.toFixed(1)}, ${mx.toFixed(1)} ${y.toFixed(1)}, ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

function calcTrend(curr: number, prev: number): number | undefined {
  if (prev === 0 && curr === 0) return undefined;
  if (prev === 0) return 100;
  return Math.round(((curr - prev) / Math.abs(prev)) * 100);
}

export interface BusinessBentoProps {
  userName: string;
  from: string;
  to: string;
  periodLabel: string;
  comparadoCom: string;
  displayCurrency: Currency;
  rate: RatesMap;
  received: number;
  toReceive: number;
  expense: number;
  balance: number;
  mrr: number; // em BRL
  activeClients: number;
  contratosNovos: number;
  contratosEncerrados: number;
  steppedActiveCount: number;
  overdueClients: number;
  overdueAmount: number;
  previous: {
    received: number;
    toReceive: number;
    expense: number;
    income: number;
    balance: number;
    mrr: number; // em BRL
  };
  dailyPulse: {
    date: string;
    label: string;
    received: number;
    toReceive: number;
    expense: number;
    net: number;
  }[];
  chartData: {
    month: string;
    monthKey?: string;
    income: number;
    expense: number;
    mrr: number;
  }[];
  chartCurrency: Currency;
  sourceBreakdown: {
    code: string;
    mrr: number;
    total: number;
    clients: number;
  }[];
  sourceTrendData: Record<string, number | string>[];
  sourceSeries: { key: string; color: string }[];
  recentInvoices: {
    id: string;
    invoiceNumber?: string | null;
    amount?: string | null;
    currency?: string | null;
    status?: string | null;
    dueDate?: string | null;
    clientName?: string | null;
  }[];
  overdueInvoices: {
    id: string;
    invoiceNumber?: string | null;
    amount?: string | null;
    currency?: string | null;
    dueDate?: string | null;
    clientName?: string | null;
  }[];
  upcomingInvoices: {
    id: string;
    invoiceNumber?: string | null;
    amount?: string | null;
    currency?: string | null;
    dueDate?: string | null;
    clientName?: string | null;
  }[];
  expiringContracts: {
    id: string;
    clientName: string;
    name: string | null;
    endDate: string;
    autoRenew: boolean;
    amount: string;
    currency: string;
  }[];
}

const INV_STATUS_LABEL: Record<string, string> = {
  draft: "Rascunho",
  sent: "Enviada",
  paid: "Paga",
  overdue: "Vencida",
  cancelled: "Cancelada",
};

const SOURCE_HEX_MAP: Record<string, string> = Object.fromEntries([
  ...CLIENT_SOURCES.map((s) => [s.code, s.color]),
  ["none", NONE_COLOR],
]);

export default function BusinessBentoDashboard(props: BusinessBentoProps) {
  const router = useRouter();
  const { hidden } = useValuesVisibility();
  const reduced = useReducedMotion();
  const mounted = useMounted();

  const {
    userName,
    from,
    to,
    periodLabel,
    comparadoCom,
    displayCurrency,
    rate,
    received,
    toReceive,
    expense,
    balance,
    mrr,
    activeClients,
    contratosNovos,
    contratosEncerrados,
    steppedActiveCount,
    overdueClients,
    overdueAmount,
    previous,
    dailyPulse,
    chartData,
    chartCurrency,
    sourceBreakdown,
    sourceTrendData,
    sourceSeries,
    recentInvoices,
    overdueInvoices,
    upcomingInvoices,
    expiringContracts,
  } = props;

  const fmt = (val: number, curr: Currency = displayCurrency) =>
    hidden ? HIDDEN : formatCurrency(val, curr);

  const fmtFromBrl = (brl: number) =>
    fmt(convertAmount(brl, "BRL", displayCurrency, rate), displayCurrency);

  // ─── Hero state ───
  const [hoverDay, setHoverDay] = React.useState<number | null>(null);
  const shownBalance = useCountUp(balance, !reduced && !hidden);
  const balanceTrend = calcTrend(balance, previous.balance);
  const maxDayAbs = Math.max(
    ...dailyPulse.map((d) => Math.max(Math.abs(d.net), d.received, d.toReceive, d.expense)),
    1
  );

  // ─── MRR state ───
  const mrrInDisplay = convertAmount(mrr, "BRL", displayCurrency, rate);
  const mrrPrevInDisplay = convertAmount(previous.mrr, "BRL", displayCurrency, rate);
  const shownMrr = useCountUp(mrrInDisplay, !reduced && !hidden);
  const mrrTrend = calcTrend(mrrInDisplay, mrrPrevInDisplay);

  const totalPeriodExpected = received + toReceive;
  const collectionPct =
    totalPeriodExpected > 0
      ? Math.min(100, Math.round((received / totalPeriodExpected) * 100))
      : received > 0
      ? 100
      : 0;

  // ─── Chart state ───
  const [chartTab, setChartTab] = React.useState<"cash" | "mrr">("cash");
  const [hoverChartIdx, setHoverChartIdx] = React.useState<number | null>(null);
  const convertedChart = React.useMemo(
    () =>
      chartData.map((pt) => ({
        ...pt,
        incomeDisp: convertAmount(pt.income, chartCurrency, displayCurrency, rate),
        expenseDisp: convertAmount(pt.expense, chartCurrency, displayCurrency, rate),
        mrrDisp: convertAmount(pt.mrr, chartCurrency, displayCurrency, rate),
      })),
    [chartData, chartCurrency, displayCurrency, rate]
  );

  // ─── Allocation state ───
  const [hoverSource, setHoverSource] = React.useState<string | null>(null);
  const activeSources = sourceBreakdown.filter((r) => r.mrr > 0 || r.clients > 0 || r.total > 0);
  const totalSourceMrr = activeSources.reduce((s, r) => s + r.mrr, 0);

  // ─── Quick Pay Invoice ───
  const [payingId, setPayingId] = React.useState<string | null>(null);
  const handleQuickPay = async (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setPayingId(id);
    try {
      await markInvoicePaid(id);
      router.refresh();
    } finally {
      setPayingId(null);
    }
  };

  // ─── Gauge math ───
  const gaugeR = 58;
  const gaugeLen = Math.PI * gaugeR;
  const gaugeFrac = mounted || reduced ? collectionPct / 100 : 0;
  const gaugeAngle = -90 + gaugeFrac * 180;

  // ─── Chart SVG coordinates ───
  const W = 620;
  const H = 200;
  const seriesA = convertedChart.map((d) => (chartTab === "cash" ? d.incomeDisp : d.mrrDisp));
  const seriesB = convertedChart.map((d) => (chartTab === "cash" ? d.expenseDisp : d.incomeDisp));
  const lo = Math.min(...seriesA, ...seriesB, 0);
  const hi = Math.max(...seriesA, ...seriesB, 1);
  const yCoord = (v: number) => H - 18 - ((v - lo) / (hi - lo || 1)) * (H - 38);
  const ptsA = seriesA.map((v, i) => [(i / Math.max(1, seriesA.length - 1)) * W, yCoord(v)] as const);
  const ptsB = seriesB.map((v, i) => [(i / Math.max(1, seriesB.length - 1)) * W, yCoord(v)] as const);
  const pathA = ptsA.length > 0 ? smoothPath(ptsA) : "";
  const pathB = ptsB.length > 0 ? smoothPath(ptsB) : "";
  const activeIdx = hoverChartIdx ?? Math.max(0, convertedChart.length - 1);
  const activeMonth = convertedChart[activeIdx];

  const handleDrilldownMonth = () => {
    const mk = activeMonth?.monthKey;
    if (!mk || mk.length !== 7) return;
    const [yyyy, mm] = mk.split("-");
    const lastDay = new Date(Number(yyyy), Number(mm), 0).getDate();
    router.push(`/cash-flow?from=${mk}-01&to=${mk}-${String(lastDay).padStart(2, "0")}`);
  };

  const firstName = userName.split(" ")[0] || "Dr. Tráfego";
  const maxChartMrr = Math.max(...convertedChart.map((c) => c.mrrDisp), 1);

  return (
    <div className="space-y-4">
      {/* Grade Bento 4 colunas */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* ─── TILE 1: HERO CAIXA & PULSO DIÁRIO (2 COLUNAS) ─── */}
        <section className="md:col-span-2 rounded-[26px] border border-white/10 bg-[#18181b] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                Olá, <span style={{ color: ACCENT }}>{firstName}</span>
              </p>
              <p className="text-xs sm:text-sm text-zinc-400">
                Resultado do caixa em <span className="text-zinc-200 font-medium">{periodLabel}</span>
              </p>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-[11px] uppercase tracking-wider text-zinc-500">Saldo do período</p>
              <p className="text-3xl sm:text-4xl font-semibold tracking-tight text-white tabular-nums font-mono mt-0.5">
                {fmt(shownBalance)}
              </p>
              <div className="mt-1.5 flex items-center sm:justify-end gap-2 text-xs font-mono tabular-nums">
                {balanceTrend !== undefined && (
                  <span
                    className="inline-flex items-center gap-0.5 font-semibold"
                    style={{ color: balanceTrend >= 0 ? ACCENT : ACCENT2 }}
                  >
                    {balanceTrend >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                    {Math.abs(balanceTrend)}%
                  </span>
                )}
                <span className="text-zinc-500">vs {comparadoCom}</span>
              </div>
            </div>
          </div>

          {/* Mini chips operacionais */}
          <div className="grid grid-cols-3 gap-2">
            <Link
              href={`/cash-flow?from=${from}&to=${to}`}
              className="rounded-2xl bg-zinc-900/90 border border-white/5 hover:border-white/15 px-3 py-2.5 transition-colors"
            >
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">Recebido</p>
              <p className="text-sm sm:text-base font-semibold text-zinc-100 tabular-nums font-mono mt-0.5 truncate">
                {fmt(received)}
              </p>
            </Link>
            <Link
              href={`/cash-flow?from=${from}&to=${to}`}
              className="rounded-2xl bg-zinc-900/90 border border-white/5 hover:border-white/15 px-3 py-2.5 transition-colors"
            >
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">A receber</p>
              <p
                className="text-sm sm:text-base font-semibold tabular-nums font-mono mt-0.5 truncate"
                style={{ color: toReceive > 0 ? ACCENT : "#e4e4e7" }}
              >
                {fmt(toReceive)}
              </p>
            </Link>
            <Link
              href={`/cash-flow?from=${from}&to=${to}`}
              className="rounded-2xl bg-zinc-900/90 border border-white/5 hover:border-white/15 px-3 py-2.5 transition-colors"
            >
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">Saídas</p>
              <p
                className="text-sm sm:text-base font-semibold tabular-nums font-mono mt-0.5 truncate"
                style={{ color: ACCENT2 }}
              >
                {fmt(expense)}
              </p>
            </Link>
          </div>

          {/* Pulso diário (barras que crescem na entrada) */}
          <div className="space-y-2">
            <div
              className="flex items-end gap-[3px] h-16 pt-1"
              onMouseLeave={() => setHoverDay(null)}
            >
              {dailyPulse.map((d, i) => {
                const activityVal = Math.max(Math.abs(d.net), d.received + d.toReceive * 0.4, d.expense);
                const h = activityVal === 0 ? 10 : 18 + (activityVal / maxDayAbs) * 82;
                const isNeg = d.net < 0 || (d.expense > 0 && d.received === 0);
                const hasPendingOnly = d.received === 0 && d.expense === 0 && d.toReceive > 0;
                const bg = isNeg
                  ? ACCENT2
                  : hasPendingOnly
                  ? "#fbbf24"
                  : d.received > 0
                  ? ACCENT
                  : "#3f3f46";
                const baseOpacity =
                  activityVal === 0 ? 0.25 : 0.45 + (activityVal / maxDayAbs) * 0.55;

                return (
                  <button
                    key={d.date}
                    type="button"
                    onMouseEnter={() => setHoverDay(i)}
                    onFocus={() => setHoverDay(i)}
                    aria-label={`${d.label}: ${fmt(d.net)}`}
                    style={{
                      height: mounted || reduced ? `${h}%` : "8%",
                      background: bg,
                      opacity: hoverDay === null ? baseOpacity : hoverDay === i ? 1 : 0.28,
                      transition: reduced
                        ? "none"
                        : `height 800ms ${EASE} ${i * 15}ms, opacity 150ms ease`,
                    }}
                    className="flex-1 rounded-[4px] min-w-[3px] focus:outline-none"
                  />
                );
              })}
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-zinc-500">
              <span>{dailyPulse[0]?.label ?? ""}</span>
              <span className="text-zinc-200 truncate px-2">
                {hoverDay !== null && dailyPulse[hoverDay]
                  ? `${dailyPulse[hoverDay].label} · Entradas ${fmt(
                      dailyPulse[hoverDay].received + dailyPulse[hoverDay].toReceive
                    )} · Saídas ${fmt(dailyPulse[hoverDay].expense)}`
                  : "Pulso diário do período"}
              </span>
              <span>{dailyPulse[dailyPulse.length - 1]?.label ?? ""}</span>
            </div>
          </div>
        </section>

        {/* ─── TILE 2: RECEBIMENTO DO MÊS (GAUGE MEIA-LUA ESTILO GAS) ─── */}
        <section className="rounded-[26px] border border-white/10 bg-[#18181b] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-medium text-zinc-400">Recebimento do período</h3>
            <span className="text-[11px] font-mono text-zinc-500">ao vivo</span>
          </div>

          <div className="flex flex-col items-center justify-center my-2">
            <svg width="144" height="84" viewBox="0 0 144 84" aria-hidden>
              <path
                d="M 14 76 A 58 58 0 0 1 130 76"
                fill="none"
                stroke="#27272a"
                strokeWidth="10"
                strokeLinecap="round"
              />
              <path
                d="M 14 76 A 58 58 0 0 1 130 76"
                fill="none"
                stroke={ACCENT}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={gaugeLen}
                style={{
                  strokeDashoffset: gaugeLen * (1 - gaugeFrac),
                  transition: reduced ? "none" : `stroke-dashoffset 900ms ${EASE}`,
                }}
              />
              <g
                style={{
                  transform: `rotate(${gaugeAngle}deg)`,
                  transformOrigin: "72px 76px",
                  transition: reduced ? "none" : `transform 900ms ${EASE}`,
                }}
              >
                <line
                  x1="72"
                  y1="76"
                  x2="72"
                  y2="30"
                  stroke="#fafafa"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </g>
              <circle cx="72" cy="76" r="4.5" fill="#fafafa" />
            </svg>

            <p className="text-2xl font-semibold text-white font-mono tabular-nums mt-1">
              {hidden ? "••%" : `${collectionPct}%`}
            </p>
            <p className="text-[11px] text-zinc-500 font-mono tabular-nums mt-0.5">
              Falta {fmt(toReceive)} de {fmt(totalPeriodExpected)}
            </p>
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs">
            {overdueInvoices.length > 0 || overdueAmount > 0 ? (
              <Link
                href="/invoices"
                className="inline-flex items-center gap-1.5 font-medium hover:underline"
                style={{ color: ACCENT2 }}
              >
                <AlertCircle size={13} />
                <span>
                  {overdueInvoices.length} faturas ({overdueClients} cli.) · {fmt(overdueAmount)}
                </span>
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-zinc-400">
                <CheckCircle2 size={13} style={{ color: ACCENT }} />
                <span>Nenhuma fatura vencida</span>
              </span>
            )}
          </div>
        </section>

        {/* ─── TILE 3: CARTÃO DESTAQUE MRR ATIVO (ESTILO STAKING VERDE-LIMÃO) ─── */}
        <section
          className="xl:row-span-2 rounded-[26px] p-5 flex flex-col justify-between"
          style={{ background: ACCENT, color: STAKE_INK }}
        >
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold opacity-75">MRR Ativo</h3>
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold font-mono"
                style={{ background: "oklch(0.24 0.06 135 / 0.12)" }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: STAKE_INK }}
                />
                Recorrente
              </span>
            </div>

            <p className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight font-mono tabular-nums leading-none">
              {fmt(shownMrr)}
            </p>

            <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold font-mono opacity-80">
              {mrrTrend !== undefined && (
                <span>
                  {mrrTrend >= 0 ? "+" : "−"}
                  {Math.abs(mrrTrend)}% vs período anterior
                </span>
              )}
              {mrrTrend === undefined && <span>Base mensal contratada</span>}
            </div>

            {/* Régua de recebimento dentro do cartão */}
            <div
              className="mt-5 rounded-2xl p-3"
              style={{ background: "oklch(0.24 0.06 135 / 0.1)" }}
            >
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="opacity-75">Recebimento</span>
                <span className="font-mono tabular-nums">{hidden ? "••%" : `${collectionPct}%`}</span>
              </div>
              <div
                className="h-1.5 rounded-full mt-2 overflow-hidden"
                style={{ background: "oklch(0.24 0.06 135 / 0.16)" }}
              >
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${collectionPct}%`, background: STAKE_INK }}
                />
              </div>
            </div>

            {/* Métricas operacionais */}
            <dl className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="opacity-70">Clientes ativos</dt>
                <dd className="font-mono font-semibold tabular-nums">{activeClients}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="opacity-70">Contratos novos</dt>
                <dd className="font-mono font-semibold tabular-nums">+{contratosNovos}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="opacity-70">Encerrados</dt>
                <dd className="font-mono font-semibold tabular-nums">{contratosEncerrados}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="opacity-70">Com escalonamento</dt>
                <dd className="font-mono font-semibold tabular-nums">{steppedActiveCount}</dd>
              </div>
            </dl>
          </div>

          <div className="pt-6 mt-auto">
            <div className="flex items-end gap-1 h-10">
              {convertedChart.map((pt) => {
                const barH = Math.max(18, (pt.mrrDisp / maxChartMrr) * 100);
                return (
                  <span
                    key={pt.month}
                    title={`${pt.month}: ${fmt(pt.mrrDisp)}`}
                    className="flex-1 rounded-[4px]"
                    style={{
                      height: `${barH}%`,
                      background: STAKE_INK,
                      opacity: 0.28,
                    }}
                  />
                );
              })}
            </div>
            <p className="text-[10px] font-mono opacity-65 mt-1.5">MRR dos últimos 6 meses</p>

            <Link
              href="/contracts"
              className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-semibold transition-transform active:scale-[0.98]"
              style={{ background: STAKE_INK, color: ACCENT }}
            >
              <span>Gerenciar Contratos</span>
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </section>

        {/* ─── TILE 4: GRÁFICO INTERATIVO RECEITA VS DESPESA / MRR (2 COLUNAS, 2 FILEIRAS) ─── */}
        <section className="md:col-span-2 xl:row-span-2 rounded-[26px] border border-white/10 bg-[#18181b] p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="text-xs font-medium text-zinc-400">
              {chartTab === "cash" ? "Receita vs Despesa (6 meses)" : "Evolução do MRR vs Receita"}
            </h3>

            <div className="inline-flex rounded-full border border-white/10 p-0.5 text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setChartTab("cash")}
                className={`px-3 py-1 rounded-full transition-colors ${
                  chartTab === "cash" ? "bg-white text-zinc-950 font-semibold" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Caixa
              </button>
              <button
                type="button"
                onClick={() => setChartTab("mrr")}
                className={`px-3 py-1 rounded-full transition-colors ${
                  chartTab === "mrr" ? "bg-white text-zinc-950 font-semibold" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                MRR
              </button>
            </div>
          </div>

          {/* Legenda viva acompanhando o hover */}
          {activeMonth && (
            <div className="flex flex-wrap items-end gap-6 mb-4">
              <div>
                <p className="flex items-center gap-2 text-xs text-zinc-400">
                  <span className="w-4 h-[3px] rounded-full" style={{ background: ACCENT }} />
                  {chartTab === "cash" ? "Receita" : "MRR Contratado"}
                </p>
                <p className="text-xl font-semibold text-white font-mono tabular-nums mt-0.5">
                  {fmt(chartTab === "cash" ? activeMonth.incomeDisp : activeMonth.mrrDisp)}
                </p>
              </div>
              <div>
                <p className="flex items-center gap-2 text-xs text-zinc-400">
                  <span
                    className="w-4 h-0 border-t-2 border-dashed"
                    style={{ borderColor: ACCENT2 }}
                  />
                  {chartTab === "cash" ? "Despesa" : "Receita"}
                </p>
                <p className="text-xl font-semibold text-zinc-300 font-mono tabular-nums mt-0.5">
                  {fmt(chartTab === "cash" ? activeMonth.expenseDisp : activeMonth.incomeDisp)}
                </p>
              </div>

              {activeMonth.monthKey && (
                <button
                  type="button"
                  onClick={handleDrilldownMonth}
                  className="ml-auto inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-mono font-semibold transition-opacity hover:opacity-85"
                  style={{
                    background: "oklch(0.89 0.2 128 / 0.14)",
                    color: ACCENT,
                  }}
                >
                  <span>Abrir {activeMonth.month} no Caixa</span>
                  <ArrowUpRight size={12} />
                </button>
              )}
            </div>
          )}

          {/* Plot SVG com crosshair interativo */}
          {convertedChart.length > 0 ? (
            <>
              <div
                className="relative flex-1 min-h-[210px] cursor-pointer"
                onMouseLeave={() => setHoverChartIdx(null)}
                onMouseMove={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  const rel = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
                  setHoverChartIdx(Math.round(rel * Math.max(0, convertedChart.length - 1)));
                }}
                onClick={handleDrilldownMonth}
                title="Clique para abrir o fluxo de caixa do mês selecionado"
              >
                <svg
                  viewBox={`0 0 ${W} ${H}`}
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full"
                  aria-hidden
                >
                  <defs>
                    <linearGradient id="pj-bento-fill" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" style={{ stopColor: ACCENT, stopOpacity: 0.26 }} />
                      <stop offset="100%" style={{ stopColor: ACCENT, stopOpacity: 0 }} />
                    </linearGradient>
                  </defs>
                  {[0.25, 0.5, 0.75].map((f) => (
                    <line
                      key={f}
                      x1={0}
                      x2={W}
                      y1={H * f}
                      y2={H * f}
                      stroke="oklch(1 0 0 / 0.08)"
                      strokeDasharray="2 5"
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}
                  {pathA && (
                    <path
                      d={`${pathA} L ${W} ${H} L 0 ${H} Z`}
                      fill="url(#pj-bento-fill)"
                      style={{ opacity: mounted || reduced ? 1 : 0, transition: "opacity 600ms ease" }}
                    />
                  )}
                  {pathB && (
                    <path
                      d={pathB}
                      fill="none"
                      stroke={ACCENT2}
                      strokeWidth={1.75}
                      strokeDasharray="4 5"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                  {pathA && (
                    <path
                      key={chartTab}
                      d={pathA}
                      fill="none"
                      stroke={ACCENT}
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                      pathLength={1}
                      style={{
                        strokeDasharray: 1,
                        strokeDashoffset: mounted || reduced ? 0 : 1,
                        transition: reduced ? "none" : `stroke-dashoffset 1100ms ${EASE}`,
                      }}
                    />
                  )}
                </svg>

                {ptsA[activeIdx] && (
                  <>
                    <span
                      aria-hidden
                      className="pointer-events-none absolute top-0 bottom-0 w-px bg-white/15 -translate-x-1/2"
                      style={{
                        left: `${(ptsA[activeIdx][0] / W) * 100}%`,
                        opacity: hoverChartIdx !== null ? 1 : 0,
                      }}
                    />
                    <span
                      aria-hidden
                      className="pointer-events-none absolute w-3.5 h-3.5 rounded-full border-[3px] border-[#18181b] -translate-x-1/2 -translate-y-1/2"
                      style={{
                        left: `${(ptsA[activeIdx][0] / W) * 100}%`,
                        top: `${(ptsA[activeIdx][1] / H) * 100}%`,
                        background: ACCENT,
                      }}
                    />
                    {ptsB[activeIdx] && (
                      <span
                        aria-hidden
                        className="pointer-events-none absolute w-2.5 h-2.5 rounded-full border-2 border-[#18181b] -translate-x-1/2 -translate-y-1/2"
                        style={{
                          left: `${(ptsB[activeIdx][0] / W) * 100}%`,
                          top: `${(ptsB[activeIdx][1] / H) * 100}%`,
                          background: ACCENT2,
                          opacity: hoverChartIdx !== null ? 1 : 0,
                        }}
                      />
                    )}
                  </>
                )}
              </div>

              <div className="flex justify-between text-[11px] font-mono text-zinc-500 mt-3">
                {convertedChart.map((pt, i) => (
                  <span
                    key={pt.month}
                    className={i === activeIdx && hoverChartIdx !== null ? "text-white font-semibold" : ""}
                  >
                    {pt.month}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-zinc-500">
              Sem histórico disponível no período.
            </div>
          )}
        </section>

        {/* ─── TILE 5: ORIGEM DA RECEITA (ALOCAÇÃO SEGMENTADA) ─── */}
        <section className="rounded-[26px] border border-white/10 bg-[#18181b] p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-xs font-medium text-zinc-400">Origem do MRR</h3>
              <span className="text-[11px] text-zinc-500">Canais</span>
            </div>
            <p className="text-xl font-semibold text-white font-mono tabular-nums">
              {fmtFromBrl(totalSourceMrr)}
            </p>

            {/* Barra segmentada */}
            {totalSourceMrr > 0 ? (
              <div
                className="flex gap-1 h-8 mt-4"
                onMouseLeave={() => setHoverSource(null)}
              >
                {activeSources
                  .filter((r) => r.mrr > 0)
                  .map((r) => {
                    const pct = (r.mrr / totalSourceMrr) * 100;
                    const hex = SOURCE_HEX_MAP[r.code] || "#6366f1";
                    return (
                      <div
                        key={r.code}
                        onMouseEnter={() => setHoverSource(r.code)}
                        title={`${sourceLabel(r.code === "none" ? null : r.code)}: ${fmtFromBrl(r.mrr)}`}
                        style={{
                          flexBasis: mounted || reduced ? `${Math.max(pct, 4)}%` : "20%",
                          background: hex,
                          opacity: hoverSource === null || hoverSource === r.code ? 1 : 0.28,
                          transition: reduced ? "none" : `flex-basis 900ms ${EASE}, opacity 180ms ease`,
                        }}
                        className="rounded-lg h-full"
                      />
                    );
                  })}
              </div>
            ) : (
              <div className="h-8 mt-4 rounded-lg bg-zinc-900 border border-white/5" />
            )}
          </div>

          <ul className="space-y-2 text-xs">
            {activeSources.map((r) => {
              const hex = SOURCE_HEX_MAP[r.code] || "#6366f1";
              const share = totalSourceMrr > 0 ? (r.mrr / totalSourceMrr) * 100 : 0;
              return (
                <li
                  key={r.code}
                  onMouseEnter={() => setHoverSource(r.code)}
                  onMouseLeave={() => setHoverSource(null)}
                  className="flex items-center justify-between gap-2 transition-opacity"
                  style={{ opacity: hoverSource === null || hoverSource === r.code ? 1 : 0.45 }}
                >
                  <span className="flex items-center gap-2 min-w-0 truncate text-zinc-300">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: hex }} />
                    <span className="truncate">{sourceLabel(r.code === "none" ? null : r.code)}</span>
                    <span className="text-[10px] text-zinc-500">({r.clients})</span>
                  </span>
                  <span className="font-mono tabular-nums text-zinc-400 shrink-0">
                    {hidden ? "••%" : `${share.toFixed(1)}%`}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        {/* ─── TILE 6: ALERTAS & RENOVAÇÕES (INCLUI CONTRATOS VENCENDO 30D) ─── */}
        <section className="rounded-[26px] border border-white/10 bg-[#18181b] p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-medium text-zinc-400">Alertas & Renovações</h3>
            <Link href="/reminders" className="text-[11px] font-medium hover:underline" style={{ color: ACCENT }}>
              Cobranças →
            </Link>
          </div>

          {overdueInvoices.length === 0 &&
          upcomingInvoices.length === 0 &&
          expiringContracts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6 gap-1.5">
              <CheckCircle2 size={20} style={{ color: ACCENT }} />
              <p className="text-xs text-zinc-400">Tudo em dia no momento</p>
            </div>
          ) : (
            <div className="space-y-2 overflow-y-auto max-h-56 pr-0.5">
              {overdueInvoices.map((inv) => (
                <div
                  key={inv.id}
                  className="rounded-2xl bg-rose-500/8 border border-rose-500/20 px-3 py-2 flex items-center justify-between gap-2"
                >
                  <Link href={`/invoices/${inv.id}`} className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-rose-300 truncate">
                      {inv.clientName ?? inv.invoiceNumber ?? "Fatura vencida"}
                    </p>
                    <p className="text-[11px] font-mono text-rose-400/80 tabular-nums">
                      {fmt(parseFloat(inv.amount ?? "0"), (inv.currency as Currency) || "BRL")} ·{" "}
                      {inv.invoiceNumber}
                    </p>
                  </Link>
                  <button
                    type="button"
                    disabled={payingId === inv.id}
                    onClick={(e) => handleQuickPay(inv.id, e)}
                    className="shrink-0 px-2 py-1 rounded-lg text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 transition-colors"
                  >
                    {payingId === inv.id ? "..." : "Pagar"}
                  </button>
                </div>
              ))}

              {upcomingInvoices.map((inv) => (
                <Link
                  key={inv.id}
                  href={`/invoices/${inv.id}`}
                  className="rounded-2xl bg-amber-500/8 border border-amber-500/20 px-3 py-2 flex items-center justify-between gap-2 hover:border-amber-500/40 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-amber-200 truncate flex items-center gap-1">
                      <Clock size={11} />
                      <span>{inv.clientName ?? inv.invoiceNumber}</span>
                    </p>
                    <p className="text-[10px] text-zinc-400">
                      Vence{" "}
                      {inv.dueDate
                        ? new Date(inv.dueDate + "T12:00:00").toLocaleDateString("pt-BR")
                        : "—"}
                    </p>
                  </div>
                  <span className="text-xs font-mono font-semibold text-amber-300 tabular-nums shrink-0">
                    {fmt(parseFloat(inv.amount ?? "0"), (inv.currency as Currency) || "BRL")}
                  </span>
                </Link>
              ))}

              {expiringContracts.map((c) => (
                <Link
                  key={c.id}
                  href={`/contracts/${c.id}`}
                  className="rounded-2xl bg-indigo-500/10 border border-indigo-500/25 px-3 py-2 flex items-center justify-between gap-2 hover:border-indigo-400/50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-indigo-200 truncate flex items-center gap-1">
                      <CalendarClock size={11} />
                      <span>{c.clientName}</span>
                    </p>
                    <p className="text-[10px] text-zinc-400 truncate">
                      Fim {new Date(c.endDate + "T12:00:00").toLocaleDateString("pt-BR")} ·{" "}
                      {c.autoRenew ? "Renov. auto" : "Prazo fixo"}
                    </p>
                  </div>
                  <ExternalLink size={12} className="text-indigo-300 shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* ─── TILE 7: ATIVIDADE / FATURAS RECENTES (2 COLUNAS) ─── */}
        <section className="md:col-span-2 rounded-[26px] border border-white/10 bg-[#18181b] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-medium text-zinc-400">Faturas recentes</h3>
            <Link
              href="/invoices"
              className="text-xs font-medium text-zinc-400 hover:text-white transition-colors"
            >
              Ver todas →
            </Link>
          </div>

          {recentInvoices.length === 0 ? (
            <p className="text-sm text-zinc-600 text-center py-8">Nenhuma fatura ainda</p>
          ) : (
            <ul className="-mx-2 space-y-1">
              {recentInvoices.map((inv) => {
                const st = inv.status ?? "draft";
                const isPaid = st === "paid";
                const isOverdue = st === "overdue";
                return (
                  <li
                    key={inv.id}
                    className="flex items-center gap-3 rounded-2xl px-2.5 py-2 hover:bg-zinc-800/40 transition-colors"
                  >
                    <span className="w-9 h-9 rounded-xl bg-zinc-900 border border-white/5 flex items-center justify-center text-zinc-300 shrink-0">
                      <FileText size={15} />
                    </span>

                    <Link href={`/invoices/${inv.id}`} className="flex-1 min-w-0">
                      <p className="text-xs sm:text-sm font-medium text-zinc-100 truncate">
                        {inv.clientName ?? inv.invoiceNumber ?? "—"}
                      </p>
                      <p className="text-[11px] text-zinc-500 font-mono">
                        {inv.invoiceNumber} · vence{" "}
                        {inv.dueDate
                          ? new Date(inv.dueDate + "T12:00:00").toLocaleDateString("pt-BR")
                          : "—"}
                      </p>
                    </Link>

                    <div className="text-right shrink-0">
                      <p className="text-xs sm:text-sm font-semibold text-zinc-100 font-mono tabular-nums">
                        {fmt(parseFloat(inv.amount ?? "0"), (inv.currency as Currency) || "BRL")}
                      </p>
                      <p
                        className="text-[10px] font-mono font-semibold"
                        style={{
                          color: isPaid ? ACCENT : isOverdue ? ACCENT2 : "#a1a1aa",
                        }}
                      >
                        {INV_STATUS_LABEL[st] ?? st}
                      </p>
                    </div>

                    {!isPaid && st !== "cancelled" && (
                      <button
                        type="button"
                        disabled={payingId === inv.id}
                        onClick={(e) => handleQuickPay(inv.id, e)}
                        className="shrink-0 px-2.5 py-1 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-[11px] font-medium text-zinc-200 transition-colors"
                      >
                        {payingId === inv.id ? "..." : "Pagar"}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* ─── TILE 8: TENDÊNCIA POR CANAL (2 COLUNAS) ─── */}
        <section className="md:col-span-2 rounded-[26px] border border-white/10 bg-[#18181b] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-zinc-500">
              <Sparkles size={12} style={{ color: ACCENT }} />
              Tendência por canal de aquisição
            </span>
          </div>
          <SourceMrrTrend data={sourceTrendData} series={sourceSeries} />
        </section>
      </div>
    </div>
  );
}
