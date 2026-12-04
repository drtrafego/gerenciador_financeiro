export interface PersonalCategory {
  id: string;
  namePt: string;
  nameEs: string;
  subcategories: string[];
  limit: number;
  spent?: number;
  color: string;
  emoji?: string;
}

export interface CategoryColorOption {
  id: string;
  name: string;
  badgeClass: string;
  dotClass: string;
  hex: string;
  ringClass: string;
}

export const CATEGORY_COLOR_PALETTE: CategoryColorOption[] = [
  {
    id: 'pink',
    name: 'Rosa',
    badgeClass: 'bg-pink-500/20 text-pink-400 border-pink-500/30',
    dotClass: 'bg-pink-500',
    hex: '#ec4899',
    ringClass: 'ring-pink-500/40',
  },
  {
    id: 'emerald',
    name: 'Esmeralda',
    badgeClass: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
    dotClass: 'bg-emerald-500',
    hex: '#10b981',
    ringClass: 'ring-emerald-500/40',
  },
  {
    id: 'amber',
    name: 'Âmbar',
    badgeClass: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
    dotClass: 'bg-amber-500',
    hex: '#f59e0b',
    ringClass: 'ring-amber-500/40',
  },
  {
    id: 'blue',
    name: 'Azul',
    badgeClass: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    dotClass: 'bg-blue-500',
    hex: '#3b82f6',
    ringClass: 'ring-blue-500/40',
  },
  {
    id: 'rose',
    name: 'Rose',
    badgeClass: 'bg-rose-500/20 text-rose-400 border-rose-500/30',
    dotClass: 'bg-rose-500',
    hex: '#f43f5e',
    ringClass: 'ring-rose-500/40',
  },
  {
    id: 'purple',
    name: 'Roxo',
    badgeClass: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
    dotClass: 'bg-purple-500',
    hex: '#a855f7',
    ringClass: 'ring-purple-500/40',
  },
  {
    id: 'cyan',
    name: 'Ciano',
    badgeClass: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
    dotClass: 'bg-cyan-500',
    hex: '#06b6d4',
    ringClass: 'ring-cyan-500/40',
  },
  {
    id: 'violet',
    name: 'Violeta',
    badgeClass: 'bg-violet-500/20 text-violet-400 border-violet-500/30',
    dotClass: 'bg-violet-500',
    hex: '#8b5cf6',
    ringClass: 'ring-violet-500/40',
  },
  {
    id: 'indigo',
    name: 'Índigo',
    badgeClass: 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30',
    dotClass: 'bg-indigo-500',
    hex: '#6366f1',
    ringClass: 'ring-indigo-500/40',
  },
  {
    id: 'slate',
    name: 'Neutro',
    badgeClass: 'bg-slate-500/20 text-slate-400 border-slate-500/30',
    dotClass: 'bg-slate-400',
    hex: '#94a3b8',
    ringClass: 'ring-slate-500/40',
  },
];

const EXTRA_COLOR_MAP: Array<{ key: string; hex: string; dotClass: string }> = [
  { key: 'orange', hex: '#f97316', dotClass: 'bg-orange-500' },
  { key: 'teal', hex: '#14b8a6', dotClass: 'bg-teal-500' },
  { key: 'lime', hex: '#84cc16', dotClass: 'bg-lime-500' },
  { key: 'fuchsia', hex: '#d946ef', dotClass: 'bg-fuchsia-500' },
  { key: 'sky', hex: '#0ea5e9', dotClass: 'bg-sky-500' },
];

export function resolveCategoryHex(colorClass?: string): string {
  const c = (colorClass || '').toLowerCase();
  for (const item of CATEGORY_COLOR_PALETTE) {
    if (c.includes(item.id)) return item.hex;
  }
  for (const extra of EXTRA_COLOR_MAP) {
    if (c.includes(extra.key)) return extra.hex;
  }
  return '#6366f1';
}

export function resolveCategoryDot(colorClass?: string): string {
  const c = (colorClass || '').toLowerCase();
  for (const item of CATEGORY_COLOR_PALETTE) {
    if (c.includes(item.id)) return item.dotClass;
  }
  for (const extra of EXTRA_COLOR_MAP) {
    if (c.includes(extra.key)) return extra.dotClass;
  }
  return 'bg-indigo-500';
}

