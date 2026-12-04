const statusConfig: Record<string, { label: string; className: string }> = {
  active:    { label: "Ativo",      className: "bg-[#c8f560]/12 text-[#c8f560] border border-[#c8f560]/25" },
  inactive:  { label: "Inativo",    className: "bg-zinc-500/15 text-zinc-400 border border-white/10" },
  overdue:   { label: "Inadimpl.",  className: "bg-[#b695f8]/15 text-[#b695f8] border border-[#b695f8]/30" },
  paid:      { label: "Pago",       className: "bg-[#c8f560]/12 text-[#c8f560] border border-[#c8f560]/25" },
  sent:      { label: "Enviado",    className: "bg-sky-500/15 text-sky-300 border border-sky-500/25" },
  draft:     { label: "Rascunho",   className: "bg-zinc-500/15 text-zinc-400 border border-white/10" },
  cancelled: { label: "Cancelado",  className: "bg-zinc-700/30 text-zinc-500 border border-white/10" },
  paused:    { label: "Pausado",    className: "bg-amber-500/15 text-amber-300 border border-amber-500/25" },
};

export default function StatusBadge({ status }: { status: string }) {
  const s = statusConfig[status] ?? { label: status, className: "bg-zinc-800 text-zinc-400 border border-white/10" };
  return (
    <span className={`inline-flex items-center text-[11px] font-mono px-2.5 py-0.5 rounded-full font-semibold ${s.className}`}>
      {s.label}
    </span>
  );
}
