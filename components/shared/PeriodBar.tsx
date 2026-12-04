"use client";

import { useRouter, usePathname } from "next/navigation";
import { Eye, EyeOff, ChevronLeft, ChevronRight } from "lucide-react";
import DateRangePicker from "@/components/shared/DateRangePicker";
import { useValuesVisibility } from "@/lib/contexts/ValuesVisibilityContext";

const MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

type Props = {
  from: string;
  to: string;
  children?: React.ReactNode;
};

export default function PeriodBar({ from, to, children }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const { hidden: valuesHidden, toggle: toggleValues } = useValuesVisibility();

  const fromD = new Date(from + "T12:00:00");

  const goMonth = (delta: number) => {
    const d = new Date(fromD.getFullYear(), fromD.getMonth() + delta, 1);
    const inicio = new Date(d.getFullYear(), d.getMonth(), 1);
    const fim = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    const iso = (x: Date) =>
      `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
    router.push(`${pathname}?from=${iso(inicio)}&to=${iso(fim)}`);
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="inline-flex items-center rounded-full border border-white/10 bg-[#18181b] p-1">
          <button
            onClick={() => goMonth(-1)}
            className="text-zinc-400 hover:text-zinc-100 flex h-8 w-8 sm:h-7 sm:w-7 items-center justify-center rounded-full hover:bg-white/10 transition-colors"
            title="Mês anterior"
          >
            <ChevronLeft size={15} />
          </button>
          <span className="text-xs sm:text-sm font-semibold text-zinc-100 min-w-[124px] text-center px-2">
            {MONTHS[fromD.getMonth()]} {fromD.getFullYear()}
          </span>
          <button
            onClick={() => goMonth(1)}
            className="text-zinc-400 hover:text-zinc-100 flex h-8 w-8 sm:h-7 sm:w-7 items-center justify-center rounded-full hover:bg-white/10 transition-colors"
            title="Próximo mês"
          >
            <ChevronRight size={15} />
          </button>
        </div>

        <DateRangePicker from={from} to={to} />

        <button
          onClick={toggleValues}
          className={`flex items-center justify-center gap-1.5 px-3.5 py-2 h-9 sm:h-auto rounded-full border text-xs font-medium transition-colors ${
            valuesHidden
              ? "bg-[#c8f560]/12 border-[#c8f560]/35 text-[#c8f560] hover:bg-[#c8f560]/20"
              : "bg-[#18181b] border-white/10 text-zinc-400 hover:bg-white/10 hover:text-zinc-100"
          }`}
          title={valuesHidden ? "Mostrar valores" : "Ocultar valores"}
        >
          {valuesHidden ? <EyeOff size={13} /> : <Eye size={13} />}
          <span className="hidden sm:inline">{valuesHidden ? "Mostrar" : "Ocultar"}</span>
        </button>
      </div>

      {children && <div className="sm:ml-auto">{children}</div>}
    </div>
  );
}
