'use client';

import React, { useState, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useProfile } from '@/lib/contexts/ProfileContext';
import { useValuesVisibility } from '@/lib/contexts/ValuesVisibilityContext';
import { DICTIONARY } from '@/lib/i18n/dict';
import { formatCurrency, parseBrazilianCurrency, formatBrazilianNumber } from '@/lib/currency/format';
import {
  CreditCard as CardIcon,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Receipt,
  Calendar,
  DollarSign,
  Building2,
  Tag,
  RotateCcw,
  ShoppingBag,
  Search,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';

export interface CreditCardItem {
  id: string;
  name: string;
  bank: string;
  currency: 'ARS' | 'BRL' | 'USD';
  closingDay: number;
  dueDay: number;
  limit: number;
  baseInvoice: number;
  color: string;
}

export interface CardTransaction {
  id: string;
  cardId: string;
  date: string;
  merchant: string;
  amount: number;
  currency: 'ARS' | 'BRL' | 'USD';
  installments?: string;
  category: string;
}

const COLOR_THEMES = [
  {
    name: 'Galicia Laranja',
    class: 'from-amber-600 to-orange-700',
    bgDot: 'bg-orange-500',
    c1: 'oklch(0.78 0.14 55)',
    c2: 'oklch(0.62 0.17 32)',
    ink: 'oklch(0.2 0.05 40)',
  },
  {
    name: 'Nubank Roxo',
    class: 'from-purple-600 to-indigo-800',
    bgDot: 'bg-purple-600',
    c1: 'oklch(0.72 0.15 295)',
    c2: 'oklch(0.52 0.17 278)',
    ink: 'oklch(0.98 0.01 290)',
  },
  {
    name: 'Black / Dark',
    class: 'from-zinc-800 to-zinc-950',
    bgDot: 'bg-zinc-700',
    c1: 'oklch(0.32 0.01 260)',
    c2: 'oklch(0.18 0.01 260)',
    ink: 'oklch(0.95 0.01 260)',
  },
  {
    name: 'Verde Esmeralda',
    class: 'from-emerald-600 to-teal-800',
    bgDot: 'bg-emerald-600',
    c1: 'oklch(0.84 0.17 142)',
    c2: 'oklch(0.64 0.15 170)',
    ink: 'oklch(0.2 0.06 145)',
  },
  {
    name: 'Azul Ocean',
    class: 'from-blue-600 to-cyan-800',
    bgDot: 'bg-blue-600',
    c1: 'oklch(0.74 0.14 235)',
    c2: 'oklch(0.55 0.14 215)',
    ink: 'oklch(0.98 0.01 230)',
  },
  {
    name: 'Rose Gold',
    class: 'from-rose-500 to-pink-700',
    bgDot: 'bg-rose-500',
    c1: 'oklch(0.78 0.13 10)',
    c2: 'oklch(0.62 0.16 350)',
    ink: 'oklch(0.22 0.05 10)',
  },
  {
    name: 'Dourado Premium',
    class: 'from-yellow-600 to-amber-700',
    bgDot: 'bg-yellow-500',
    c1: 'oklch(0.84 0.13 85)',
    c2: 'oklch(0.68 0.14 68)',
    ink: 'oklch(0.22 0.05 75)',
  },
];

function resolveCardColors(colorClass?: string) {
  return (
    COLOR_THEMES.find((t) => t.class === colorClass) ?? COLOR_THEMES[1]
  );
}

const INITIAL_CARDS: CreditCardItem[] = [
  {
    id: 'card-galicia',
    name: 'Tarjeta Visa Signature',
    bank: 'Banco Galicia (Argentina)',
    currency: 'ARS',
    closingDay: 24,
    dueDay: 5,
    limit: 3500000,
    baseInvoice: 0,
    color: 'from-amber-600 to-orange-700',
  },
  {
    id: 'card-nubank',
    name: 'Cartão Nubank Ultravioleta',
    bank: 'Nubank (Brasil)',
    currency: 'BRL',
    closingDay: 15,
    dueDay: 22,
    limit: 25000,
    baseInvoice: 0,
    color: 'from-purple-600 to-indigo-800',
  },
];

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
const subscribeReduced = (cb: () => void) => {
  const mq = window.matchMedia(REDUCED_QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};

function CardChipSvg() {
  return (
    <svg width="26" height="20" viewBox="0 0 26 20" aria-hidden>
      <rect
        x="0.5"
        y="0.5"
        width="25"
        height="19"
        rx="4.5"
        fill="oklch(0.92 0.05 90)"
        stroke="oklch(0.6 0.06 80 / 0.6)"
      />
      <path
        d="M0.5 7h7.5v6H0.5M25.5 7H18v6h7.5M8 0.5v19M18 0.5v19M8 10h10"
        fill="none"
        stroke="oklch(0.55 0.06 80 / 0.55)"
        strokeWidth="0.9"
      />
    </svg>
  );
}

export default function CreditCardsPage() {
  const { lang } = useProfile();
  const { hidden: valuesHidden } = useValuesVisibility();
  const dict = DICTIONARY[lang];
  const reduced = useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED_QUERY).matches,
    () => false
  );

  const [cards, setCards] = useState<CreditCardItem[]>(INITIAL_CARDS);
  const [cardTxs, setCardTxs] = useState<CardTransaction[]>([]);
  const [order, setOrder] = useState<string[]>(() => INITIAL_CARDS.map((c) => c.id));
  const [txSearch, setTxSearch] = useState('');

  // Holographic glare state
  const [glare, setGlare] = useState(32);
  const dragGlare = useRef(false);

  // Modal State for Card Creation/Edit
  const [showCardModal, setShowCardModal] = useState(false);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [bank, setBank] = useState('');
  const [currency, setCurrency] = useState<'ARS' | 'BRL' | 'USD'>('ARS');
  const [closingDay, setClosingDay] = useState<number>(20);
  const [dueDay, setDueDay] = useState<number>(5);
  const [limit, setLimit] = useState<number>(5000);
  const [baseInvoiceRaw, setBaseInvoiceRaw] = useState<string>('0,00');
  const [selectedColor, setSelectedColor] = useState(COLOR_THEMES[0].class);

  // Modal State for Transaction/Purchase
  const [showTxModal, setShowTxModal] = useState(false);
  const [targetCardId, setTargetCardId] = useState<string>('');
  const [txDate, setTxDate] = useState(new Date().toISOString().split('T')[0]);
  const [txMerchant, setTxMerchant] = useState('');
  const [txAmountRaw, setTxAmountRaw] = useState<string>('');
  const [txCategory, setTxCategory] = useState('Alimentação & Supermercado');
  const [txInstallments, setTxInstallments] = useState('À vista');

  // Confirm Dialog & Toast
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => void;
  } | null>(null);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  const notify = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    if (reduced) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      setGlare((g) => (dragGlare.current ? g : 32 + Math.sin((now - t0) / 2600) * 28));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduced]);

  useEffect(() => {
    const loadCardsData = () => {
      const storedCards = localStorage.getItem('user_personal_credit_cards');
      if (storedCards) {
        try {
          const parsed = JSON.parse(storedCards);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setCards(parsed);
            setOrder((prev) => {
              const ids = parsed.map((c: CreditCardItem) => c.id);
              const kept = prev.filter((id) => ids.includes(id));
              const missing = ids.filter((id) => !kept.includes(id));
              return [...missing, ...kept];
            });
          } else {
            setCards(INITIAL_CARDS);
            setOrder(INITIAL_CARDS.map((c) => c.id));
          }
        } catch {}
      } else {
        localStorage.setItem('user_personal_credit_cards', JSON.stringify(INITIAL_CARDS));
      }

      const storedTxs = localStorage.getItem('user_personal_card_transactions');
      if (storedTxs) {
        try {
          setCardTxs(JSON.parse(storedTxs));
        } catch {}
      }
    };

    loadCardsData();

    window.addEventListener('user_pf_data_changed', loadCardsData);
    window.addEventListener('storage', loadCardsData);

    return () => {
      window.removeEventListener('user_pf_data_changed', loadCardsData);
      window.removeEventListener('storage', loadCardsData);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmDialog) setConfirmDialog(null);
        else if (showCardModal) setShowCardModal(false);
        else if (showTxModal) setShowTxModal(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmDialog, showCardModal, showTxModal]);

  const saveCards = (updated: CreditCardItem[]) => {
    setCards(updated);
    localStorage.setItem('user_personal_credit_cards', JSON.stringify(updated));
    window.dispatchEvent(new Event('user_pf_data_changed'));
  };

  const saveCardTransactions = (updated: CardTransaction[]) => {
    setCardTxs(updated);
    localStorage.setItem('user_personal_card_transactions', JSON.stringify(updated));
    window.dispatchEvent(new Event('user_pf_data_changed'));
  };

  const bringToFront = (id: string) => {
    setOrder((prev) => [...prev.filter((x) => x !== id), id]);
  };

  const activeCardId = order[order.length - 1] ?? cards[0]?.id;
  const activeCard = useMemo(
    () => cards.find((c) => c.id === activeCardId) ?? cards[0],
    [cards, activeCardId]
  );

  const fmtCardMoney = (val: number, curr: 'ARS' | 'BRL' | 'USD') =>
    valuesHidden ? '••••••' : formatCurrency(val, curr);

  const cardTotals = useMemo(() => {
    const map = new Map<string, { purchases: number; total: number; txs: CardTransaction[] }>();
    for (const c of cards) {
      const txs = cardTxs
        .filter((t) => t.cardId === c.id)
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      const purchases = txs.reduce((s, t) => s + (Number(t.amount) || 0), 0);
      map.set(c.id, {
        purchases,
        total: (Number(c.baseInvoice) || 0) + purchases,
        txs,
      });
    }
    return map;
  }, [cards, cardTxs]);

  const activeStats = activeCard
    ? cardTotals.get(activeCard.id) ?? { purchases: 0, total: 0, txs: [] }
    : { purchases: 0, total: 0, txs: [] };

  const activePct = activeCard?.limit
    ? Math.min(100, Math.round((activeStats.total / activeCard.limit) * 100))
    : 0;

  const activeAvailable = activeCard
    ? Math.max(0, activeCard.limit - activeStats.total)
    : 0;

  const filteredActiveTxs = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    if (!q) return activeStats.txs;
    return activeStats.txs.filter(
      (t) =>
        t.merchant.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
    );
  }, [activeStats.txs, txSearch]);

  // Card Handlers
  const handleOpenAddCardModal = () => {
    setEditingCardId(null);
    setName('');
    setBank('');
    setCurrency('ARS');
    setClosingDay(20);
    setDueDay(5);
    setLimit(1000000);
    setBaseInvoiceRaw('0,00');
    setSelectedColor(COLOR_THEMES[0].class);
    setShowCardModal(true);
  };

  const handleOpenEditCardModal = (card: CreditCardItem) => {
    setEditingCardId(card.id);
    setName(card.name);
    setBank(card.bank);
    setCurrency(card.currency);
    setClosingDay(card.closingDay);
    setDueDay(card.dueDay);
    setLimit(card.limit);
    setBaseInvoiceRaw(formatBrazilianNumber(card.baseInvoice || 0));
    setSelectedColor(card.color || COLOR_THEMES[0].class);
    setShowCardModal(true);
  };

  const handleSaveCard = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedBase = parseBrazilianCurrency(baseInvoiceRaw);

    if (editingCardId) {
      const updated = cards.map((c) =>
        c.id === editingCardId
          ? {
              ...c,
              name,
              bank,
              currency,
              closingDay,
              dueDay,
              limit,
              baseInvoice: parsedBase,
              color: selectedColor,
            }
          : c
      );
      saveCards(updated);
      notify(`Cartão "${name}" atualizado`);
    } else {
      const newCard: CreditCardItem = {
        id: `card-${Date.now()}`,
        name,
        bank,
        currency,
        closingDay,
        dueDay,
        limit,
        baseInvoice: parsedBase,
        color: selectedColor,
      };
      saveCards([...cards, newCard]);
      setOrder((prev) => [...prev, newCard.id]);
      notify(`Cartão "${name}" adicionado`);
    }

    setShowCardModal(false);
  };

  const handleDeleteCard = (card: CreditCardItem) => {
    setConfirmDialog({
      title: `Excluir "${card.name}"?`,
      description:
        'O cartão e os lançamentos vinculados a ele serão removidos deste dispositivo.',
      confirmLabel: 'Excluir cartão',
      danger: true,
      onConfirm: () => {
        const updated = cards.filter((c) => c.id !== card.id);
        saveCards(updated);
        saveCardTransactions(cardTxs.filter((t) => t.cardId !== card.id));
        setOrder((prev) => prev.filter((id) => id !== card.id));
        setConfirmDialog(null);
        notify(`Cartão "${card.name}" excluído`);
      },
    });
  };

  const handleOpenTxModal = (cardId?: string) => {
    setTargetCardId(cardId || activeCard?.id || cards[0]?.id || '');
    setTxMerchant('');
    setTxAmountRaw('');
    setTxInstallments('À vista');
    setTxDate(new Date().toISOString().split('T')[0]);
    setShowTxModal(true);
  };

  const handleSaveCardTx = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetCardId) return;
    const parsedAmt = parseBrazilianCurrency(txAmountRaw);
    if (parsedAmt <= 0) {
      notify('Informe um valor válido maior que zero.', false);
      return;
    }

    const selectedCard = cards.find((c) => c.id === targetCardId);
    const newTx: CardTransaction = {
      id: `card-tx-${Date.now()}`,
      cardId: targetCardId,
      date: txDate,
      merchant: txMerchant,
      amount: parsedAmt,
      currency: selectedCard ? selectedCard.currency : 'ARS',
      installments: txInstallments,
      category: txCategory,
    };

    saveCardTransactions([newTx, ...cardTxs]);
    bringToFront(targetCardId);
    setShowTxModal(false);
    notify('Compra registrada na fatura');
  };

  const handleDeleteCardTx = (id: string) => {
    saveCardTransactions(cardTxs.filter((t) => t.id !== id));
    notify('Lançamento removido');
  };

  const handleResetDefaultCards = () => {
    setConfirmDialog({
      title: 'Restaurar cartões padrão?',
      description:
        'Os cartões e lançamentos personalizados locais serão substituídos pelos cartões padrão iniciais.',
      confirmLabel: 'Restaurar padrão',
      danger: false,
      onConfirm: () => {
        localStorage.setItem('user_personal_credit_cards', JSON.stringify(INITIAL_CARDS));
        localStorage.removeItem('user_personal_card_transactions');
        setCards(INITIAL_CARDS);
        setCardTxs([]);
        setOrder(INITIAL_CARDS.map((c) => c.id));
        window.dispatchEvent(new Event('user_pf_data_changed'));
        setConfirmDialog(null);
        notify('Cartões padrão restaurados');
      },
    });
  };

  const PEEK = 48;
  const orderedCards = order
    .map((id) => cards.find((c) => c.id === id))
    .filter((c): c is CreditCardItem => Boolean(c));
  const depth = Math.max(0, orderedCards.length - 1);

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2 tracking-tight">
            <CardIcon className="w-5 h-5 text-indigo-400" />
            <span>{dict.creditCards.title}</span>
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400">
            Clique em qualquer cartão do leque para trazer à frente e gerenciar a fatura
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleResetDefaultCards}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl font-medium bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 text-xs transition-colors border border-zinc-800"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar padrão</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenTxModal(activeCard?.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs transition-colors border border-zinc-700"
          >
            <Plus className="w-4 h-4" />
            <span>Lançar Compra</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAddCardModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors text-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Cartão</span>
          </button>
        </div>
      </div>

      {/* Layout Bento 2 Colunas */}
      {cards.length === 0 ? (
        <div className="rounded-[26px] border border-white/10 bg-[#18181b] p-12 text-center space-y-3">
          <p className="text-sm text-zinc-300 font-medium">Nenhum cartão cadastrado</p>
          <button
            type="button"
            onClick={handleOpenAddCardModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Cadastrar primeiro cartão</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* ─── ESQUERDA: LEQUE DE CARTÕES HOLOGRÁFICOS ─── */}
          <section className="lg:col-span-5 rounded-[26px] border border-white/10 bg-[#18181b] p-5 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xs font-medium text-zinc-400">
                Meus Cartões <sup className="font-mono text-zinc-500">{cards.length}</sup>
              </h3>
              <span className="text-[11px] font-mono text-zinc-500">
                Toque no cartão de trás
              </span>
            </div>

            <div
              className="relative flex flex-col justify-end -mx-5 -mb-5 pt-2 overflow-hidden"
              onPointerMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                dragGlare.current = true;
                setGlare(((e.clientX - r.left) / r.width) * 100);
              }}
              onPointerLeave={() => {
                dragGlare.current = false;
              }}
            >
              <div className="relative">
                {orderedCards.map((c, pos) => {
                  const fromFront = orderedCards.length - 1 - pos;
                  const isFront = fromFront === 0;
                  const theme = resolveCardColors(c.color);

                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => !isFront && bringToFront(c.id)}
                      aria-label={`Cartão ${c.name}${isFront ? ', selecionado' : ', trazer para a frente'}`}
                      style={{
                        top: (depth - fromFront) * PEEK,
                        zIndex: pos + 1,
                        transform: `translateX(-50%) scale(${1 - fromFront * 0.055})`,
                        color: theme.ink,
                        transition: reduced
                          ? 'none'
                          : 'top 650ms cubic-bezier(0.34, 1.35, 0.64, 1), transform 650ms cubic-bezier(0.34, 1.35, 0.64, 1)',
                        cursor: isFront ? 'default' : 'pointer',
                      }}
                      className="absolute left-1/2 w-[calc(100%-32px)] max-w-[320px] rounded-2xl text-left origin-top shadow-[0_-10px_28px_-14px_rgba(0,0,0,0.8)] focus:outline-none"
                    >
                      <div className="relative w-full pt-[63%] rounded-2xl overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.45),inset_0_0_0_1px_rgba(255,255,255,0.16)]">
                        {/* Fundo degradê */}
                        <span
                          aria-hidden
                          className="absolute inset-0"
                          style={{
                            backgroundImage: [
                              'linear-gradient(180deg, oklch(1 0 0 / 0.28) 0%, transparent 34%)',
                              `radial-gradient(110% 90% at 100% 0%, ${theme.c2} 0%, transparent 60%)`,
                              `linear-gradient(135deg, ${theme.c1} 0%, ${theme.c2} 100%)`,
                            ].join(', '),
                          }}
                        />
                        {/* Película holográfica */}
                        <span
                          aria-hidden
                          className="absolute inset-0 mix-blend-soft-light pointer-events-none"
                          style={{
                            backgroundImage:
                              'linear-gradient(115deg, transparent 18%, oklch(0.9 0.12 350 / 0.55) 32%, oklch(0.92 0.1 220 / 0.55) 42%, oklch(0.94 0.14 130 / 0.5) 52%, oklch(0.92 0.12 60 / 0.45) 62%, transparent 78%)',
                            backgroundSize: '260% 100%',
                            backgroundPosition: `${glare + fromFront * 18}% 0`,
                            transition: reduced
                              ? 'none'
                              : 'background-position 700ms cubic-bezier(0.22, 1, 0.36, 1)',
                          }}
                        />

                        {/* Topo do cartão */}
                        <div className="absolute inset-x-0 top-0 p-4 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <CardChipSvg />
                            <span className="text-xs font-bold tracking-tight truncate">
                              {c.name}
                            </span>
                          </div>
                          <span className="text-[11px] font-mono font-semibold shrink-0 px-2 py-0.5 rounded-full bg-black/15">
                            {c.currency}
                          </span>
                        </div>

                        {/* NFC */}
                        <span
                          aria-hidden
                          className="absolute right-4 bottom-4 opacity-70"
                        >
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                            <path
                              d="M8.5 7.5a6 6 0 0 1 0 9M12 5a9.5 9.5 0 0 1 0 14M15.5 2.5a13 13 0 0 1 0 19"
                              stroke="currentColor"
                              strokeWidth="1.9"
                              strokeLinecap="round"
                            />
                          </svg>
                        </span>
                      </div>
                    </button>
                  );
                })}

                {/* Espaçador invisível que dá altura real à pilha */}
                <div
                  aria-hidden
                  className="invisible w-[calc(100%-32px)] max-w-[320px] mx-auto"
                  style={{ marginTop: depth * PEEK }}
                >
                  <div className="pt-[34%]" />
                </div>
              </div>

              {/* Painel fosco inferior */}
              {activeCard && (
                <div className="relative z-10 h-24 px-5 pb-4 pt-3 flex items-end justify-between gap-3 bg-[#18181b]/80 backdrop-blur-xl border-t border-white/10">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      {activeCard.bank}
                    </p>
                    <p className="text-[11px] text-zinc-400 mt-0.5 font-mono">
                      Fecha dia {activeCard.closingDay} · Vence dia {activeCard.dueDay}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                      Fatura atual
                    </p>
                    <p className="text-base font-bold font-mono text-white tabular-nums">
                      {fmtCardMoney(activeStats.total, activeCard.currency)}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* ─── DIREITA: DETALHE & LANÇAMENTOS DO CARTÃO SELECIONADO ─── */}
          {activeCard && (
            <section className="lg:col-span-7 rounded-[26px] border border-white/10 bg-[#18181b] p-5 space-y-5">
              {/* Barra de troca rápida entre cartões + ações */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
                <div className="flex flex-wrap items-center gap-1.5">
                  {cards.map((c) => {
                    const isActive = c.id === activeCard.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => bringToFront(c.id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                          isActive
                            ? 'bg-white text-zinc-950 font-semibold'
                            : 'bg-zinc-900 border border-white/10 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {c.name} ({c.currency})
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleOpenEditCardModal(activeCard)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-200 transition-colors"
                  >
                    <Pencil size={13} />
                    <span>Editar cartão / fatura</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCard(activeCard)}
                    title="Excluir cartão"
                    className="p-2 rounded-xl bg-zinc-900 hover:bg-rose-500/15 border border-zinc-800 text-zinc-400 hover:text-rose-400 transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {/* KPIs do cartão ativo */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-2xl bg-zinc-900/80 border border-white/5 p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                    Fatura atual
                  </p>
                  <p className="text-xl font-bold font-mono text-white tabular-nums mt-1">
                    {fmtCardMoney(activeStats.total, activeCard.currency)}
                  </p>
                </div>
                <div className="rounded-2xl bg-zinc-900/80 border border-white/5 p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                    Limite total
                  </p>
                  <p className="text-xl font-bold font-mono text-zinc-200 tabular-nums mt-1">
                    {fmtCardMoney(activeCard.limit, activeCard.currency)}
                  </p>
                </div>
                <div className="rounded-2xl bg-zinc-900/80 border border-white/5 p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                    Disponível
                  </p>
                  <p className="text-xl font-bold font-mono text-emerald-400 tabular-nums mt-1">
                    {fmtCardMoney(activeAvailable, activeCard.currency)}
                  </p>
                </div>
              </div>

              {/* Barra de uso do limite */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-zinc-400 font-mono tabular-nums">
                  <span>Uso do limite</span>
                  <span
                    className={
                      activePct >= 85
                        ? 'text-rose-400 font-semibold'
                        : activePct >= 65
                        ? 'text-amber-300 font-semibold'
                        : 'text-zinc-200 font-semibold'
                    }
                  >
                    {valuesHidden ? '••%' : `${activePct}% utilizado`}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-zinc-950 border border-white/5 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      activePct >= 85
                        ? 'bg-rose-500'
                        : activePct >= 65
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${activePct}%` }}
                  />
                </div>
              </div>

              {/* Lista de compras da fatura */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                    <Receipt size={14} className="text-indigo-400" />
                    <span>Lançamentos na fatura ({activeStats.txs.length})</span>
                  </h4>

                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 sm:w-48">
                      <Search
                        size={13}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500"
                      />
                      <input
                        value={txSearch}
                        onChange={(e) => setTxSearch(e.target.value)}
                        placeholder="Filtrar compras..."
                        className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenTxModal(activeCard.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/30 text-indigo-300 text-xs font-semibold transition-colors shrink-0"
                    >
                      <Plus size={13} />
                      <span>Compra</span>
                    </button>
                  </div>
                </div>

                {filteredActiveTxs.length === 0 ? (
                  <div className="rounded-2xl border border-white/5 bg-zinc-900/40 p-8 text-center text-xs text-zinc-500">
                    {activeStats.txs.length === 0
                      ? 'Nenhuma compra lançada neste cartão ainda.'
                      : 'Nenhuma compra encontrada nesta busca.'}
                  </div>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {filteredActiveTxs.map((tx) => (
                      <div
                        key={tx.id}
                        className="px-3.5 py-2.5 rounded-xl bg-zinc-900/70 border border-white/5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-xs sm:text-sm font-medium text-zinc-100 truncate">
                              {tx.merchant}
                            </p>
                            {tx.installments && (
                              <span className="text-[10px] bg-zinc-800 text-zinc-300 px-1.5 py-0.5 rounded font-mono">
                                {tx.installments}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-zinc-500 mt-0.5">
                            {tx.date} · {tx.category}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs sm:text-sm font-semibold font-mono text-rose-400 tabular-nums">
                            {fmtCardMoney(tx.amount, tx.currency)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteCardTx(tx.id)}
                            title="Excluir compra"
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Modal Criar / Editar Cartão */}
      {showCardModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowCardModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="p-6 rounded-2xl border border-zinc-800 w-full max-w-md bg-zinc-950 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <CardIcon className="w-5 h-5 text-indigo-400" />
                {editingCardId ? 'Editar Cartão de Crédito' : 'Novo Cartão de Crédito'}
              </h3>
              <button
                type="button"
                onClick={() => setShowCardModal(false)}
                className="text-zinc-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveCard} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs text-zinc-400 font-semibold">Nome do Cartão</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Tarjeta Visa Signature, Nubank Ultravioleta"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-white focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-zinc-400 font-semibold">Banco / Emissor</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Banco Galicia, Nubank, Itaú"
                  value={bank}
                  onChange={(e) => setBank(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-white focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400 font-semibold">Moeda</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as any)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-sm font-semibold text-white focus:border-indigo-500 outline-none"
                  >
                    <option value="ARS">$ ARS (Argentina)</option>
                    <option value="BRL">R$ BRL (Brasil)</option>
                    <option value="USD">$ USD (Dólar)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs text-zinc-400 font-semibold">Limite Total</label>
                  <input
                    type="number"
                    required
                    step="100"
                    value={limit}
                    onChange={(e) => setLimit(Number(e.target.value))}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs text-indigo-400 font-semibold">
                  Valor Fixo Base da Fatura Atual
                </label>
                <input
                  type="text"
                  required
                  value={baseInvoiceRaw}
                  onChange={(e) => setBaseInvoiceRaw(e.target.value)}
                  onBlur={() => {
                    const p = parseBrazilianCurrency(baseInvoiceRaw);
                    setBaseInvoiceRaw(formatBrazilianNumber(p));
                  }}
                  className="w-full bg-zinc-900 border border-indigo-500/40 rounded-xl px-3 py-2 text-sm font-mono text-white focus:border-indigo-500 outline-none"
                />
                <p className="text-[11px] text-zinc-500">
                  Soma automaticamente com as compras lançadas abaixo.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400 font-semibold">Fechamento (dia)</label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    required
                    value={closingDay}
                    onChange={(e) => setClosingDay(Number(e.target.value))}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:border-indigo-500 outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs text-zinc-400 font-semibold">Vencimento (dia)</label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    required
                    value={dueDay}
                    onChange={(e) => setDueDay(Number(e.target.value))}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-zinc-400 font-semibold">Cor do Cartão</label>
                <div className="flex flex-wrap gap-2 bg-zinc-900 p-2.5 rounded-xl border border-zinc-800">
                  {COLOR_THEMES.map((theme) => (
                    <button
                      key={theme.name}
                      type="button"
                      onClick={() => setSelectedColor(theme.class)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                        selectedColor === theme.class
                          ? 'border-white bg-zinc-800 text-white'
                          : 'border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${theme.bgDot}`} />
                      <span>{theme.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowCardModal(false)}
                  className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5"
                >
                  <Check size={14} />
                  <span>Salvar Cartão</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Lançar Compra no Cartão */}
      {showTxModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowTxModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="p-6 rounded-2xl border border-zinc-800 w-full max-w-md bg-zinc-950 space-y-4 shadow-2xl"
          >
            <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-indigo-400" />
                Lançar Compra no Cartão
              </h3>
              <button
                type="button"
                onClick={() => setShowTxModal(false)}
                className="text-zinc-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveCardTx} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs text-zinc-400 font-semibold">Cartão</label>
                <select
                  value={targetCardId}
                  onChange={(e) => setTargetCardId(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-sm font-semibold text-white focus:border-indigo-500 outline-none"
                >
                  {cards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.currency})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-400 flex items-center gap-1">
                  <Building2 size={13} className="text-indigo-400" />
                  Estabelecimento / Loja
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Coto, Mercado Livre, Amazon, Uber"
                  value={txMerchant}
                  onChange={(e) => setTxMerchant(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-white focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-400 flex items-center gap-1">
                    <DollarSign size={13} className="text-indigo-400" />
                    Valor
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: 150,00"
                    value={txAmountRaw}
                    onChange={(e) => setTxAmountRaw(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-sm font-mono text-white focus:border-indigo-500 outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-400">Parcelas</label>
                  <select
                    value={txInstallments}
                    onChange={(e) => setTxInstallments(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-sm font-semibold text-white focus:border-indigo-500 outline-none"
                  >
                    <option value="À vista">À vista (1x)</option>
                    <option value="2x">2x parcelado</option>
                    <option value="3x">3x parcelado</option>
                    <option value="6x">6x parcelado</option>
                    <option value="12x">12x parcelado</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-400 flex items-center gap-1">
                    <Calendar size={13} className="text-indigo-400" />
                    Data
                  </label>
                  <input
                    type="date"
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-400 flex items-center gap-1">
                    <Tag size={13} className="text-indigo-400" />
                    Categoria
                  </label>
                  <select
                    value={txCategory}
                    onChange={(e) => setTxCategory(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                  >
                    <option value="Alimentação & Supermercado">Alimentação</option>
                    <option value="Filhos & Família">Filhos & Família</option>
                    <option value="Lazer & Entretenimento">Lazer</option>
                    <option value="Moradia & Serviços">Moradia</option>
                    <option value="Saúde & Bem-Estar">Saúde</option>
                    <option value="Transporte & Veículo">Transporte</option>
                    <option value="Compras & Vestuário">Compras</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowTxModal(false)}
                  className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5"
                >
                  <Check size={14} />
                  <span>Salvar Compra</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Confirmação In-App */}
      {confirmDialog && (
        <div
          className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setConfirmDialog(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  confirmDialog.danger
                    ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                    : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-zinc-100">{confirmDialog.title}</h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {confirmDialog.description}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmDialog.onConfirm}
                className={`px-4 py-2 rounded-xl text-xs font-semibold text-white transition-colors ${
                  confirmDialog.danger
                    ? 'bg-rose-600 hover:bg-rose-500'
                    : 'bg-indigo-600 hover:bg-indigo-500'
                }`}
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-[70] flex items-center gap-2 px-4 py-3 rounded-xl border border-zinc-700 bg-zinc-900/95 text-xs font-medium text-zinc-100 shadow-xl">
          {toast.ok ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}
    </div>
  );
}
