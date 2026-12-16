// Regras puras do relatório Entradas/Saídas: agrupamento, pesquisa, filtros e ordenação.
// Ficam fora do componente para a tela e a exportação usarem exatamente a mesma lista.

export interface FlowRow {
  id: string;
  name: string;
  qty: number;
  description: string;
  /** Categorias dos cadastros reunidos nesta linha ("" = sem categoria). */
  categoryIds: string[];
}

export type FlowSort = "name-asc" | "name-desc" | "qty-desc" | "qty-asc";

export interface FlowFilters {
  search: string;
  category: string; // "all", "__none__" ou id da categoria
  minQty: string;
  maxQty: string;
  sort: FlowSort;
}

export const NO_CATEGORY = "__none__";

export const DEFAULT_FLOW_FILTERS: FlowFilters = { search: "", category: "all", minQty: "", maxQty: "", sort: "name-asc" };

/** Minúsculas e sem acento, caractere a caractere, para o índice casar com o texto original (destaque). */
export function fold(s: string): string {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const c = s.charAt(i).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    out += c.length === 1 ? c : s.charAt(i);
  }
  return out;
}

export const nameKey = (n: string | null | undefined) => (n ?? "").trim().replace(/\s+/g, " ").toLowerCase();

/** Cadastros com o mesmo nome viram uma linha só, com as quantidades somadas. */
export function groupByName(rows: { name: string; qty: number; description?: string | null; categoryId?: string | null }[]): FlowRow[] {
  const map = new Map<string, FlowRow>();
  rows.forEach((r) => {
    const k = nameKey(r.name);
    const cat = r.categoryId ?? "";
    const cur = map.get(k);
    if (cur) {
      cur.qty += r.qty;
      if (!cur.categoryIds.includes(cat)) cur.categoryIds.push(cat);
      if (!cur.description && r.description) cur.description = r.description;
    } else {
      map.set(k, { id: k, name: r.name.trim().replace(/\s+/g, " "), qty: r.qty, description: r.description ?? "", categoryIds: [cat] });
    }
  });
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

export function matchesSearch(search: string, ...fields: (string | null | undefined)[]): boolean {
  const q = fold(search.trim());
  if (!q) return true;
  return fields.some((f) => fold(f ?? "").includes(q));
}

export function matchesCategory(category: string, ids: string[]): boolean {
  if (category === "all") return true;
  if (category === NO_CATEGORY) return ids.some((c) => !c);
  return ids.includes(category);
}

const parseQty = (v: string): number | null => {
  const n = v.trim() === "" ? NaN : Number(v);
  return Number.isFinite(n) ? n : null;
};

export function sortRows<T extends { name: string; qty: number }>(rows: T[], sort: FlowSort): T[] {
  const byName = (a: T, b: T) => a.name.localeCompare(b.name, "pt-BR");
  const copy = [...rows];
  switch (sort) {
    case "name-desc": return copy.sort((a, b) => byName(b, a));
    case "qty-desc": return copy.sort((a, b) => b.qty - a.qty || byName(a, b));
    case "qty-asc": return copy.sort((a, b) => a.qty - b.qty || byName(a, b));
    default: return copy.sort(byName);
  }
}

export function applyFlowFilters<T extends { name: string; qty: number; description: string; categoryIds: string[] }>(rows: T[], f: FlowFilters): T[] {
  const min = parseQty(f.minQty);
  const max = parseQty(f.maxQty);
  const filtered = rows.filter((r) =>
    matchesSearch(f.search, r.name, r.description)
    && matchesCategory(f.category, r.categoryIds)
    && (min === null || r.qty >= min)
    && (max === null || r.qty <= max));
  return sortRows(filtered, f.sort);
}

export function activeFilterCount(f: FlowFilters): number {
  return [f.search.trim() !== "", f.category !== "all", f.minQty.trim() !== "", f.maxQty.trim() !== "", f.sort !== DEFAULT_FLOW_FILTERS.sort]
    .filter(Boolean).length;
}

/** Divide o texto em trechos, marcando os que casam com a pesquisa (sem acento e sem diferenciar maiúsculas). */
export function splitHighlight(text: string, search: string): { text: string; hit: boolean }[] {
  const q = fold(search.trim());
  if (!q || !text) return [{ text, hit: false }];
  const folded = fold(text);
  const parts: { text: string; hit: boolean }[] = [];
  let pos = 0;
  for (let at = folded.indexOf(q); at !== -1; at = folded.indexOf(q, pos)) {
    if (at > pos) parts.push({ text: text.slice(pos, at), hit: false });
    parts.push({ text: text.slice(at, at + q.length), hit: true });
    pos = at + q.length;
  }
  if (pos < text.length) parts.push({ text: text.slice(pos), hit: false });
  return parts;
}

// ───────────── Dashboard analítico do inventário ─────────────

/** Linha do inventário: itens com o mesmo nome reunidos; qty = disponível + em uso. */
export interface InvRow extends FlowRow {
  available: number;
  inUse: number;
}

export const NO_CATEGORY_LABEL = "Sem categoria";

export function buildInventory(
  entries: { name: string; description?: string | null; categoryId?: string | null; available: number; inUse: number }[],
): InvRow[] {
  const map = new Map<string, InvRow>();
  entries.forEach((e) => {
    const total = e.available + e.inUse;
    if (total <= 0) return;
    const k = nameKey(e.name);
    const cat = e.categoryId ?? "";
    const cur = map.get(k);
    if (cur) {
      cur.available += e.available; cur.inUse += e.inUse; cur.qty += total;
      if (!cur.categoryIds.includes(cat)) cur.categoryIds.push(cat);
      if (!cur.description && e.description) cur.description = e.description;
    } else {
      map.set(k, { id: k, name: e.name.trim().replace(/\s+/g, " "), qty: total, description: e.description ?? "", categoryIds: [cat], available: e.available, inUse: e.inUse });
    }
  });
  return [...map.values()];
}

/** Categoria "principal" da linha (a primeira cadastrada), usada nos gráficos. */
export const primaryCategory = (r: { categoryIds: string[] }) => r.categoryIds[0] ?? "";

export interface CategoryTotal { key: string; name: string; qty: number; items: number }

export function totalsByCategory(rows: InvRow[], labelOf: (id: string) => string): CategoryTotal[] {
  const map = new Map<string, CategoryTotal>();
  rows.forEach((r) => {
    const id = primaryCategory(r);
    const key = labelOf(id) === NO_CATEGORY_LABEL ? "" : id;
    const cur = map.get(key) ?? { key, name: key ? labelOf(id) : NO_CATEGORY_LABEL, qty: 0, items: 0 };
    cur.qty += r.qty; cur.items += 1;
    map.set(key, cur);
  });
  return [...map.values()].sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name, "pt-BR"));
}

