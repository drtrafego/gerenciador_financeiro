"use client";

import { Eye, EyeOff } from "lucide-react";
import { useValuesVisibility } from "@/lib/contexts/ValuesVisibilityContext";

export default function HideValuesPreference() {
  const { hidden, toggle } = useValuesVisibility();

  return (
    <div className="rounded-[24px] border border-white/10 bg-[#18181b] p-5 sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-zinc-200">Ocultar valores monetários</p>
          <p className="text-xs text-zinc-500 mt-1">
            Esconde todos os valores financeiros em todas as páginas. Útil ao compartilhar a tela.
          </p>
        </div>
        <button
          onClick={toggle}
          className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors shrink-0 ${
            hidden
              ? "bg-[#c8f560]/12 text-[#c8f560] border border-[#c8f560]/30 hover:bg-[#c8f560]/20"
              : "bg-[#121214] text-zinc-300 border border-white/10 hover:bg-white/10"
          }`}
        >
          {hidden ? <EyeOff size={14} /> : <Eye size={14} />}
          {hidden ? "Oculto" : "Visível"}
        </button>
      </div>
      {hidden && (
        <p className="mt-3 text-xs text-indigo-400/80 bg-indigo-500/5 border border-indigo-500/20 rounded-lg px-3 py-2">
          Valores estão ocultos em todas as páginas. Clique em "Oculto" para mostrar novamente.
        </p>
      )}
    </div>
  );
}
