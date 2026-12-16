import { Fragment, useCallback, useDeferredValue, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, PackagePlus, PackageCheck, Boxes, Wrench, Printer, FileSpreadsheet, Search, X, RefreshCw, ChevronDown, ListFilter } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { InventoryDashboard, type DashboardData } from "@/components/reports/InventoryDashboard";
import { drawInventoryDashboard } from "@/lib/inventory-dashboard-pdf";
import { downloadAlmoxarifadoExcel, downloadAlmoxarifadoPdf, type ExportSheet } from "@/lib/almoxarifado-export";
import { endOfMonth, endOfYear, format, startOfMonth, startOfYear, subMonths } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/EmptyState";
import {
  useInventoryAssets, useInventoryCategories, useInventoryItems, useInventoryMovements,
  type AssetStatus, type InventoryAsset, type InventoryItem,
} from "@/hooks/useInventory";

import {
  DEFAULT_FLOW_FILTERS, NO_CATEGORY, NO_CATEGORY_LABEL, activeFilterCount, applyFlowFilters, buildInventory, groupByName, inventoryStats,
  matchesCategory, matchesSearch, nameKey, primaryCategory, qtyBands, sortRows, splitHighlight, topItems, topWithOthers, totalsByCategory,
  type FlowFilters, type FlowRow, type FlowSort, type InvRow,
} from "@/lib/inventory-flow";

type Period = "month" | "quarter" | "year" | "specific" | "all";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const ASSET_STATUS_LABELS: Record<AssetStatus, string> = {
  available: "Disponível",
  in_use: "Em uso",
  damaged: "Danificado",
  discarded: "Descartado",
  maintenance: "Manutenção",
};

const SORT_LABELS: Record<FlowSort, string> = {
  "name-asc": "Nome: A–Z",
  "name-desc": "Nome: Z–A",
  "qty-desc": "Maior quantidade",
  "qty-asc": "Menor quantidade",
};

function periodRange(period: Period, specificMonth: string): { from: Date; to: Date } | null {
  const now = new Date();
  if (period === "all") return null;
  if (period === "month") return { from: startOfMonth(now), to: endOfMonth(now) };
  if (period === "quarter") return { from: startOfMonth(subMonths(now, 2)), to: endOfMonth(now) };
  if (period === "year") return { from: startOfYear(now), to: endOfYear(now) };
  const [y, m] = specificMonth.split("-").map(Number);
  const base = new Date(y, (m || 1) - 1, 1);
  return { from: startOfMonth(base), to: endOfMonth(base) };
}