export interface DashboardStats {
  items: number;
  units: number;
  categories: number;
  topCategory: CategoryTotal | null;
  avgPerItem: number;
}

export function inventoryStats(rows: InvRow[], categories: CategoryTotal[]): DashboardStats {
  const units = rows.reduce((s, r) => s + r.qty, 0);
  return {
    items: rows.length,
    units,
    categories: categories.length,
    topCategory: categories[0] ?? null,
    avgPerItem: rows.length ? units / rows.length : 0,
  };
}

export function topItems(rows: InvRow[], n = 10): InvRow[] {
  return sortRows(rows, "qty-desc").slice(0, n);
}

export interface QtyBand { label: string; items: number }

export function qtyBands(rows: InvRow[]): QtyBand[] {
  const bands = [
    { label: "1 unidade", test: (q: number) => q === 1 },
    { label: "2 a 5", test: (q: number) => q >= 2 && q <= 5 },
    { label: "6 a 10", test: (q: number) => q >= 6 && q <= 10 },
    { label: "Acima de 10", test: (q: number) => q > 10 },
  ];
  return bands.map((b) => ({ label: b.label, items: rows.filter((r) => b.test(r.qty)).length }));
}

/** Mantém as n maiores e reúne o resto em "Outras" (soma real, sem estimativa). */
export function topWithOthers(list: CategoryTotal[], n: number): CategoryTotal[] {
  if (list.length <= n) return list;
  const rest = list.slice(n);
  return [...list.slice(0, n), { key: "__others__", name: "Outras", qty: rest.reduce((s, c) => s + c.qty, 0), items: rest.reduce((s, c) => s + c.items, 0) }];
}

export type TableSortKey = "name" | "category" | "available" | "inUse" | "qty";
export interface TableSort { key: TableSortKey; dir: "asc" | "desc" }

export function sortTable(rows: InvRow[], sort: TableSort, labelOf: (id: string) => string): InvRow[] {
  const sign = sort.dir === "asc" ? 1 : -1;
  const byName = (a: InvRow, b: InvRow) => a.name.localeCompare(b.name, "pt-BR");
  const val = (r: InvRow) => (sort.key === "category" ? labelOf(primaryCategory(r)) : sort.key === "name" ? r.name : r[sort.key]);
  return [...rows].sort((a, b) => {
    const x = val(a), y = val(b);
    const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "pt-BR");
    return c * sign || byName(a, b);
  });
}

export function paginate<T>(rows: T[], page: number, size: number): { rows: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const p = Math.min(Math.max(1, page), pages);
  return { rows: rows.slice((p - 1) * size, p * size), page: p, pages };
}
