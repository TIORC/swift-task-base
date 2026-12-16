import { Fragment, memo, useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList } from "recharts";
import { ArrowDown, ArrowUp, ArrowUpDown, Boxes, ChevronLeft, ChevronRight, Gauge, LayoutGrid, Package, Search, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/EmptyState";
import {
  NO_CATEGORY, paginate, primaryCategory, sortTable, splitHighlight,
  type CategoryTotal, type DashboardStats, type InvRow, type QtyBand, type TableSort, type TableSortKey,
} from "@/lib/inventory-flow";

export const CHART_COLORS = ["hsl(230,80%,60%)", "hsl(199,89%,48%)", "hsl(152,69%,40%)", "hsl(38,92%,50%)", "hsl(262,83%,58%)", "hsl(0,72%,51%)", "hsl(180,55%,40%)"];
const OTHERS_COLOR = "hsl(220,9%,46%)";
const BAR_COLOR = "hsl(230,80%,60%)";
const tooltipStyle = { backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "12px", color: "hsl(var(--foreground))", fontSize: "12px" };
const tooltipText = { color: "hsl(var(--foreground))" };
const PAGE_SIZE = 25;

const nf = (n: number) => n.toLocaleString("pt-BR");
const colorOf = (c: CategoryTotal, i: number) => (c.key === "__others__" ? OTHERS_COLOR : CHART_COLORS[i % CHART_COLORS.length]);
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export interface DashboardData {
  stats: DashboardStats;
  categories: CategoryTotal[]; // todas, ordenadas
  chartCategories: CategoryTotal[]; // maiores + "Outras"
  top: InvRow[];
  bands: QtyBand[];
}

interface Props {
  rows: InvRow[];
  data: DashboardData;
  labelOf: (id: string) => string;
  term: string;
  filtered: boolean;
  onCategory: (key: string) => void;
  /** Muda quando a ordenação geral muda: a ordenação por coluna da tabela é descartada. */
  sortKey: string;
}

function Highlight({ text, term }: { text: string; term: string }) {
  return <>{splitHighlight(text, term).map((p, i) => <Fragment key={i}>{p.hit ? <mark className="rounded-sm bg-primary/25 px-0.5 text-foreground">{p.text}</mark> : p.text}</Fragment>)}</>;
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <Card className="shadow-card">
      <CardHeader className="pb-1">
        <CardTitle className="text-sm">{title}</CardTitle>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

const NoData = () => <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">Sem dados para os filtros atuais.</div>;

export const InventoryDashboard = memo(function InventoryDashboard({ rows, data, labelOf, term, filtered, onCategory, sortKey }: Props) {
  const { stats, categories, chartCategories, top, bands } = data;
  const total = stats.units || 1;
  const catClick = (key: string) => key !== "__others__" && onCategory(key === "" ? NO_CATEGORY : key);

  const PRIMARY = "bg-primary/10 text-primary";
  const cards = [
    { label: "Itens cadastrados", value: nf(stats.items), sub: "modelos diferentes", icon: Package, tone: PRIMARY },
    { label: "Total de unidades", value: nf(stats.units), sub: "disponível + em uso", icon: Boxes, tone: PRIMARY },
    { label: "Categorias", value: nf(stats.categories), sub: "nos resultados", icon: LayoutGrid, tone: PRIMARY },
    { label: "Categoria líder", value: stats.topCategory?.name ?? "—", sub: stats.topCategory ? `${nf(stats.topCategory.qty)} un. · ${Math.round((stats.topCategory.qty / total) * 100)}%` : "", icon: Trophy, tone: "bg-amber-500/10 text-amber-500" },
    { label: "Média por item", value: stats.avgPerItem.toLocaleString("pt-BR", { maximumFractionDigits: 1 }), sub: "unidades por item", icon: Gauge, tone: PRIMARY },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cards.map((c) => (
          <Card key={c.label} className="shadow-card">
            <CardContent className="flex items-center gap-3 px-4 py-4">
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${c.tone}`}>
                <c.icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{c.label}</p>
                <p className="truncate text-2xl font-bold leading-tight tabular-nums" title={c.value}>{c.value}</p>
                {c.sub && <p className="truncate text-xs text-muted-foreground">{c.sub}</p>}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Distribuição por categoria" subtitle="Participação de cada categoria no total de unidades">
          {chartCategories.length === 0 ? <NoData /> : (
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <div className="h-52 w-52 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={chartCategories} dataKey="qty" nameKey="name" innerRadius="58%" outerRadius="92%" paddingAngle={1} stroke="none" onClick={(d) => catClick((d as unknown as CategoryTotal).key)}>
                      {chartCategories.map((c, i) => <Cell key={c.key || "none"} fill={colorOf(c, i)} className="cursor-pointer" />)}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} itemStyle={tooltipText} formatter={(v: number, n: string) => [`${nf(v)} un. (${((v / total) * 100).toFixed(1)}%)`, n]} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="w-full min-w-0 flex-1 space-y-1 text-xs">
                {chartCategories.map((c, i) => (
                  <li key={c.key || "none"}>
                    <button type="button" className="flex w-full items-center gap-2 rounded px-1 py-0.5 text-left hover:bg-muted/60" onClick={() => catClick(c.key)} title={c.key === "__others__" ? c.name : `Filtrar por ${c.name}`}>
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colorOf(c, i) }} />
                      <span className="min-w-0 flex-1 truncate">{c.name}</span>
                      <span className="tabular-nums text-muted-foreground">{nf(c.qty)}</span>
                      <span className="w-10 text-right tabular-nums">{((c.qty / total) * 100).toFixed(0)}%</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </ChartCard>

        <ChartCard title="Quantidade por categoria" subtitle="Unidades por categoria, da maior para a menor">
          {chartCategories.length === 0 ? <NoData /> : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartCategories} margin={{ top: 16, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} tickFormatter={(v: string) => clip(v, 10)} interval={0} />
                  <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} itemStyle={tooltipText} cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }} formatter={(v: number) => [`${nf(v)} un.`, "Quantidade"]} />
                  <Bar dataKey="qty" radius={[4, 4, 0, 0]} className="cursor-pointer" onClick={(d) => catClick((d as unknown as CategoryTotal).key)}>
                    {chartCategories.map((c, i) => <Cell key={c.key || "none"} fill={c.key === "__others__" ? OTHERS_COLOR : BAR_COLOR} />)}
                    <LabelList dataKey="qty" position="top" fontSize={10} fill="hsl(var(--muted-foreground))" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard title="Top 10 itens" subtitle="Itens com maior quantidade (disponível + em uso)">
          {top.length === 0 ? <NoData /> : (
            <div style={{ height: Math.max(200, top.length * 26 + 16) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={top} layout="vertical" margin={{ top: 0, right: 36, left: 0, bottom: 0 }}>
                  <XAxis type="number" hide allowDecimals={false} />
                  <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 10 }} tickFormatter={(v: string) => clip(v, 26)} interval={0} />
                  <Tooltip contentStyle={tooltipStyle} itemStyle={tooltipText} cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }} formatter={(v: number) => [`${nf(v)} un.`, "Quantidade"]} />
                  <Bar dataKey="qty" fill={BAR_COLOR} radius={[0, 4, 4, 0]} barSize={14}>
                    <LabelList dataKey="qty" position="right" fontSize={10} fill="hsl(var(--muted-foreground))" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard title="Distribuição de estoque" subtitle="Quantos itens há em cada faixa de quantidade">
          {stats.items === 0 ? <NoData /> : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bands} margin={{ top: 16, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} itemStyle={tooltipText} cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }} formatter={(v: number) => [`${nf(v)} itens`, "Itens na faixa"]} />
                  <Bar dataKey="items" fill={CHART_COLORS[1]} radius={[4, 4, 0, 0]} maxBarSize={56}>
                    <LabelList dataKey="items" position="top" fontSize={10} fill="hsl(var(--muted-foreground))" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>
      </div>

      <InventoryTable rows={rows} labelOf={labelOf} term={term} filtered={filtered} categories={categories} sortKey={sortKey} />
    </div>
  );
});

function InventoryTable({ rows, labelOf, term, filtered, categories, sortKey }: { rows: InvRow[]; labelOf: (id: string) => string; term: string; filtered: boolean; categories: CategoryTotal[]; sortKey: string }) {
  const [sort, setSort] = useState<TableSort | null>(null);
  const [page, setPage] = useState(1);
  const sorted = useMemo(() => (sort ? sortTable(rows, sort, labelOf) : rows), [rows, sort, labelOf]);
  const view = useMemo(() => paginate(sorted, page, PAGE_SIZE), [sorted, page]);
  const max = useMemo(() => rows.reduce((m, r) => Math.max(m, r.qty), 1), [rows]);
  // Voltar à primeira página quando a lista muda (pesquisa, filtros).
  useEffect(() => { setPage(1); }, [rows]);
  useEffect(() => { setSort(null); }, [sortKey]);

  const toggle = (key: TableSortKey) => setSort((cur) => (cur?.key === key ? { key, dir: cur.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" || key === "category" ? "asc" : "desc" }));
  const head = (key: TableSortKey, label: string, right = false) => {
    const active = sort?.key === key;
    const Icon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
    return (
      <TableHead className={`sticky top-0 z-10 bg-card ${right ? "text-right" : ""}`} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
        <button type="button" className={`inline-flex items-center gap-1 hover:text-foreground ${active ? "text-foreground" : ""}`} onClick={() => toggle(key)}>
          {label}<Icon className="h-3 w-3" />
        </button>
      </TableHead>
    );
  };

  const first = rows.length ? (view.page - 1) * PAGE_SIZE + 1 : 0;
  const last = Math.min(view.page * PAGE_SIZE, rows.length);

  return (
    <Card className="shadow-card">
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm">Inventário detalhado</CardTitle>
        <span className="text-xs text-muted-foreground">{nf(rows.length)} {rows.length === 1 ? "registro encontrado" : "registros encontrados"} · {categories.length} {categories.length === 1 ? "categoria" : "categorias"}</span>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <EmptyState icon={filtered ? Search : Boxes} title={filtered ? "Nenhum registro encontrado" : "Inventário vazio"} description={filtered ? "Nada corresponde à pesquisa e aos filtros atuais. Ajuste-os ou limpe os filtros." : "Não há itens em estoque para mostrar."} />
        ) : (
          <>
            <div className="max-h-[520px] overflow-auto rounded-md border">
              <table className="w-full caption-bottom text-sm">
                <TableHeader>
                  <TableRow>
                    {head("name", "Item")}{head("category", "Categoria")}{head("available", "Disponível", true)}{head("inUse", "Em uso", true)}{head("qty", "Total", true)}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {view.rows.map((r, i) => (
                    <TableRow key={r.id} className={i % 2 ? "bg-muted/30" : ""}>
                      <TableCell className="font-medium"><Highlight text={r.name} term={term} />{r.description && term && <span className="block truncate text-xs font-normal text-muted-foreground"><Highlight text={r.description} term={term} /></span>}</TableCell>
                      <TableCell className="text-muted-foreground">{labelOf(primaryCategory(r))}</TableCell>
                      <TableCell className="text-right tabular-nums">{nf(r.available)}</TableCell>
                      <TableCell className="text-right tabular-nums">{nf(r.inUse)}</TableCell>
                      <TableCell className="w-40 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-muted sm:block"><div className="h-full rounded-full bg-primary" style={{ width: `${(r.qty / max) * 100}%` }} /></div>
                          <span className="w-10 text-right text-base font-bold tabular-nums">{nf(r.qty)}</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </table>
            </div>
            <div className="flex items-center justify-between pt-3 text-xs text-muted-foreground">
              <span>Mostrando {first}–{last} de {nf(rows.length)}</span>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="icon" className="h-7 w-7" disabled={view.page <= 1} onClick={() => setPage(view.page - 1)} aria-label="Página anterior"><ChevronLeft className="h-4 w-4" /></Button>
                <span>Página {view.page} de {view.pages}</span>
                <Button variant="outline" size="icon" className="h-7 w-7" disabled={view.page >= view.pages} onClick={() => setPage(view.page + 1)} aria-label="Próxima página"><ChevronRight className="h-4 w-4" /></Button>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
