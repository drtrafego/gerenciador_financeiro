import { TrendingUp, TrendingDown, CheckCircle, AlertCircle, DollarSign, BarChart2, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { formatCurrency, convertAmount, type Currency, type RatesMap } from "@/lib/currency/format";

const ICONS: Record<string, any> = {
  "trending-up":   TrendingUp,
  "trending-down": TrendingDown,
  "check":         CheckCircle,
  "alert":         AlertCircle,
  "dollar":        DollarSign,
  "bar-chart":     BarChart2,
};

const COLORS: Record<string, string> = {
  indigo: "text-[#c8f560] bg-[#c8f560]/10",
  green:  "text-[#c8f560] bg-[#c8f560]/10",
  red:    "text-[#b695f8] bg-[#b695f8]/10",
  yellow: "text-amber-300 bg-amber-500/10",
};

interface MetricCardProps {
  label: string;
  value: number;
  currency?: Currency;
  sourceCurrency?: Currency;
  raw?: boolean;
  sub?: string;
  icon: string;
  color?: string;
  trend?: number;
  trendLabel?: string;
  rate?: RatesMap;
  hidden?: boolean;
  delayMs?: number;
}

export default function MetricCard({
  label,
  value,
  currency = "BRL",
  sourceCurrency = "BRL",
  raw = false,
  sub,
  icon,
  color = "indigo",
  trend,
  trendLabel,
  rate,
  hidden = false,
  delayMs = 0,
}: MetricCardProps) {
  const Icon = ICONS[icon] ?? DollarSign;
  const converted =
    !raw && rate && currency !== sourceCurrency
      ? convertAmount(value, sourceCurrency, currency, rate)
      : value;
  const displayValue = hidden ? "••••••" : raw ? String(value) : formatCurrency(converted, currency);

  return (
    <div
      className="group relative overflow-hidden bg-[#18181b] border border-white/10 rounded-[24px] p-4 sm:p-5 flex flex-col gap-3 transition-all duration-200 hover:border-white/20 hover:-translate-y-0.5 animate-in fade-in slide-in-from-bottom-2 duration-500 fill-mode-both"
      style={{ animationDelay: `${delayMs}ms` }}
    >
      <div className="relative flex items-center justify-between gap-2">
        <span className="text-[11px] text-zinc-400 font-medium uppercase tracking-wider leading-tight">
          {label}
        </span>
        <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${COLORS[color] ?? COLORS.indigo}`}>
          <Icon size={15} />
        </div>
      </div>
      <div className="relative">
        <p className="text-lg sm:text-2xl font-bold text-white leading-tight break-words font-mono tabular-nums">
          {displayValue}
        </p>
        {sub && <p className="text-xs text-zinc-500 mt-1 truncate">{sub}</p>}
      </div>
      {trend !== undefined && (
        <div
          className={`relative inline-flex w-fit items-center gap-1 text-[11px] font-mono rounded-full px-2.5 py-0.5 ${
            trend >= 0
              ? "text-[#c8f560] bg-[#c8f560]/12"
              : "text-[#b695f8] bg-[#b695f8]/12"
          }`}
          title={trendLabel ? `Comparado com ${trendLabel}` : undefined}
        >
          {trend >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />} {Math.abs(trend)}%
          {trendLabel && <span className="hidden sm:inline text-zinc-500">vs {trendLabel}</span>}
        </div>
      )}
    </div>
  );
}

export { MetricCard };