export const EMOJI_OPTIONS = [
  '👦', '🍕', '🚗', '🏠', '💊', '🛍️', '💸', '🥳',
  '📦', '✈️', '🎓', '🐾', '🛒', '⚡', '🩺', '⛽',
  '💰', '🎮', '👗', '⚽', '🎁', '📚', '💼', '☕',
];

export const DEFAULT_PERSONAL_CATEGORIES: PersonalCategory[] = [
  {
    id: 'cat-children',
    namePt: 'Filhos & Família',
    nameEs: 'Hijos y Familia',
    subcategories: ['Escola / Colegiatura', 'Natação & Esportes', 'Vestuário Infantil', 'Brinquedos'],
    limit: 3500,
    spent: 0,
    color: 'bg-pink-500/20 text-pink-400 border-pink-500/30',
    emoji: '👦',
  },
  {
    id: 'cat-food',
    namePt: 'Alimentação & Supermercado',
    nameEs: 'Alimentación y Supermercado',
    subcategories: ['Supermercado (Coto / Carrefour)', 'Feira & Orgânicos', 'Restaurantes & Delivery (iFood/PedidosYa)'],
    limit: 4500,
    spent: 0,
    color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
    emoji: '🍕',
  },
  {
    id: 'cat-transport',
    namePt: 'Transporte & Veículo',
    nameEs: 'Transporte y Vehículo',
    subcategories: ['Uber / Cabify', 'Oficina & Manutenção', 'Transporte Público (SUBE/Subte)', 'Combustível & Estacionamento'],
    limit: 1800,
    spent: 0,
    color: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
    emoji: '🚗',
  },
  {
    id: 'cat-housing',
    namePt: 'Moradia & Serviços',
    nameEs: 'Vivienda y Servicios',
    subcategories: ['Aluguel / Condomínio', 'Energia (Edesur/Luz)', 'Gás & Água', 'Internet & Wifi', 'Assinaturas & Software'],
    limit: 5000,
    spent: 0,
    color: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    emoji: '🏠',
  },
  {
    id: 'cat-health',
    namePt: 'Saúde & Bem-Estar',
    nameEs: 'Salud y Bienestar',
    subcategories: ['Plano de Saúde (Prepaga/OSDE)', 'Farmácia (Farmacity)', 'Consultas & Exames', 'Academia & Esportes'],
    limit: 2500,
    spent: 0,
    color: 'bg-rose-500/20 text-rose-400 border-rose-500/30',
    emoji: '💊',
  },
  {
    id: 'cat-shopping',
    namePt: 'Compras & Vestuário',
    nameEs: 'Compras y Vestuario',
    subcategories: ['Roupas & Calçados', 'Eletrônicos & Casa', 'Compras Gerais (Mercado Livre)'],
    limit: 3000,
    spent: 0,
    color: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
    emoji: '🛍️',
  },
  {
    id: 'cat-transfers',
    namePt: 'Transferências & Outros',
    nameEs: 'Transferencias y Otros',
    subcategories: ['Transferências Gerais', 'Taxas & Tarifas'],
    limit: 10000,
    spent: 0,
    color: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
    emoji: '💸',
  },
  {
    id: 'cat-leisure',
    namePt: 'Lazer & Entretenimento',
    nameEs: 'Ocio y Entretenimiento',
    subcategories: ['Passeios em Família', 'Cinema & Shows', 'Assinaturas (Netflix/Spotify)', 'Viagens', 'Vinho'],
    limit: 2000,
    spent: 0,
    color: 'bg-violet-500/20 text-violet-400 border-violet-500/30',
    emoji: '🥳',
  },
  {
    id: 'cat-general',
    namePt: 'Geral & Diversos',
    nameEs: 'General y Diversos',
    subcategories: ['Despesas Gerais', 'Lançamentos Históricos', 'Não Identificados'],
    limit: 5000,
    spent: 0,
    color: 'bg-slate-500/20 text-slate-400 border-slate-500/30',
    emoji: '📦',
  },
];