export function InventoryFlowReport() {
  const qc = useQueryClient();
  const [period, setPeriod] = useState<Period>("month");
  const [specificMonth, setSpecificMonth] = useState(() => format(new Date(), "yyyy-MM"));
  const [filters, setFilters] = useState<FlowFilters>(DEFAULT_FLOW_FILTERS);
  const [assetFilter, setAssetFilter] = useState<AssetStatus | "all">("all");
  const { data: items = [], isLoading: l1, isFetching: f1 } = useInventoryItems();
  const { data: assets = [], isLoading: l2, isFetching: f2 } = useInventoryAssets();
  const { data: movements = [], isLoading: l3, isFetching: f3 } = useInventoryMovements();
  const { data: categories = [] } = useInventoryCategories();

  const itemById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const categoryName = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  // Pesquisa em tempo real sem travar a digitação em listas grandes.
  const deferredSearch = useDeferredValue(filters.search);
  const live = useMemo<FlowFilters>(() => ({ ...filters, search: deferredSearch }), [filters, deferredSearch]);
  const patch = (p: Partial<FlowFilters>) => setFilters((cur) => ({ ...cur, ...p }));

  // Entradas (compras) dentro do período, agrupadas por nome.
  const purchaseBase = useMemo(() => {
    const range = periodRange(period, specificMonth);
    type P = FlowRow & { total: number; suppliers: Set<string>; last: string };
    const byName = new Map<string, P>();
    movements.forEach((m) => {
      if (m.type !== "in") return;
      const when = new Date(m.occurred_at);
      if (range && (when < range.from || when > range.to)) return;
      const item = itemById.get(m.item_id);
      const name = item?.name ?? "Item removido";
      const k = nameKey(name);
      const cat = item?.category_id ?? "";
      const row = byName.get(k) ?? { id: k, name, qty: 0, description: item?.description ?? "", categoryIds: [cat], total: 0, suppliers: new Set<string>(), last: m.occurred_at };
      if (!row.categoryIds.includes(cat)) row.categoryIds.push(cat);
      row.qty += m.quantity;
      row.total += m.quantity * (m.unit_price ?? 0);
      if (m.supplier) row.suppliers.add(m.supplier);
      if (m.occurred_at > row.last) row.last = m.occurred_at;
      byName.set(k, row);
    });
    return [...byName.values()];
  }, [movements, itemById, period, specificMonth]);

  // Mesma regra da página do Almoxarifado: quantidade do item + ativos (patrimônios) por status.
  const stock = useMemo(() => {
    const assetsByItem = new Map<string, InventoryAsset[]>();
    assets.forEach((a) => assetsByItem.set(a.item_id, [...(assetsByItem.get(a.item_id) ?? []), a]));
    return items
      .filter((i) => i.status === "active")
      .map((i) => {
        const list = assetsByItem.get(i.id) ?? [];
        return {
          item: i,
          available: (i.quantity ?? 0) + list.filter((a) => a.status === "available").length,
          inUse: (i.in_use_quantity ?? 0) + list.filter((a) => a.status === "in_use").length,
        };
      });
  }, [items, assets]);

  const inUseBase = useMemo(() => groupByName(stock.filter((r) => r.inUse > 0)
    .map((r) => ({ name: r.item.name, qty: r.inUse, description: r.item.description, categoryId: r.item.category_id }))), [stock]);
  const availableBase = useMemo(() => groupByName(stock.filter((r) => r.available > 0)
    .map((r) => ({ name: r.item.name, qty: r.available, description: r.item.description, categoryId: r.item.category_id }))), [stock]);

  // Inventário consolidado (disponível + em uso), base do dashboard, da tabela e do PDF.
  const inventoryBase = useMemo(() => buildInventory(stock.map((r) => ({
    name: r.item.name, description: r.item.description, categoryId: r.item.category_id, available: r.available, inUse: r.inUse,
  }))), [stock]);
  const labelOf = useCallback((id: string) => (id && categoryName.get(id)) || NO_CATEGORY_LABEL, [categoryName]);
  const dashData = useCallback((rows: InvRow[]): DashboardData => {
    const categories = totalsByCategory(rows, labelOf);
    return { stats: inventoryStats(rows, categories), categories, chartCategories: topWithOthers(categories, 8), top: topItems(rows, 10), bands: qtyBands(rows) };
  }, [labelOf]);

  // Só as categorias que aparecem nos dados (nada inventado).
  const categoryOptions = useMemo(() => {
    const ids = new Set<string>();
    [...purchaseBase, ...inUseBase, ...availableBase, ...inventoryBase].forEach((r) => r.categoryIds.forEach((c) => ids.add(c)));
    const named = [...ids].filter((c) => c && categoryName.has(c))
      .map((c) => ({ id: c, name: categoryName.get(c)! })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    return { named, hasNone: [...ids].some((c) => !c || !categoryName.has(c)) };
  }, [purchaseBase, inUseBase, availableBase, inventoryBase, categoryName]);

  const assetSummary = useMemo(() => {
    const counts: Record<AssetStatus, number> = { available: 0, in_use: 0, damaged: 0, discarded: 0, maintenance: 0 };
    let value = 0;
    assets.forEach((a) => { counts[a.status] += 1; if (a.status !== "discarded") value += a.value ?? 0; });
    return { counts, value };
  }, [assets]);

  // Resultado da tela e do "inventário completo" saem da mesma função.
  const compute = (f: FlowFilters, status: AssetStatus | "all") => {
    const assetRows = assets.filter((a) => {
      const item = itemById.get(a.item_id);
      if (status !== "all" && a.status !== status) return false;
      if (!matchesCategory(f.category, [item?.category_id ?? ""])) return false;
      return matchesSearch(f.search, item?.name, item?.description, a.patrimony_number, a.serial_number, a.department, a.assigned_to);
    });
    const nameOf = (a: InventoryAsset) => itemById.get(a.item_id)?.name ?? "";
    const byName = f.sort === "name-asc" || f.sort === "name-desc"
      ? sortRows(assetRows.map((a) => ({ a, name: nameOf(a), qty: 0 })), f.sort).map((r) => r.a) : assetRows;
    return {
      inventory: applyFlowFilters(inventoryBase, f),
      purchases: applyFlowFilters(purchaseBase, f),
      inUse: applyFlowFilters(inUseBase, f),
      available: applyFlowFilters(availableBase, f),
      assets: byName,
    };
  };
  const shown = useMemo(() => compute(live, assetFilter), [live, assetFilter, purchaseBase, inUseBase, availableBase, inventoryBase, assets, itemById]); // eslint-disable-line react-hooks/exhaustive-deps
  const { inventory, purchases, inUse, available, assets: visibleAssets } = shown;
  const dash = useMemo(() => dashData(inventory), [dashData, inventory]);

  const activeCount = activeFilterCount(filters) + (assetFilter !== "all" ? 1 : 0);
  const clearAll = () => { setFilters(DEFAULT_FLOW_FILTERS); setAssetFilter("all"); };
  const refreshing = f1 || f2 || f3;

  const periodLabel = () => {
    if (period === "all") return "Todo o período";
    if (period === "month") return "Este mês";
    if (period === "quarter") return "Últimos 3 meses";
    if (period === "year") return "Este ano";
    return `Mês ${specificMonth.split("-").reverse().join("/")}`;
  };

  const filterSummary = () => {
    const parts: string[] = [periodLabel()];
    if (filters.search.trim()) parts.push(`Pesquisa: "${filters.search.trim()}"`);
    if (filters.category !== "all") parts.push(`Categoria: ${filters.category === NO_CATEGORY ? "Sem categoria" : categoryName.get(filters.category) ?? ""}`);
    if (filters.minQty.trim()) parts.push(`Qtd. mín.: ${filters.minQty}`);
    if (filters.maxQty.trim()) parts.push(`Qtd. máx.: ${filters.maxQty}`);
    if (filters.sort !== DEFAULT_FLOW_FILTERS.sort) parts.push(`Ordem: ${SORT_LABELS[filters.sort]}`);
    if (assetFilter !== "all") parts.push(`Ativos: ${ASSET_STATUS_LABELS[assetFilter]}`);
    return parts.join(" · ");
  };

  const buildSheets = (r: ReturnType<typeof compute>): ExportSheet[] => [
    {
      name: "Inventário detalhado",
      headers: ["Item", "Categoria", "Disponível", "Em uso", "Total"],
      rows: r.inventory.map((x) => [x.name, labelOf(primaryCategory(x)), x.available, x.inUse, x.qty]),
    },
    {
      name: `Comprados (${periodLabel()})`,
      headers: ["Item", "Qtd.", "Valor total", "Fornecedor", "Última entrada"],
      rows: r.purchases.map((p) => [p.name, p.qty, p.total, [...p.suppliers].join(", "), format(new Date(p.last), "dd/MM/yyyy")]),
    },
    { name: "Em uso", headers: ["Item", "Qtd."], rows: r.inUse.map((x) => [x.name, x.qty]) },
    { name: "Disponível em estoque", headers: ["Item", "Qtd."], rows: r.available.map((x) => [x.name, x.qty]) },
    {
      name: "Ativos",
      headers: ["Patrimônio", "Item", "Série", "Status", "Setor", "Valor"],
      rows: r.assets.map((a) => [a.patrimony_number ?? "", itemById.get(a.item_id)?.name ?? "", a.serial_number ?? "", ASSET_STATUS_LABELS[a.status], a.department ?? "", a.value ?? 0]),
    },
  ];

  const pdfSubtitle = (full: boolean) => full
    ? `Dashboard completo (pesquisa e filtros ignorados) · ${periodLabel()}`
    : `Somente dados filtrados · ${filterSummary()}`;

  // Exportação do que está na tela (pesquisa, filtros e ordenação) ou do inventário completo.
  const exportPdf = (full: boolean) => {
    const r = full ? compute(DEFAULT_FLOW_FILTERS, "all") : compute(filters, assetFilter);
    const d = dashData(r.inventory);
    return downloadAlmoxarifadoPdf(buildSheets(r), "Relatório de Entradas/Saídas · Dashboard do inventário", "entradas-saidas", pdfSubtitle(full),
      (doc, y) => drawInventoryDashboard(doc, y, d));
  };
  const exportExcel = (full: boolean) => downloadAlmoxarifadoExcel(
    buildSheets(full ? compute(DEFAULT_FLOW_FILTERS, "all") : compute(filters, assetFilter)), "entradas-saidas",
  );

  if (l1 || l2 || l3) {
    return <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  const purchasedQty = purchases.reduce((s, r) => s + r.qty, 0);
  const purchasedTotal = purchases.reduce((s, r) => s + r.total, 0);
  const kpis = [
    { label: "Comprados no período", value: purchasedQty, sub: brl(purchasedTotal), icon: PackagePlus },
    { label: "Em uso", value: inUse.reduce((s, r) => s + r.qty, 0), sub: `${inUse.length} itens`, icon: PackageCheck },
    { label: "Disponível em estoque", value: available.reduce((s, r) => s + r.qty, 0), sub: `${available.length} itens`, icon: Boxes },
    { label: "Ativos", value: visibleAssets.length, sub: brl(visibleAssets.reduce((s, a) => s + (a.status === "discarded" ? 0 : a.value ?? 0), 0)), icon: Wrench },
  ];
  const term = filters.search;

  return (
    <div className="space-y-4">
      {/* Barra de consulta */}
      <Card className="shadow-card">
        <CardContent className="py-3 px-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-8 pr-8 h-9"
                placeholder="Pesquisar por nome ou descrição…"
                value={filters.search}
                onChange={(e) => patch({ search: e.target.value })}
                aria-label="Pesquisar itens"
              />
              {filters.search && (
                <button type="button" className="absolute right-2 top-2.5 text-muted-foreground hover:text-foreground" onClick={() => patch({ search: "" })} aria-label="Limpar pesquisa">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <Select value={filters.category} onValueChange={(v) => patch({ category: v })}>
              <SelectTrigger className="h-9 w-44"><SelectValue placeholder="Categoria" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as categorias</SelectItem>
                {categoryOptions.named.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                {categoryOptions.hasNone && <SelectItem value={NO_CATEGORY}>Sem categoria</SelectItem>}
              </SelectContent>
            </Select>
            <div className="flex items-center gap-1">
              <Input type="number" min={0} inputMode="numeric" className="h-9 w-24" placeholder="Qtd. mín." value={filters.minQty} onChange={(e) => patch({ minQty: e.target.value })} aria-label="Quantidade mínima" />
              <span className="text-muted-foreground text-xs">a</span>
              <Input type="number" min={0} inputMode="numeric" className="h-9 w-24" placeholder="Qtd. máx." value={filters.maxQty} onChange={(e) => patch({ maxQty: e.target.value })} aria-label="Quantidade máxima" />
            </div>
            <Select value={filters.sort} onValueChange={(v) => patch({ sort: v as FlowSort })}>
              <SelectTrigger className="h-9 w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(SORT_LABELS) as FlowSort[]).map((k) => <SelectItem key={k} value={k}>{SORT_LABELS[k]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select value={period} onValueChange={(v) => setPeriod(v as Period)}>
              <SelectTrigger className="h-8 w-44 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="month">Compras: este mês</SelectItem>
                <SelectItem value="quarter">Compras: últimos 3 meses</SelectItem>
                <SelectItem value="year">Compras: este ano</SelectItem>
                <SelectItem value="specific">Compras: mês específico</SelectItem>
                <SelectItem value="all">Compras: todo o período</SelectItem>
              </SelectContent>
            </Select>
            {period === "specific" && (
              <Input type="month" className="h-8 w-40 text-xs" value={specificMonth} onChange={(e) => setSpecificMonth(e.target.value)} />
            )}
            {activeCount > 0 ? (
              <Badge variant="secondary" className="gap-1"><ListFilter className="h-3 w-3" />{activeCount} {activeCount === 1 ? "filtro ativo" : "filtros ativos"}</Badge>
            ) : (
              <span className="text-xs text-muted-foreground">Sem filtros: visão completa</span>
            )}
            <div className="ml-auto flex items-center gap-2">
              {activeCount > 0 && (
                <>
                  <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={clearAll}>Ver tudo</Button>
                  <Button variant="outline" size="sm" className="h-8 gap-1 text-xs" onClick={clearAll}><X className="h-3.5 w-3.5" />Limpar filtros</Button>
                </>
              )}
              <Button variant="outline" size="sm" className="h-8 gap-1 text-xs" disabled={refreshing} onClick={() => qc.invalidateQueries({ queryKey: ["inventory"] })}>
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} /><span className="hidden sm:inline">Atualizar</span>
              </Button>
              <ExportMenu icon={Printer} label="PDF" onFiltered={() => exportPdf(false)} onFull={() => exportPdf(true)} />
              <ExportMenu icon={FileSpreadsheet} label="Excel" onFiltered={() => exportExcel(false)} onFull={() => exportExcel(true)} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="dashboard" className="space-y-4">
        <TabsList>
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="movimentos">Compras e ativos</TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard" className="mt-0 space-y-2">
          <p className="text-xs text-muted-foreground">
            Estoque atual (disponível + em uso). Cartões, gráficos e tabela acompanham a pesquisa e os filtros{activeCount > 0 ? ` (${activeCount} ativo${activeCount > 1 ? "s" : ""})` : ""}. Clique em uma categoria para filtrar.
          </p>
          <InventoryDashboard rows={inventory} data={dash} labelOf={labelOf} term={term} filtered={activeCount > 0} onCategory={(c) => patch({ category: c })} sortKey={filters.sort} />
        </TabsContent>

        <TabsContent value="movimentos" className="mt-0 space-y-4">
          <p className="text-xs text-muted-foreground">O período vale só para as compras; estoque, uso e ativos mostram a situação atual.</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((k) => (
          <Card key={k.label} className="shadow-card">
            <CardContent className="py-4 px-5 flex items-center gap-3">
              <k.icon className="h-5 w-5 text-primary" />
              <div>
                <p className="text-xs text-muted-foreground">{k.label}</p>
                <p className="text-xl font-bold">{k.value}</p>
                <p className="text-xs text-muted-foreground">{k.sub}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="shadow-card">
        <CardHeader className="pb-2"><CardTitle className="text-sm">Itens comprados no período</CardTitle></CardHeader>
        <CardContent>
          {purchases.length === 0 ? <NoResults filtered={activeCount > 0} empty="Nenhuma entrada no período" /> : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Item</TableHead><TableHead className="text-right">Qtd.</TableHead>
                  <TableHead className="text-right">Valor total</TableHead><TableHead>Fornecedor</TableHead><TableHead>Última entrada</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {purchases.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium"><Highlight text={r.name} term={term} /></TableCell>
                      <TableCell className="text-right">{r.qty}</TableCell>
                      <TableCell className="text-right">{brl(r.total)}</TableCell>
                      <TableCell>{[...r.suppliers].join(", ") || "—"}</TableCell>
                      <TableCell>{format(new Date(r.last), "dd/MM/yyyy")}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-2 gap-4">
        <StockCard title="Em uso atualmente" rows={inUse} term={term} filtered={activeCount > 0} />
        <StockCard title="Disponível no estoque" rows={available} term={term} filtered={activeCount > 0} />
      </div>

      <Card className="shadow-card">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Ativos do almoxarifado</CardTitle>
          <div className="flex flex-wrap gap-2 pt-2">
            {(Object.keys(ASSET_STATUS_LABELS) as AssetStatus[]).map((st) => (
              <Badge key={st} variant={assetFilter === st ? "default" : "secondary"} className="cursor-pointer" onClick={() => setAssetFilter(assetFilter === st ? "all" : st)}>
                {ASSET_STATUS_LABELS[st]}: {assetSummary.counts[st]}
              </Badge>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          {visibleAssets.length === 0 ? <NoResults filtered={activeCount > 0} empty="Nenhum ativo encontrado" /> : (
            <div className="max-h-[480px] overflow-auto">
              <Table>
                <TableHeader><TableRow>
                  <TableHead>Patrimônio</TableHead><TableHead>Item</TableHead><TableHead>Série</TableHead>
                  <TableHead>Status</TableHead><TableHead>Setor</TableHead><TableHead className="text-right">Valor</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {visibleAssets.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell><Highlight text={a.patrimony_number ?? "—"} term={term} /></TableCell>
                      <TableCell className="font-medium"><Highlight text={itemById.get(a.item_id)?.name ?? "—"} term={term} /></TableCell>
                      <TableCell><Highlight text={a.serial_number ?? "—"} term={term} /></TableCell>
                      <TableCell><Badge variant="outline">{ASSET_STATUS_LABELS[a.status]}</Badge></TableCell>
                      <TableCell>{a.department ?? "—"}</TableCell>
                      <TableCell className="text-right">{brl(a.value ?? 0)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Highlight({ text, term }: { text: string; term: string }) {
  return (
    <>
      {splitHighlight(text, term).map((p, i) => (
        <Fragment key={i}>{p.hit ? <mark className="rounded-sm bg-primary/25 px-0.5 text-foreground">{p.text}</mark> : p.text}</Fragment>
      ))}
    </>
  );
}

function NoResults({ filtered, empty }: { filtered: boolean; empty: string }) {
  return filtered
    ? <EmptyState icon={Search} title="Nenhum registro encontrado" description="Nada corresponde à pesquisa e aos filtros atuais. Ajuste-os ou limpe os filtros." />
    : <EmptyState icon={Boxes} title={empty} description="Não há registros para mostrar." />;
}

function ExportMenu({ icon: Icon, label, onFiltered, onFull }: { icon: typeof Printer; label: string; onFiltered: () => void; onFull: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-1 text-xs">
          <Icon className="h-3.5 w-3.5" /><span className="hidden sm:inline">{label}</span><ChevronDown className="h-3 w-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel className="text-xs">Exportar {label}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onFull}>Dashboard completo</DropdownMenuItem>
        <DropdownMenuItem onClick={onFiltered}>Somente dados filtrados</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function StockCard({ title, rows, term, filtered }: { title: string; rows: FlowRow[]; term: string; filtered: boolean }) {
  return (
    <Card className="shadow-card">
      <CardHeader className="pb-2"><CardTitle className="text-sm">{title}</CardTitle></CardHeader>
      <CardContent>
        {rows.length === 0 ? <NoResults filtered={filtered} empty="Nada por aqui" /> : (
          <div className="max-h-80 overflow-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Item</TableHead><TableHead className="text-right">Qtd.</TableHead></TableRow></TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell><Highlight text={r.name} term={term} /></TableCell>
                    <TableCell className="text-right">{r.qty}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
