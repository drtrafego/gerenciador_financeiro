'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  PieChart,
  Plus,
  Search,
  ChevronLeft,
  ChevronRight,
  Calendar,
  RotateCcw,
  Pencil,
  Trash2,
  X,
  Check,
  AlertTriangle,
  CheckCircle2,
  ArrowUpRight,
  SlidersHorizontal,
  Tag,
  EyeOff,
  Eye,
  Inbox,
} from 'lucide-react';
import { useProfile } from '@/lib/contexts/ProfileContext';
import { useValuesVisibility } from '@/lib/contexts/ValuesVisibilityContext';
import { DICTIONARY } from '@/lib/i18n/dict';
import {
  Currency,
  RatesMap,
  convertAmount,
  formatCurrency,
  parseBrazilianCurrency,
  formatBrazilianNumber,
} from '@/lib/currency/format';
import { PersonalTransaction } from '@/lib/agent/services/personalTransactions';
import {
  PersonalCategory,
  DEFAULT_PERSONAL_CATEGORIES,
  CATEGORY_COLOR_PALETTE,
  EMOJI_OPTIONS,
  normalizePersonalCategoriesList,
  resolveBestCategoryId,
  resolveCategoryHex,
  resolveCategoryDot,
} from '@/lib/personal/categories';

type SortMode = 'spent' | 'percent' | 'alpha';

type DrawerState =
  | { kind: 'category'; categoryId: string }
  | { kind: 'uncategorized' }
  | null;

type ToastItem = {
  id: string;
  type: 'success' | 'error';
  message: string;
};

type ConfirmState = {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
} | null;

interface PersonalCategoriesClientProps {
  displayCurrency?: Currency;
  rate?: RatesMap;
  initialTransactions: PersonalTransaction[];
  initialCategories?: any[];
}

const MONTH_NAMES_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const MONTH_NAMES_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

function getCurrentBrtDate(): Date {
  return new Date(Date.now() - 3 * 3600 * 1000);
}