function stripAccents(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Normaliza categorias vindas do Neon ou localStorage garantindo defaults, emojis e subcategorias válidas.
 */
export function normalizePersonalCategoriesList(raw?: any[]): PersonalCategory[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_PERSONAL_CATEGORIES;
  }

  return raw
    .filter((item) => item && typeof item === 'object' && (item.namePt || item.nameEs))
    .map((sc, idx) => {
      const defaultMatch = DEFAULT_PERSONAL_CATEGORIES.find(
        (ic) =>
          ic.id === sc.id ||
          (sc.namePt && stripAccents(ic.namePt) === stripAccents(String(sc.namePt)))
      );

      const emoji =
        sc.emoji && sc.emoji !== '📂'
          ? sc.emoji
          : defaultMatch?.emoji || sc.emoji || '📂';

      const color =
        sc.color && typeof sc.color === 'string'
          ? sc.color
          : defaultMatch?.color || 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30';

      const defaultSubcats = defaultMatch?.subcategories || [];
      const userSubcats = Array.isArray(sc.subcategories)
        ? sc.subcategories.map((s: any) => String(s).trim()).filter(Boolean)
        : [];
      const mergedSubcategories = Array.from(new Set([...userSubcats, ...defaultSubcats]));

      return {
        id: String(sc.id || defaultMatch?.id || `cat-${idx}`),
        namePt: String(sc.namePt || sc.nameEs || defaultMatch?.namePt || 'Categoria'),
        nameEs: String(sc.nameEs || sc.namePt || defaultMatch?.nameEs || 'Categoría'),
        subcategories: mergedSubcategories,
        limit: Number(sc.limit) > 0 ? Number(sc.limit) : defaultMatch?.limit || 1000,
        spent: 0,
        color,
        emoji,
      };
    });
}

/**
 * Verifica se a categoria de uma transação corresponde a uma categoria cadastrada.
 */
export function matchesPersonalCategory(txCategory: string | undefined, cat: PersonalCategory): boolean {
  const t = stripAccents(txCategory || '');
  const p = stripAccents(cat.namePt || '');
  const e = stripAccents(cat.nameEs || '');
  if (!t) return false;

  if (t === p || (e && t === e)) return true;
  if (p.length >= 4 && (t.includes(p) || p.includes(t))) return true;
  if (e.length >= 4 && (t.includes(e) || e.includes(t))) return true;

  if ((p.includes('alimenta') || p.includes('supermercado')) && (t.includes('alimenta') || t.includes('mercado'))) return true;
  if ((p.includes('transporte') || p.includes('veic')) && (t.includes('transporte') || t.includes('uber') || t.includes('veic'))) return true;
  if ((p.includes('moradia') || p.includes('vivienda')) && (t.includes('moradia') || t.includes('servico') || t.includes('vivienda') || t.includes('aluguel'))) return true;
  if ((p.includes('saude') || p.includes('salud')) && (t.includes('saude') || t.includes('salud') || t.includes('farmacia') || t.includes('medico'))) return true;
  if (p.includes('compra') && (t.includes('compra') || t.includes('vestuario') || t.includes('ropa'))) return true;
  if (p.includes('transfer') && (t.includes('transfer') || t.includes('credito') || t.includes('debito'))) return true;
  if ((p.includes('filho') || p.includes('hijo')) && (t.includes('filho') || t.includes('familia') || t.includes('escola') || t.includes('colegio'))) return true;
  if ((p.includes('lazer') || p.includes('ocio')) && (t.includes('lazer') || t.includes('entretenimento') || t.includes('ocio') || t.includes('cinema'))) return true;
  if ((p.includes('geral') || p.includes('diversos')) && (t.includes('geral') || t.includes('diversos') || t.includes('general') || t.includes('outros'))) return true;

  return false;
}

/**
 * Resolve o ID de no máximo uma categoria para a transação (priorizando match exato),
 * garantindo que nenhum gasto seja contado em duas categorias na barra de saúde do orçamento.
 */
export function resolveBestCategoryId(
  txCategory: string | undefined,
  categories: PersonalCategory[]
): string | null {
  const t = stripAccents(txCategory || '');
  if (!t) return null;

  for (const cat of categories) {
    const p = stripAccents(cat.namePt || '');
    const e = stripAccents(cat.nameEs || '');
    if (t === p || (e && t === e)) {
      return cat.id;
    }
  }

  for (const cat of categories) {
    if (matchesPersonalCategory(txCategory, cat)) {
      return cat.id;
    }
  }

  return null;
}
