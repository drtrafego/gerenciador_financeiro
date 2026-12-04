"use client";

import { useEffect, useRef } from "react";
import { Eye, EyeOff, Menu } from "lucide-react";
import { usePathname } from "next/navigation";
import CurrencySelector from "@/components/shared/CurrencySelector";
import ProfileSwitcher from "@/components/shared/ProfileSwitcher";
import { useValuesVisibility } from "@/lib/contexts/ValuesVisibilityContext";
import { useSidebar } from "@/lib/contexts/SidebarContext";
import { useProfile } from "@/lib/contexts/ProfileContext";

const titles: Record<string, string> = {
  "/dashboard":           "Dashboard",
  "/personal":            "Gastos Pessoais (Família)",
  "/clients":             "Carteira de Clientes",
  "/contracts":           "Contratos & Receitas",
  "/invoices":            "Faturas",
  "/cash-flow":           "Fluxo de Caixa",
  "/transactions":        "Transações",
  "/reminders":           "Lembretes WhatsApp",
  "/settings":            "Configurações",
  "/scan":                "Escanear Comprovante (IA)",
  "/personal-categories": "Categorias & Metas Pessoais",
  "/credit-cards":        "Cartões de Crédito (ARS/BRL)",
};

export default function Header({ displayCurrency = "BRL" }: { displayCurrency?: "BRL" | "USD" | "ARS" }) {
  const path = usePathname();
  const title = Object.entries(titles).find(([k]) => path.startsWith(k))?.[1] ?? "";
  const { hidden, toggle } = useValuesVisibility();
  const { mobileOpen, toggleMobile } = useSidebar();
  const { mode } = useProfile();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (wasOpen.current && !mobileOpen) triggerRef.current?.focus();
    wasOpen.current = mobileOpen;
  }, [mobileOpen]);

  return (
    <header className="flex items-center justify-between px-3 py-2.5 md:px-6 md:py-3.5 border-b border-white/10 bg-[#121214]/85 backdrop-blur-xl gap-2 flex-nowrap overflow-hidden">
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <button
          ref={triggerRef}
          onClick={toggleMobile}
          aria-label="Abrir menu"
          aria-expanded={mobileOpen}
          aria-controls="sidebar-nav"
          className="md:hidden -ml-1 w-9 h-9 flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-200 hover:bg-white/5 transition-colors flex-shrink-0"
        >
          <Menu size={18} />
        </button>
        <h1 className="text-xs sm:text-sm font-semibold text-zinc-100 truncate flex items-center gap-2 min-w-0">
          <span className="truncate">{title}</span>
          {mode === "pf" && (
            <span
              className="hidden sm:inline-block text-[10px] px-2.5 py-0.5 rounded-full font-semibold flex-shrink-0 font-mono"
              style={{
                background: "oklch(0.74 0.12 300 / 0.16)",
                color: "oklch(0.82 0.12 300)",
                border: "1px solid oklch(0.74 0.12 300 / 0.3)",
              }}
            >
              Modo Pessoal
            </span>
          )}
        </h1>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0">
        <ProfileSwitcher />
        <CurrencySelector defaultCurrency={displayCurrency} />
        <button
          onClick={toggle}
          title={hidden ? "Mostrar valores" : "Ocultar valores"}
          className={`flex h-8 w-8 md:h-8 md:w-8 items-center justify-center rounded-full border transition-colors flex-shrink-0 ${
            hidden
              ? "text-[#c8f560] bg-[#c8f560]/10 border-[#c8f560]/30 hover:bg-[#c8f560]/20"
              : "text-zinc-400 border-white/10 bg-white/[0.03] hover:text-zinc-100 hover:bg-white/10"
          }`}
        >
          {hidden ? <EyeOff size={14} /> : <Eye size={14} />}
        </button>
      </div>
    </header>
  );
}
