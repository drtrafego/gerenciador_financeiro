"use client";

import { useState, useTransition } from "react";
import { updateAgencySettings } from "@/server/actions/settings";

interface Props {
  name: string;
  email: string;
  cnpj: string;
  address: string;
  city: string;
  paymentMethods: string;
}

export default function AgencySettings({ name, email, cnpj, address, city }: Props) {
  const [agencyName, setAgencyName] = useState(name);
  const [agencyEmail, setAgencyEmail] = useState(email);
  const [agencyCnpj, setAgencyCnpj] = useState(cnpj);
  const [agencyAddress, setAgencyAddress] = useState(address);
  const [agencyCity, setAgencyCity] = useState(city);
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    startTransition(async () => {
      await updateAgencySettings({
        name: agencyName,
        email: agencyEmail,
        cnpj: agencyCnpj,
        address: agencyAddress,
        city: agencyCity,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    });
  };

  const inputClass =
    "bg-[#121214] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-[#c8f560]/60 transition-colors w-full";

  return (
    <div className="bg-[#18181b] border border-white/10 rounded-[24px] p-5">
      <p className="text-sm font-semibold text-white mb-4">Dados da Empresa (aparecem nos recibos)</p>
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-zinc-500">Nome da Empresa</label>
            <input value={agencyName} onChange={(e) => setAgencyName(e.target.value)} className={inputClass} />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-zinc-500">CNPJ / CPF</label>
            <input
              value={agencyCnpj}
              onChange={(e) => setAgencyCnpj(e.target.value)}
              className={inputClass}
              placeholder="00.000.000/0001-00"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-zinc-500">E-mail</label>
            <input value={agencyEmail} onChange={(e) => setAgencyEmail(e.target.value)} type="email" className={inputClass} />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs text-zinc-500">Cidade de emissão</label>
            <input
              value={agencyCity}
              onChange={(e) => setAgencyCity(e.target.value)}
              className={inputClass}
              placeholder="São Paulo"
            />
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-zinc-500">Endereço completo</label>
          <input
            value={agencyAddress}
            onChange={(e) => setAgencyAddress(e.target.value)}
            className={inputClass}
            placeholder="Rua Exemplo, 123, Sala 10, Bairro, CEP 00000-000"
          />
        </div>
        <button
          onClick={handleSave}
          disabled={pending}
          className="mt-1 px-5 py-2 w-fit text-sm rounded-full bg-[#c8f560] hover:bg-[#d8fa82] text-[#18240c] font-semibold transition-colors disabled:opacity-50"
        >
          {saved ? "✓ Salvo!" : pending ? "Salvando..." : "Salvar Alterações"}
        </button>
      </div>
    </div>
  );
}