function getCurrentBrtMonthKey(): string {
  const brt = getCurrentBrtDate();
  const y = brt.getUTCFullYear();
  const m = String(brt.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function shiftMonthKey(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr) || 2026;
  const m = Number(mStr) || 1;
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(monthKey: string, lang: 'pt' | 'es'): string {
  if (monthKey === 'all') {
    return lang === 'pt' ? 'Todo o período' : 'Todo el período';
  }
  const [yStr, mStr] = monthKey.split('-');
  const idx = Math.max(0, Math.min(11, (Number(mStr) || 1) - 1));
  const names = lang === 'es' ? MONTH_NAMES_ES : MONTH_NAMES_PT;
  return `${names[idx]} ${yStr}`;
}

function getMonthPaceInfo(monthKey: string, currentMonthKey: string) {
  if (monthKey !== currentMonthKey || monthKey === 'all') {
    return null;
  }
  const brt = getCurrentBrtDate();
  const year = brt.getUTCFullYear();
  const monthIdx = brt.getUTCMonth();
  const dayOfMonth = brt.getUTCDate();
  const daysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  const pacePct = Math.min(100, Math.max(1, Math.round((dayOfMonth / daysInMonth) * 100)));
  return { dayOfMonth, daysInMonth, pacePct };
}

function formatShortDate(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

function memberBadgeStyle(tag?: string) {
  if (!tag) return null;
  const lower = tag.toLowerCase();
  if (lower.includes('amanda') && !lower.includes('gast')) {
    return { label: tag, cls: 'bg-pink-500/15 text-pink-300 border-pink-500/25' };
  }
  if (lower.includes('gast') && !lower.includes('amanda')) {
    return { label: tag, cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/25' };
  }
  return { label: tag, cls: 'bg-zinc-800 text-zinc-300 border-zinc-700' };
}

export default function PersonalCategoriesClient({
  displayCurrency: propCurrency = 'BRL',
  rate: propRate,
  initialTransactions,
  initialCategories,
}: PersonalCategoriesClientProps) {
  const router = useRouter();
  const { lang } = useProfile();
  const { hidden: valuesHidden } = useValuesVisibility();
  const dict = DICTIONARY[lang];

  const currentMonthKey = useMemo(() => getCurrentBrtMonthKey(), []);

  // ─── ESTADO DE MOEDA & CÂMBIO ───
  const [activeCurrency, setActiveCurrency] = useState<Currency>(propCurrency || 'BRL');
  const [customArsPerBrl, setCustomArsPerBrl] = useState<number>(300.35);

  useEffect(() => {
    const savedCurr = localStorage.getItem('display_currency') as Currency | null;
    if (savedCurr && ['BRL', 'USD', 'ARS'].includes(savedCurr)) {
      setActiveCurrency(savedCurr);
    }
    const rateMode = localStorage.getItem('pf_ars_rate_mode');
    const savedRate = localStorage.getItem('pf_custom_ars_brl');
    if (rateMode === 'manual' && savedRate && !isNaN(Number(savedRate)) && Number(savedRate) > 0) {
      setCustomArsPerBrl(Number(savedRate));
    }

    let isMounted = true;
    fetch('/api/currency/rates')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!isMounted || !data?.success || !data?.rates) return;
        const mode = localStorage.getItem('pf_ars_rate_mode');
        if (mode !== 'manual') {
          const blue = data.rates.arsPerBrlBlue || data.rates.arsPerBrl || 300.35;
          setCustomArsPerBrl(blue);
        }
      })
      .catch(() => {});

    const onCurrencyChange = (e: any) => {
      const nextCurr = (e?.detail || e) as Currency;
      if (nextCurr && ['BRL', 'USD', 'ARS'].includes(nextCurr)) {
        setActiveCurrency(nextCurr);
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'display_currency' && e.newValue && ['BRL', 'USD', 'ARS'].includes(e.newValue)) {
        setActiveCurrency(e.newValue as Currency);
      }
      if (e.key === 'pf_custom_ars_brl' && e.newValue && !isNaN(Number(e.newValue))) {
        setCustomArsPerBrl(Number(e.newValue));
      }
    };

    window.addEventListener('currency-change', onCurrencyChange);
    window.addEventListener('storage', onStorage);
    return () => {
      isMounted = false;
      window.removeEventListener('currency-change', onCurrencyChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    if (propCurrency && ['BRL', 'USD', 'ARS'].includes(propCurrency)) {
      const saved = typeof window !== 'undefined' ? localStorage.getItem('display_currency') : null;
      if (!saved) setActiveCurrency(propCurrency);
    }
  }, [propCurrency]);

  const effectiveRates: RatesMap = useMemo(() => {
    const usdBrl = propRate?.usd_brl && propRate.usd_brl > 0 ? propRate.usd_brl : 5.87;
    return {
      usd_brl: usdBrl,
      usd_ars: usdBrl * customArsPerBrl,
    };
  }, [propRate, customArsPerBrl]);

  const toActive = (amount: number, fromCurr: Currency): number =>
    convertAmount(amount, fromCurr, activeCurrency, effectiveRates);

  const formatVal = (amount: number, curr: Currency = activeCurrency): string =>
    valuesHidden ? '••••••' : formatCurrency(amount, curr);

  // ─── CATEGORIAS & TRANSAÇÕES ───
  const [categories, setCategories] = useState<PersonalCategory[]>(() =>
    normalizePersonalCategoriesList(initialCategories)
  );
  const [transactions, setTransactions] = useState<PersonalTransaction[]>(initialTransactions || []);

  // Sincronização inicial com localStorage se Neon ainda não tinha categorias
  useEffect(() => {
    if (initialCategories && initialCategories.length > 0) {
      const normalized = normalizePersonalCategoriesList(initialCategories);
      setCategories(normalized);
      localStorage.setItem('personal_custom_categories', JSON.stringify(normalized));
    } else {
      const storedCats = localStorage.getItem('personal_custom_categories');
      if (storedCats) {
        try {
          const parsed = JSON.parse(storedCats);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setCategories(normalizePersonalCategoriesList(parsed));
          }
        } catch {}
      }
    }
  }, [initialCategories]);

  // Escuta alterações feitas em outras abas/componentes
  useEffect(() => {
    const onPfChange = () => {
      const storedCats = localStorage.getItem('personal_custom_categories');
      if (storedCats) {
        try {
          const parsed = JSON.parse(storedCats);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setCategories(normalizePersonalCategoriesList(parsed));
          }
        } catch {}
      }
    };
    window.addEventListener('user_pf_data_changed', onPfChange);
    return () => window.removeEventListener('user_pf_data_changed', onPfChange);
  }, []);

  // ─── FILTROS & UI STATE ───
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);
  const [hideInternalTransfers, setHideInternalTransfers] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortMode, setSortMode] = useState<SortMode>('spent');
  const [drawerState, setDrawerState] = useState<DrawerState>(null);
  const [selectedSubfilter, setSelectedSubfilter] = useState<string | null>(null);
  const [hoveredSegmentId, setHoveredSegmentId] = useState<string | null>(null);

  // Inline limit editing inside drawer
  const [isEditingLimit, setIsEditingLimit] = useState<boolean>(false);
  const [inlineLimitRaw, setInlineLimitRaw] = useState<string>('');
  const [newDrawerSubcat, setNewDrawerSubcat] = useState<string>('');

  // Saving state per transaction row
  const [updatingTxIds, setUpdatingTxIds] = useState<Record<string, boolean>>({});
  const [isSavingCategories, setIsSavingCategories] = useState<boolean>(false);

  // Category Create/Edit Modal
  const [showModal, setShowModal] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [namePt, setNamePt] = useState<string>('');
  const [nameEs, setNameEs] = useState<string>('');
  const [limitRaw, setLimitRaw] = useState<string>('1.500,00');
  const [modalSubcats, setModalSubcats] = useState<string[]>([]);
  const [modalSubcatInput, setModalSubcatInput] = useState<string>('');
  const [selectedEmoji, setSelectedEmoji] = useState<string>('📂');
  const [selectedColor, setSelectedColor] = useState<string>(CATEGORY_COLOR_PALETTE[0].badgeClass);

  // Confirm Dialog & Toasts
  const [confirmState, setConfirmState] = useState<ConfirmState>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const drawerRef = useRef<HTMLDivElement | null>(null);

  const pushToast = (message: string, type: 'success' | 'error' = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  };

  // Fecha drawer / modais com Esc
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmState) setConfirmState(null);
        else if (showModal) setShowModal(false);
        else if (drawerState) setDrawerState(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmState, showModal, drawerState]);

  // Reset subfilter & inline limit editing when switching drawer target
  useEffect(() => {
    setSelectedSubfilter(null);
    setIsEditingLimit(false);
    setNewDrawerSubcat('');
  }, [drawerState]);

  // ─── PERSISTÊNCIA ───
  const persistCategories = async (nextCats: PersonalCategory[], toastMessage?: string) => {
    setCategories(nextCats);
    setIsSavingCategories(true);
    try {
      localStorage.setItem('personal_custom_categories', JSON.stringify(nextCats));
      window.dispatchEvent(new Event('user_pf_data_changed'));

      const res = await fetch('/api/personal/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_categories', categories: nextCats }),
      });
      if (!res.ok) throw new Error('Falha ao salvar no banco de dados');

      if (toastMessage) pushToast(toastMessage, 'success');
      router.refresh();
    } catch (err) {
      console.warn('Erro ao salvar categorias:', err);
      pushToast('Não foi possível sincronizar as categorias na nuvem.', 'error');
    } finally {
      setIsSavingCategories(false);
    }
  };

  const persistTransactionUpdate = async (
    tx: PersonalTransaction,
    updates: Partial<PersonalTransaction>,
    toastMessage: string
  ) => {
    const previousTx = tx;
    const optimisticTx: PersonalTransaction = { ...tx, ...updates };

    setUpdatingTxIds((prev) => ({ ...prev, [tx.id]: true }));
    setTransactions((prev) => prev.map((item) => (item.id === tx.id ? optimisticTx : item)));

    try {
      const res = await fetch('/api/personal/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update', transaction: optimisticTx }),
      });
      if (!res.ok) throw new Error('Erro HTTP ao atualizar lançamento');

      // Atualiza cache local se existir
      try {
        const stored = localStorage.getItem('user_personal_transactions');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            const nextStored = parsed.map((item: any) =>
              item.id === tx.id ? optimisticTx : item
            );
            localStorage.setItem('user_personal_transactions', JSON.stringify(nextStored));
          }
        }
      } catch {}

      window.dispatchEvent(new Event('user_pf_data_changed'));
      pushToast(toastMessage, 'success');
    } catch (err) {
      // Reverte estado otimista
      setTransactions((prev) => prev.map((item) => (item.id === tx.id ? previousTx : item)));
      pushToast('Erro ao atualizar lançamento. Tente novamente.', 'error');
    } finally {
      setUpdatingTxIds((prev) => {
        const copy = { ...prev };
        delete copy[tx.id];
        return copy;
      });
    }
  };

  // ─── CÁLCULOS POR PERÍODO E CATEGORIA ───
  const periodExpenses = useMemo(() => {
    return transactions.filter((t) => {
      if (!t || t.type !== 'expense') return false;
      if (hideInternalTransfers && t.isInternalTransfer) return false;
      if (selectedMonth !== 'all') {
        return (t.date || '').startsWith(selectedMonth);
      }
      return true;
    });
  }, [transactions, selectedMonth, hideInternalTransfers]);

  const paceInfo = useMemo(
    () => getMonthPaceInfo(selectedMonth, currentMonthKey),
    [selectedMonth, currentMonthKey]
  );

  const enriched = useMemo(() => {
    const byCatId = new Map<string, { txs: PersonalTransaction[]; spentActive: number }>();
    for (const c of categories) {
      byCatId.set(c.id, { txs: [], spentActive: 0 });
    }
    const uncategorizedTxs: PersonalTransaction[] = [];
    let uncategorizedSpent = 0;

    for (const tx of periodExpenses) {
      const catId = resolveBestCategoryId(tx.category, categories);
      const valActive = toActive(Number(tx.amount) || 0, (tx.currency || 'BRL') as Currency);
      if (catId && byCatId.has(catId)) {
        const bucket = byCatId.get(catId)!;
        bucket.txs.push(tx);
        bucket.spentActive += valActive;
      } else {
        uncategorizedTxs.push(tx);
        uncategorizedSpent += valActive;
      }
    }

    const items = categories.map((cat) => {
      const bucket = byCatId.get(cat.id) || { txs: [], spentActive: 0 };
      const limitActive = toActive(cat.limit || 0, 'BRL');
      const pct = limitActive > 0 ? Math.round((bucket.spentActive / limitActive) * 100) : 0;
      const remainingActive = limitActive - bucket.spentActive;
      return {
        category: cat,
        spentActive: bucket.spentActive,
        limitActive,
        remainingActive,
        pct,
        txCount: bucket.txs.length,
        txs: bucket.txs.sort((a, b) => (b.date || '').localeCompare(a.date || '')),
        hex: resolveCategoryHex(cat.color),
        dotClass: resolveCategoryDot(cat.color),
      };
    });

    const totalBudgetActive = items.reduce((s, i) => s + i.limitActive, 0);
    const totalSpentCategorized = items.reduce((s, i) => s + i.spentActive, 0);
    const totalSpentActive = totalSpentCategorized + uncategorizedSpent;
    const totalRemainingActive = totalBudgetActive - totalSpentActive;
    const totalPct =
      totalBudgetActive > 0 ? Math.round((totalSpentActive / totalBudgetActive) * 100) : 0;

    return {
      items,
      uncategorizedTxs: uncategorizedTxs.sort((a, b) => (b.date || '').localeCompare(a.date || '')),
      uncategorizedSpent,
      totalBudgetActive,
      totalSpentActive,
      totalRemainingActive,
      totalPct,
    };
  }, [categories, periodExpenses, activeCurrency, effectiveRates]);

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? enriched.items.filter((item) => {
          const pt = item.category.namePt.toLowerCase();
          const es = item.category.nameEs.toLowerCase();
          const subMatch = item.category.subcategories.some((s) => s.toLowerCase().includes(q));
          return pt.includes(q) || es.includes(q) || subMatch;
        })
      : enriched.items;

    const sorted = [...filtered];
    if (sortMode === 'spent') {
      sorted.sort((a, b) => b.spentActive - a.spentActive || b.pct - a.pct);
    } else if (sortMode === 'percent') {
      sorted.sort((a, b) => b.pct - a.pct || b.spentActive - a.spentActive);
    } else {
      sorted.sort((a, b) => {
        const na = lang === 'es' ? a.category.nameEs : a.category.namePt;
        const nb = lang === 'es' ? b.category.nameEs : b.category.namePt;
        return na.localeCompare(nb, 'pt-BR');
      });
    }
    return sorted;
  }, [enriched.items, searchQuery, sortMode, lang]);

  // ─── MODAL HANDLERS ───
  const openCreateModal = () => {
    setEditingId(null);
    setNamePt('');
    setNameEs('');
    setLimitRaw('1.500,00');
    setModalSubcats([]);
    setModalSubcatInput('');
    setSelectedEmoji('📂');
    setSelectedColor(CATEGORY_COLOR_PALETTE[0].badgeClass);
    setShowModal(true);
  };

  const openEditModal = (cat: PersonalCategory) => {
    setEditingId(cat.id);
    setNamePt(cat.namePt);
    setNameEs(cat.nameEs || cat.namePt);
    setLimitRaw(formatBrazilianNumber(cat.limit));
    setModalSubcats(Array.isArray(cat.subcategories) ? [...cat.subcategories] : []);
    setModalSubcatInput('');
    setSelectedEmoji(cat.emoji || '📂');
    setSelectedColor(cat.color || CATEGORY_COLOR_PALETTE[0].badgeClass);
    setShowModal(true);
  };

  const addModalSubcatTokens = (rawText: string) => {
    const tokens = rawText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;
    setModalSubcats((prev) => Array.from(new Set([...prev, ...tokens])));
    setModalSubcatInput('');
  };

  const handleSaveCategoryModal = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNamePt = namePt.trim();
    if (!cleanNamePt) return;

    const parsedLimit = parseBrazilianCurrency(limitRaw);
    const finalLimit = parsedLimit > 0 ? parsedLimit : 1000;

    // Caso o usuário tenha digitado algo no input e não pressionado Enter ainda
    const extraFromInput = modalSubcatInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const finalSubcats = Array.from(new Set([...modalSubcats, ...extraFromInput]));

    if (editingId) {
      const updated = categories.map((c) =>
        c.id === editingId
          ? {
              ...c,
              namePt: cleanNamePt,
              nameEs: nameEs.trim() || cleanNamePt,
              limit: finalLimit,
              subcategories: finalSubcats.length > 0 ? finalSubcats : ['Geral'],
              emoji: selectedEmoji,
              color: selectedColor,
            }
          : c
      );
      persistCategories(updated, `Categoria "${cleanNamePt}" atualizada`);
    } else {
      const newCat: PersonalCategory = {
        id: `custom-cat-${Date.now()}`,
        namePt: cleanNamePt,
        nameEs: nameEs.trim() || cleanNamePt,
        subcategories: finalSubcats.length > 0 ? finalSubcats : ['Geral'],
        limit: finalLimit,
        spent: 0,
        color: selectedColor,
        emoji: selectedEmoji,
      };
      persistCategories([...categories, newCat], `Categoria "${cleanNamePt}" criada`);
    }

    setShowModal(false);
  };

  const requestDeleteCategory = (cat: PersonalCategory) => {
    const displayName = lang === 'es' ? cat.nameEs : cat.namePt;
    setConfirmState({
      title: `Excluir "${displayName}"?`,
      description:
        'A categoria será removida do seu orçamento. Os lançamentos existentes não serão apagados e ficarão disponíveis para recategorizar.',
      confirmLabel: 'Excluir categoria',
      danger: true,
      onConfirm: () => {
        const next = categories.filter((c) => c.id !== cat.id);
        if (drawerState?.kind === 'category' && drawerState.categoryId === cat.id) {
          setDrawerState(null);
        }
        persistCategories(next, `Categoria "${displayName}" removida`);
        setConfirmState(null);
      },
    });
  };

  const requestResetDefaults = () => {
    setConfirmState({
      title: 'Restaurar categorias padrão?',
      description:
        'Suas categorias, cores, emojis e metas serão restaurados para a configuração padrão do sistema.',
      confirmLabel: 'Restaurar padrão',
      danger: false,
      onConfirm: () => {
        persistCategories(DEFAULT_PERSONAL_CATEGORIES, 'Categorias padrão restauradas');
        setConfirmState(null);
      },
    });
  };

  // ─── DRAWER ACTIVE DATA ───
  const activeCategoryItem = useMemo(() => {
    if (drawerState?.kind !== 'category') return null;
    return enriched.items.find((i) => i.category.id === drawerState.categoryId) || null;
  }, [drawerState, enriched.items]);

  const drawerSubcategoryBreakdown = useMemo(() => {
    if (!activeCategoryItem) return [];
    const map = new Map<string, { label: string; spent: number; count: number }>();

    // Inicializa subcategorias cadastradas mesmo com gasto 0
    for (const sub of activeCategoryItem.category.subcategories) {
      map.set(sub, { label: sub, spent: 0, count: 0 });
    }

    for (const tx of activeCategoryItem.txs) {
      const rawSub = (tx.subcategory || '').trim();
      const catNames = [
        activeCategoryItem.category.namePt.toLowerCase(),
        activeCategoryItem.category.nameEs.toLowerCase(),
      ];
      const key =
        !rawSub || catNames.includes(rawSub.toLowerCase())
          ? 'Geral / Outros'
          : rawSub;
      const existing = map.get(key) || { label: key, spent: 0, count: 0 };
      existing.spent += toActive(Number(tx.amount) || 0, (tx.currency || 'BRL') as Currency);
      existing.count += 1;
      map.set(key, existing);
    }

    return Array.from(map.values()).sort((a, b) => b.spent - a.spent || b.count - a.count);
  }, [activeCategoryItem, activeCurrency, effectiveRates]);

  const drawerTransactions = useMemo(() => {
    if (drawerState?.kind === 'uncategorized') {
      return enriched.uncategorizedTxs;
    }
    if (!activeCategoryItem) return [];
    if (!selectedSubfilter) return activeCategoryItem.txs;

    return activeCategoryItem.txs.filter((tx) => {
      const rawSub = (tx.subcategory || '').trim();
      const catNames = [
        activeCategoryItem.category.namePt.toLowerCase(),
        activeCategoryItem.category.nameEs.toLowerCase(),
      ];
      const normalized =
        !rawSub || catNames.includes(rawSub.toLowerCase()) ? 'Geral / Outros' : rawSub;
      return normalized === selectedSubfilter;
    });
  }, [drawerState, activeCategoryItem, enriched.uncategorizedTxs, selectedSubfilter]);

  const handleSaveInlineLimit = () => {
    if (!activeCategoryItem) return;
    const parsed = parseBrazilianCurrency(inlineLimitRaw);
    if (parsed <= 0) {
      pushToast('Informe um limite maior que zero.', 'error');
      return;
    }
    const updated = categories.map((c) =>
      c.id === activeCategoryItem.category.id ? { ...c, limit: parsed } : c
    );
    setIsEditingLimit(false);
    persistCategories(updated, 'Meta mensal atualizada');
  };

  const handleAddSubcatInDrawer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCategoryItem) return;
    const clean = newDrawerSubcat.trim();
    if (!clean) return;
    const existing = activeCategoryItem.category.subcategories || [];
    if (existing.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setNewDrawerSubcat('');
      return;
    }
    const updated = categories.map((c) =>
      c.id === activeCategoryItem.category.id
        ? { ...c, subcategories: [...existing, clean] }
        : c
    );
    setNewDrawerSubcat('');
    persistCategories(updated, `Subcategoria "${clean}" adicionada`);
  };

  const handleRemoveSubcatInDrawer = (subName: string) => {
    if (!activeCategoryItem) return;
    const updated = categories.map((c) =>
      c.id === activeCategoryItem.category.id
        ? {
            ...c,
            subcategories: (c.subcategories || []).filter((s) => s !== subName),
          }
        : c
    );
    if (selectedSubfilter === subName) setSelectedSubfilter(null);
    persistCategories(updated, `Subcategoria "${subName}" removida`);
  };

  // Segmentos proporcionais da barra de saúde
  const segmentedItems = useMemo(() => {
    if (enriched.totalSpentActive <= 0) return [];
    const list = enriched.items
      .filter((i) => i.spentActive > 0)
      .map((i) => ({
        id: i.category.id,
        label: lang === 'es' ? i.category.nameEs : i.category.namePt,
        emoji: i.category.emoji || '📂',
        spent: i.spentActive,
        sharePct: (i.spentActive / enriched.totalSpentActive) * 100,
        hex: i.hex,
      }))
      .sort((a, b) => b.spent - a.spent);

    if (enriched.uncategorizedSpent > 0) {
      list.push({
        id: '__uncategorized__',
        label: 'Sem categoria',
        emoji: '❔',
        spent: enriched.uncategorizedSpent,
        sharePct: (enriched.uncategorizedSpent / enriched.totalSpentActive) * 100,
        hex: '#52525b',
      });
    }
    return list;
  }, [enriched, lang]);

  return (
    <div className="space-y-6 pb-10">
      {/* ─── TOP HEADER + CONTROLES DE PERÍODO ─── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl sm:text-2xl font-bold text-zinc-100 tracking-tight flex items-center gap-2">
              <PieChart className="w-5 h-5 text-indigo-400 shrink-0" />
              <span>{dict.categories.title}</span>
            </h2>
            {isSavingCategories && (
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                Salvando...
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-zinc-400">
            {selectedMonth === 'all'
              ? 'Visualizando todo o histórico acumulado (atenção: os limites cadastrados são mensais)'
              : 'Acompanhe o consumo mensal, o ritmo esperado e recategorize gastos com 1 clique'}
          </p>
        </div>

        {/* Navegação de Mês + Ações Primárias */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center bg-[#18181b] border border-white/10 rounded-full p-1">
            <button
              type="button"
              onClick={() =>
                setSelectedMonth((prev) =>
                  prev === 'all' ? currentMonthKey : shiftMonthKey(prev, -1)
                )
              }
              title="Mês anterior"
              className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-100 hover:bg-white/10 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="px-3 py-1 flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-zinc-100 min-w-[136px] justify-center capitalize">
              <Calendar className="w-3.5 h-3.5 text-[#b695f8] shrink-0" />
              <span>{formatMonthLabel(selectedMonth, lang)}</span>
            </div>
            <button
              type="button"
              onClick={() =>
                setSelectedMonth((prev) =>
                  prev === 'all' ? currentMonthKey : shiftMonthKey(prev, 1)
                )
              }
              title="Próximo mês"
              className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-100 hover:bg-white/10 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {selectedMonth !== currentMonthKey && (
            <button
              type="button"
              onClick={() => setSelectedMonth(currentMonthKey)}
              className="px-3.5 py-2 rounded-full text-xs font-medium bg-[#18181b] border border-white/10 text-[#b695f8] hover:bg-white/10 transition-colors"
            >
              Mês atual
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              setSelectedMonth((prev) => (prev === 'all' ? currentMonthKey : 'all'))
            }
            className={`px-3.5 py-2 rounded-full text-xs font-medium border transition-colors ${
              selectedMonth === 'all'
                ? 'bg-[#b695f8]/15 border-[#b695f8]/40 text-[#d4c0fc]'
                : 'bg-[#18181b] border-white/10 text-zinc-400 hover:text-zinc-100 hover:bg-white/10'
            }`}
          >
            Todo período
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-transform active:scale-[0.98]"
            style={{ background: 'oklch(0.89 0.2 128)', color: '#18240c' }}
          >
            <Plus className="w-4 h-4" />
            <span>Nova Categoria</span>
          </button>
        </div>
      </div>

      {/* ─── BARRA DE SAÚDE DO ORÇAMENTO BENTO ─── */}
      <div className="bg-[#18181b] border border-white/10 rounded-[26px] p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {/* Orçado (Destaque Lilás) */}
          <div
            className="rounded-[20px] p-4 space-y-1"
            style={{ background: 'oklch(0.74 0.12 300)', color: '#1e1130' }}
          >
            <span className="text-[11px] font-semibold uppercase tracking-wider opacity-75">
              {selectedMonth === 'all' ? 'Soma das metas mensais' : 'Orçado no mês'}
            </span>
            <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
              {formatVal(enriched.totalBudgetActive)}
            </p>
            <p className="text-xs font-medium opacity-75">
              {categories.length} {categories.length === 1 ? 'categoria ativa' : 'categorias ativas'}
            </p>
          </div>

          {/* Gasto */}
          <div className="bg-[#121214] border border-white/[0.08] rounded-[20px] p-4 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                Gasto no período
              </span>
              <span
                className={`text-xs font-semibold font-mono px-2.5 py-0.5 rounded-full tabular-nums ${
                  enriched.totalPct >= 100
                    ? 'bg-[#b695f8]/20 text-[#d4c0fc]'
                    : enriched.totalPct >= 75
                    ? 'bg-amber-500/15 text-amber-300'
                    : 'bg-[#c8f560]/12 text-[#c8f560]'
                }`}
              >
                {valuesHidden ? '••%' : `${enriched.totalPct}% do teto`}
              </span>
            </div>
            <p className="text-xl sm:text-2xl font-bold text-white font-mono tabular-nums">
              {formatVal(enriched.totalSpentActive)}
            </p>
            <p className="text-xs text-zinc-500">
              {periodExpenses.length}{' '}
              {periodExpenses.length === 1 ? 'despesa contabilizada' : 'despesas contabilizadas'}
            </p>
          </div>

          {/* Disponível / Estouro */}
          <div className="bg-[#121214] border border-white/[0.08] rounded-[20px] p-4 space-y-1">
            <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              {enriched.totalRemainingActive >= 0 ? 'Disponível no teto' : 'Acima do orçado'}
            </span>
            <p
              className={`text-xl sm:text-2xl font-bold font-mono tabular-nums ${
                enriched.totalRemainingActive >= 0 ? 'text-[#c8f560]' : 'text-[#b695f8]'
              }`}
            >
              {formatVal(Math.abs(enriched.totalRemainingActive))}
            </p>
            <p className="text-xs text-zinc-500">
              {paceInfo
                ? `Ritmo do mês: dia ${paceInfo.dayOfMonth}/${paceInfo.daysInMonth} (${paceInfo.pacePct}%)`
                : `Câmbio ativo: 1 BRL = ${customArsPerBrl.toFixed(0)} ARS`}
            </p>
          </div>
        </div>

        {/* Barra Segmentada Proporcional */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="font-medium">Distribuição dos gastos por categoria</span>
            {hoveredSegmentId && (() => {
              const seg = segmentedItems.find((s) => s.id === hoveredSegmentId);
              if (!seg) return null;
              return (
                <span className="text-zinc-200 font-medium tabular-nums">
                  {seg.emoji} {seg.label}: {formatVal(seg.spent)} ({seg.sharePct.toFixed(1)}%)
                </span>
              );
            })()}
          </div>

          {segmentedItems.length > 0 ? (
            <div className="h-3 w-full rounded-full bg-zinc-950 border border-zinc-800 overflow-hidden flex gap-0.5 p-0.5">
              {segmentedItems.map((seg) => (
                <button
                  key={seg.id}
                  type="button"
                  onMouseEnter={() => setHoveredSegmentId(seg.id)}
                  onMouseLeave={() => setHoveredSegmentId(null)}
                  onClick={() =>
                    setDrawerState(
                      seg.id === '__uncategorized__'
                        ? { kind: 'uncategorized' }
                        : { kind: 'category', categoryId: seg.id }
                    )
                  }
                  style={{
                    width: `${Math.max(seg.sharePct, 1.5)}%`,
                    backgroundColor: seg.hex,
                  }}
                  title={`${seg.label}: ${formatVal(seg.spent)} (${seg.sharePct.toFixed(1)}%)`}
                  className="h-full rounded-full transition-opacity hover:opacity-80 focus:outline-none"
                />
              ))}
            </div>
          ) : (
            <div className="h-3 w-full rounded-full bg-zinc-950 border border-zinc-800" />
          )}

          {/* Legenda compacta + Pill de sem categoria */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              {segmentedItems.slice(0, 6).map((seg) => (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() =>
                    setDrawerState(
                      seg.id === '__uncategorized__'
                        ? { kind: 'uncategorized' }
                        : { kind: 'category', categoryId: seg.id }
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400 hover:text-zinc-200 transition-colors"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: seg.hex }}
                  />
                  <span>{seg.label}</span>
                  <span className="text-zinc-500 tabular-nums">{seg.sharePct.toFixed(0)}%</span>
                </button>
              ))}
            </div>

            {enriched.uncategorizedTxs.length > 0 && (
              <button
                type="button"
                onClick={() => setDrawerState({ kind: 'uncategorized' })}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/25 hover:bg-amber-500/20 transition-colors"
              >
                <Inbox className="w-3 h-3" />
                <span>
                  {enriched.uncategorizedTxs.length}{' '}
                  {enriched.uncategorizedTxs.length === 1
                    ? 'lançamento sem categoria'
                    : 'lançamentos sem categoria'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ─── TOOLBAR DE FILTROS E ORDENAÇÃO ─── */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar categoria ou subcategoria..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs sm:text-sm text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <button
            type="button"
            onClick={() => setHideInternalTransfers((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
              hideInternalTransfers
                ? 'bg-zinc-900 border-zinc-700 text-zinc-200'
                : 'bg-zinc-900/50 border-zinc-800 text-zinc-400 hover:text-zinc-200'
            }`}
            title="Transferências entre contas próprias não distorcem seus gastos reais"
          >
            {hideInternalTransfers ? (
              <EyeOff className="w-3.5 h-3.5 text-indigo-400" />
            ) : (
              <Eye className="w-3.5 h-3.5 text-zinc-500" />
            )}
            <span>Ocultar transf. casal</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between md:justify-end gap-2">
          {/* Ordenação */}
          <div className="inline-flex items-center bg-zinc-900 border border-zinc-800 rounded-xl p-1 text-xs">
            <span className="px-2 text-zinc-500 hidden sm:inline-flex items-center gap-1">
              <SlidersHorizontal className="w-3 h-3" />
            </span>
            {(
              [
                { id: 'spent', label: 'Maior gasto' },
                { id: 'percent', label: 'Mais perto do teto' },
                { id: 'alpha', label: 'A–Z' },
              ] as { id: SortMode; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortMode(opt.id)}
                className={`px-2.5 py-1.5 rounded-lg font-medium transition-colors ${
                  sortMode === opt.id
                    ? 'bg-zinc-800 text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Ação secundária discreta */}
          <button
            type="button"
            onClick={requestResetDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 border border-transparent hover:border-zinc-800 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar padrão</span>
          </button>
        </div>
      </div>

      {/* ─── GRID DE CARDS DE CATEGORIAS ─── */}
      {visibleItems.length === 0 ? (
        <div className="bg-[#18181b] border border-white/10 rounded-[24px] p-12 text-center space-y-2">
          <p className="text-sm font-medium text-zinc-300">Nenhuma categoria encontrada</p>
          <p className="text-xs text-zinc-500">
            Ajuste sua busca ou crie uma nova categoria personalizada.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {visibleItems.map((item) => {
            const { category: cat, spentActive, limitActive, remainingActive, pct, txCount, dotClass } =
              item;
            const catName = lang === 'es' ? cat.nameEs : cat.namePt;
            const isOver = pct >= 100 && limitActive > 0;
            const isWarning = !isOver && pct >= 75;
            const isAbovePace =
              Boolean(paceInfo) && !isOver && pct > (paceInfo?.pacePct ?? 100) + 5 && spentActive > 0;

            const barColor = isOver
              ? 'bg-[#b695f8]'
              : isWarning
              ? 'bg-amber-400'
              : 'bg-[#c8f560]';

            return (
              <div
                key={cat.id}
                onClick={() => setDrawerState({ kind: 'category', categoryId: cat.id })}
                className={`group relative rounded-[24px] border bg-[#18181b] p-5 flex flex-col justify-between gap-4 cursor-pointer transition-all hover:-translate-y-0.5 ${
                  isOver
                    ? 'border-[#b695f8]/40 hover:border-[#b695f8]/70'
                    : 'border-white/10 hover:border-white/25'
                }`}
              >
                {/* Cabeçalho do Card */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-xl border flex items-center justify-center text-xl shrink-0 ${cat.color}`}
                    >
                      {cat.emoji || '📂'}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-zinc-100 truncate group-hover:text-white">
                        {catName}
                      </h3>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        {cat.subcategories?.length || 0} subcategorias · {txCount}{' '}
                        {txCount === 1 ? 'lançamento' : 'lançamentos'}
                      </p>
                    </div>
                  </div>

                  {/* Ações rápidas */}
                  <div
                    className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => openEditModal(cat)}
                      title="Editar categoria"
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDeleteCategory(cat)}
                      title="Excluir categoria"
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Valores principais */}
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xl font-bold text-zinc-100 tabular-nums leading-tight">
                      {formatVal(spentActive)}
                    </p>
                    <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                      de {formatVal(limitActive)}
                    </p>
                  </div>

                  <div className="text-right">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
                        isOver
                          ? 'bg-rose-500/15 text-rose-400'
                          : isWarning
                          ? 'bg-amber-500/15 text-amber-400'
                          : 'bg-zinc-800 text-zinc-300'
                      }`}
                    >
                      {valuesHidden ? '••%' : `${pct}%`}
                    </span>
                    <p
                      className={`text-[11px] mt-1 tabular-nums ${
                        isOver ? 'text-rose-400 font-medium' : 'text-zinc-500'
                      }`}
                    >
                      {remainingActive >= 0
                        ? `Restam ${formatVal(remainingActive)}`
                        : `Estourou ${formatVal(Math.abs(remainingActive))}`}
                    </p>
                  </div>
                </div>

                {/* Barra de Progresso + Pace Marker */}
                <div className="space-y-1.5">
                  <div className="relative h-2 w-full rounded-full bg-zinc-950 border border-zinc-800/80 overflow-visible">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                      style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                    />
                    {paceInfo && (
                      <div
                        title={`Ritmo esperado hoje (${paceInfo.dayOfMonth}/${paceInfo.daysInMonth}): ${paceInfo.pacePct}%`}
                        style={{ left: `${paceInfo.pacePct}%` }}
                        className="absolute -top-1 -bottom-1 w-0.5 bg-white/80 rounded-full shadow pointer-events-none"
                      />
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-zinc-500">
                      <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
                      {isOver ? (
                        <span className="text-rose-400 font-medium">Limite excedido</span>
                      ) : isAbovePace ? (
                        <span className="text-amber-400 font-medium">
                          Acima do ritmo ({paceInfo?.pacePct}%)
                        </span>
                      ) : paceInfo ? (
                        <span>Dentro do ritmo</span>
                      ) : (
                        <span>Clique para detalhar</span>
                      )}
                    </span>

                    <span className="inline-flex items-center gap-0.5 text-zinc-500 group-hover:text-indigo-400 transition-colors font-medium">
                      <span>Abrir</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ─── SLIDE-OVER DRAWER LATERAL ─── */}
      {drawerState && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm animate-in fade-in duration-150"
          onClick={() => setDrawerState(null)}
        >
          <div
            ref={drawerRef}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl h-full bg-zinc-950 border-l border-zinc-800 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Cabeçalho do Drawer */}
            <div className="p-5 border-b border-zinc-800 flex items-start justify-between gap-3 bg-zinc-900/60">
              {drawerState.kind === 'uncategorized' ? (
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 flex items-center justify-center shrink-0">
                    <Inbox className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-zinc-100">
                      Lançamentos sem categoria
                    </h3>
                    <p className="text-xs text-zinc-400">
                      {enriched.uncategorizedTxs.length} despesas em{' '}
                      {formatMonthLabel(selectedMonth, lang)} ·{' '}
                      {formatVal(enriched.uncategorizedSpent)}
                    </p>
                  </div>
                </div>
              ) : activeCategoryItem ? (
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div
                    className={`w-12 h-12 rounded-xl border flex items-center justify-center text-2xl shrink-0 ${activeCategoryItem.category.color}`}
                  >
                    {activeCategoryItem.category.emoji || '📂'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-zinc-100 truncate">
                        {lang === 'es'
                          ? activeCategoryItem.category.nameEs
                          : activeCategoryItem.category.namePt}
                      </h3>
                      <button
                        type="button"
                        onClick={() => openEditModal(activeCategoryItem.category)}
                        title="Editar nome, cor e emoji"
                        className="p-1 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Edição Inline da Meta Mensal */}
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      {!isEditingLimit ? (
                        <button
                          type="button"
                          onClick={() => {
                            setInlineLimitRaw(
                              formatBrazilianNumber(activeCategoryItem.category.limit)
                            );
                            setIsEditingLimit(true);
                          }}
                          className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-indigo-300 transition-colors group"
                        >
                          <span>
                            Meta mensal:{' '}
                            <strong className="text-zinc-200 tabular-nums">
                              {formatVal(activeCategoryItem.limitActive)}
                            </strong>
                            {activeCurrency !== 'BRL' && (
                              <span className="text-zinc-500 ml-1">
                                (R$ {formatBrazilianNumber(activeCategoryItem.category.limit)})
                              </span>
                            )}
                          </span>
                          <Pencil className="w-3 h-3 opacity-60 group-hover:opacity-100" />
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-zinc-400">R$</span>
                          <input
                            type="text"
                            autoFocus
                            value={inlineLimitRaw}
                            onChange={(e) => setInlineLimitRaw(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveInlineLimit();
                              } else if (e.key === 'Escape') {
                                setIsEditingLimit(false);
                              }
                            }}
                            className="w-28 px-2 py-1 rounded-lg bg-zinc-900 border border-indigo-500 text-xs font-semibold text-zinc-100 tabular-nums focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleSaveInlineLimit}
                            className="p-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
                            title="Salvar meta"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsEditingLimit(false)}
                            className="p-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
                            title="Cancelar"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => setDrawerState(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Corpo Rolável do Drawer */}
            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {activeCategoryItem && (
                <>
                  {/* Resumo e Barra */}
                  <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[11px] uppercase tracking-wider text-zinc-500">
                          Gasto em {formatMonthLabel(selectedMonth, lang)}
                        </span>
                        <p className="text-2xl font-bold text-zinc-100 tabular-nums">
                          {formatVal(activeCategoryItem.spentActive)}
                        </p>
                      </div>
                      <div className="text-right">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${
                            activeCategoryItem.pct >= 100
                              ? 'bg-rose-500/15 text-rose-400'
                              : activeCategoryItem.pct >= 75
                              ? 'bg-amber-500/15 text-amber-400'
                              : 'bg-emerald-500/15 text-emerald-400'
                          }`}
                        >
                          {valuesHidden ? '••%' : `${activeCategoryItem.pct}%`}
                        </span>
                        <p className="text-xs text-zinc-400 mt-1 tabular-nums">
                          {activeCategoryItem.remainingActive >= 0
                            ? `Disponível: ${formatVal(activeCategoryItem.remainingActive)}`
                            : `Estourou: ${formatVal(Math.abs(activeCategoryItem.remainingActive))}`}
                        </p>
                      </div>
                    </div>

                    <div className="relative h-2.5 w-full rounded-full bg-zinc-950 border border-zinc-800">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          activeCategoryItem.pct >= 100
                            ? 'bg-rose-500'
                            : activeCategoryItem.pct >= 75
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                        style={{
                          width: `${Math.min(100, Math.max(0, activeCategoryItem.pct))}%`,
                        }}
                      />
                      {paceInfo && (
                        <div
                          style={{ left: `${paceInfo.pacePct}%` }}
                          className="absolute -top-1 -bottom-1 w-0.5 bg-white/80 rounded-full"
                          title={`Ritmo esperado: ${paceInfo.pacePct}%`}
                        />
                      )}
                    </div>
                  </div>

                  {/* Breakdown por Subcategoria */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                        <Tag className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Subcategorias ({drawerSubcategoryBreakdown.length})</span>
                      </h4>
                      {selectedSubfilter && (
                        <button
                          type="button"
                          onClick={() => setSelectedSubfilter(null)}
                          className="text-xs text-indigo-400 hover:underline"
                        >
                          Mostrar todas
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      {drawerSubcategoryBreakdown.map((sub) => {
                        const isSelected = selectedSubfilter === sub.label;
                        const share =
                          activeCategoryItem.spentActive > 0
                            ? (sub.spent / activeCategoryItem.spentActive) * 100
                            : 0;
                        return (
                          <button
                            key={sub.label}
                            type="button"
                            onClick={() =>
                              setSelectedSubfilter((prev) =>
                                prev === sub.label ? null : sub.label
                              )
                            }
                            className={`w-full text-left p-2.5 rounded-xl border transition-colors ${
                              isSelected
                                ? 'bg-indigo-500/15 border-indigo-500/50'
                                : 'bg-zinc-900/50 border-zinc-800/80 hover:border-zinc-700'
                            }`}
                          >
                            <div className="flex items-center justify-between text-xs mb-1.5">
                              <span className="font-medium text-zinc-200 truncate pr-2">
                                {sub.label}
                                <span className="text-zinc-500 font-normal ml-1.5">
                                  ({sub.count})
                                </span>
                              </span>
                              <span className="font-semibold text-zinc-200 tabular-nums shrink-0">
                                {formatVal(sub.spent)}
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-zinc-950 overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{
                                  width: `${Math.min(100, share)}%`,
                                  backgroundColor: activeCategoryItem.hex,
                                }}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Chips rápidos de subcategorias (adicionar/remover) */}
                    <div className="pt-2 space-y-2">
                      <div className="flex flex-wrap gap-1.5">
                        {activeCategoryItem.category.subcategories.map((sub) => (
                          <span
                            key={sub}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] bg-zinc-900 border border-zinc-800 text-zinc-300"
                          >
                            <span>{sub}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveSubcatInDrawer(sub)}
                              title={`Remover ${sub}`}
                              className="text-zinc-500 hover:text-rose-400 transition-colors"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>

                      <form onSubmit={handleAddSubcatInDrawer} className="flex gap-1.5">
                        <input
                          type="text"
                          value={newDrawerSubcat}
                          onChange={(e) => setNewDrawerSubcat(e.target.value)}
                          placeholder="Nova subcategoria (Enter)..."
                          className="flex-1 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
                        />
                        <button
                          type="submit"
                          className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 transition-colors"
                        >
                          Adicionar
                        </button>
                      </form>
                    </div>
                  </div>
                </>
              )}

              {/* Lista de Lançamentos com Recategorização em 1 Clique */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Lançamentos ({drawerTransactions.length})
                    {selectedSubfilter ? ` · ${selectedSubfilter}` : ''}
                  </h4>
                  <span className="text-[11px] text-zinc-500">
                    Altere a categoria direto na linha
                  </span>
                </div>

                {drawerTransactions.length === 0 ? (
                  <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-6 text-center text-xs text-zinc-500">
                    Nenhum lançamento encontrado neste filtro.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {drawerTransactions.map((tx) => {
                      const valActive = toActive(
                        Number(tx.amount) || 0,
                        (tx.currency || 'BRL') as Currency
                      );
                      const resolvedCatId = resolveBestCategoryId(tx.category, categories);
                      const currentCatObj =
                        categories.find((c) => c.id === resolvedCatId) || null;
                      const currentCatValue = currentCatObj ? currentCatObj.namePt : '';
                      const subOptions = Array.from(
                        new Set([
                          ...(currentCatObj?.subcategories || []),
                          ...(tx.subcategory ? [tx.subcategory] : []),
                        ])
                      );
                      const badge = memberBadgeStyle(tx.childTag || tx.parentTag);
                      const isRowBusy = Boolean(updatingTxIds[tx.id]);

                      return (
                        <div
                          key={tx.id}
                          className={`rounded-xl border border-zinc-800/90 bg-zinc-900/60 p-3 space-y-2.5 transition-opacity ${
                            isRowBusy ? 'opacity-60' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[11px] font-mono text-zinc-500">
                                  {formatShortDate(tx.date)}
                                </span>
                                <p className="text-sm font-medium text-zinc-100 truncate">
                                  {tx.merchant || tx.description || 'Lançamento'}
                                </p>
                                {badge && (
                                  <span
                                    className={`text-[10px] px-1.5 py-0.5 rounded border ${badge.cls}`}
                                  >
                                    {badge.label}
                                  </span>
                                )}
                              </div>
                              {tx.description &&
                                tx.description !== tx.merchant && (
                                  <p className="text-[11px] text-zinc-500 truncate mt-0.5">
                                    {tx.description}
                                  </p>
                                )}
                            </div>

                            <div className="text-right shrink-0">
                              <p className="text-sm font-bold text-zinc-100 tabular-nums">
                                {formatVal(valActive)}
                              </p>
                              {(tx.currency || 'BRL') !== activeCurrency && (
                                <p className="text-[10px] text-zinc-500 tabular-nums">
                                  {formatVal(
                                    Number(tx.amount) || 0,
                                    (tx.currency || 'BRL') as Currency
                                  )}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Recategorização em 1 clique */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <select
                              disabled={isRowBusy}
                              value={currentCatValue}
                              onChange={(e) => {
                                const nextCatPt = e.target.value;
                                const targetCat = categories.find((c) => c.namePt === nextCatPt);
                                if (!targetCat) return;
                                const nextSub =
                                  targetCat.subcategories?.[0] || targetCat.namePt;
                                persistTransactionUpdate(
                                  tx,
                                  { category: targetCat.namePt, subcategory: nextSub },
                                  `Movido para ${
                                    lang === 'es' ? targetCat.nameEs : targetCat.namePt
                                  }`
                                );
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
                            >
                              {!currentCatValue && (
                                <option value="">Selecionar categoria...</option>
                              )}
                              {categories.map((catOpt) => (
                                <option key={catOpt.id} value={catOpt.namePt}>
                                  {catOpt.emoji || '📂'}{' '}
                                  {lang === 'es' ? catOpt.nameEs : catOpt.namePt}
                                </option>
                              ))}
                            </select>

                            <select
                              disabled={isRowBusy || !currentCatObj}
                              value={tx.subcategory || ''}
                              onChange={(e) => {
                                const nextSub = e.target.value;
                                persistTransactionUpdate(
                                  tx,
                                  {
                                    category: currentCatObj?.namePt || tx.category,
                                    subcategory: nextSub,
                                  },
                                  `Subcategoria atualizada para "${nextSub}"`
                                );
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 focus:outline-none focus:border-indigo-500 disabled:opacity-50"
                            >
                              <option value="">Subcategoria...</option>
                              {subOptions.map((sub) => (
                                <option key={sub} value={sub}>
                                  {sub}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL CRIAR / EDITAR CATEGORIA ─── */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-lg p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-bold text-zinc-100">
                {editingId ? 'Editar Categoria' : 'Nova Categoria Pessoal'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCategoryModal} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-400">Nome (Português)</label>
                  <input
                    type="text"
                    required
                    value={namePt}
                    onChange={(e) => setNamePt(e.target.value)}
                    placeholder="Ex: Alimentação & Mercado"
                    className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-400">
                    Nome (Espanhol — opcional)
                  </label>
                  <input
                    type="text"
                    value={nameEs}
                    onChange={(e) => setNameEs(e.target.value)}
                    placeholder="Repete o PT se vazio"
                    className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Limite mensal */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-400">
                  Meta / Limite Mensal (R$ BRL)
                </label>
                <input
                  type="text"
                  required
                  value={limitRaw}
                  onChange={(e) => setLimitRaw(e.target.value)}
                  onBlur={() => {
                    const parsed = parseBrazilianCurrency(limitRaw);
                    if (parsed > 0) setLimitRaw(formatBrazilianNumber(parsed));
                  }}
                  placeholder="Ex: 2.500,00"
                  className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm font-semibold text-zinc-100 tabular-nums focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Seletor de Emoji */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-400">Ícone</label>
                <div className="flex flex-wrap gap-1.5 p-2.5 rounded-xl bg-zinc-900/70 border border-zinc-800">
                  {EMOJI_OPTIONS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setSelectedEmoji(em)}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center text-base transition-all ${
                        selectedEmoji === em
                          ? 'bg-indigo-600/30 ring-2 ring-indigo-500 scale-105'
                          : 'hover:bg-zinc-800'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              {/* Paleta de Cores Refinada */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-400">Cor da Categoria</label>
                <div className="grid grid-cols-5 gap-2">
                  {CATEGORY_COLOR_PALETTE.map((col) => {
                    const isSelected = selectedColor === col.badgeClass;
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => setSelectedColor(col.badgeClass)}
                        className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border text-xs transition-all ${
                          isSelected
                            ? 'bg-zinc-800 border-zinc-400 text-zinc-100 font-semibold'
                            : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                        }`}
                      >
                        <span className={`w-2.5 h-2.5 rounded-full ${col.dotClass}`} />
                        <span className="truncate">{col.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Subcategorias por Chips */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-zinc-400">Subcategorias</label>
                {modalSubcats.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {modalSubcats.map((sub) => (
                      <span
                        key={sub}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs bg-zinc-900 border border-zinc-700 text-zinc-200"
                      >
                        <span>{sub}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setModalSubcats((prev) => prev.filter((item) => item !== sub))
                          }
                          className="text-zinc-400 hover:text-rose-400"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={modalSubcatInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.includes(',')) {
                        addModalSubcatTokens(val);
                      } else {
                        setModalSubcatInput(val);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addModalSubcatTokens(modalSubcatInput);
                      }
                    }}
                    placeholder="Digite e pressione Enter (ou separe por vírgula)..."
                    className="flex-1 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs sm:text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => addModalSubcatTokens(modalSubcatInput)}
                    className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
                >
                  {editingId ? 'Salvar Alterações' : 'Criar Categoria'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── MODAL DE CONFIRMAÇÃO IN-APP ─── */}
      {confirmState && (
        <div
          className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setConfirmState(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  confirmState.danger
                    ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                    : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-zinc-100">{confirmState.title}</h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {confirmState.description}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmState(null)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmState.onConfirm}
                className={`px-4 py-2 rounded-xl text-xs font-semibold text-white transition-colors ${
                  confirmState.danger
                    ? 'bg-rose-600 hover:bg-rose-500'
                    : 'bg-indigo-600 hover:bg-indigo-500'
                }`}
              >
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── TOAST NOTIFICATIONS ─── */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2 max-w-sm">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-xl text-xs font-medium backdrop-blur ${
                toast.type === 'error'
                  ? 'bg-rose-950/90 border-rose-500/40 text-rose-200'
                  : 'bg-zinc-900/95 border-zinc-700 text-zinc-100'
              }`}
            >
              {toast.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span>{toast.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
