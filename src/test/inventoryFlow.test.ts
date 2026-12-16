import { describe, expect, it } from "vitest";
import {
  DEFAULT_FLOW_FILTERS, NO_CATEGORY, activeFilterCount, applyFlowFilters, groupByName, splitHighlight,
  type FlowFilters,
} from "@/lib/inventory-flow";

const rows = groupByName([
  { name: "Monitor LG 24", qty: 5, description: "Full HD", categoryId: "mon" },
  { name: "monitor  lg 24", qty: 3, description: null, categoryId: "mon" },
  { name: "Memória RAM 8GB", qty: 40, description: "DDR4", categoryId: "ram" },
  { name: "Memória RAM 16GB", qty: 2, description: "DDR4", categoryId: "ram" },
  { name: "Cabo HDMI", qty: 12, categoryId: null },
]);
const f = (p: Partial<FlowFilters>): FlowFilters => ({ ...DEFAULT_FLOW_FILTERS, ...p });

describe("inventory flow", () => {
  it("junta nomes iguais somando quantidades", () => {
    expect(rows).toHaveLength(4);
    expect(rows.find((r) => r.name === "Monitor LG 24")?.qty).toBe(8);
  });
  it("pesquisa por nome completo, parcial, sem acento e sem diferenciar caixa", () => {
    expect(applyFlowFilters(rows, f({ search: "Monitor LG 24" }))).toHaveLength(1);
    expect(applyFlowFilters(rows, f({ search: "lg" }))).toHaveLength(1);
    expect(applyFlowFilters(rows, f({ search: "memoria" }))).toHaveLength(2);
    expect(applyFlowFilters(rows, f({ search: "ddr4" }))).toHaveLength(2); // descrição
  });
  it("pesquisa sem resultado", () => {
    expect(applyFlowFilters(rows, f({ search: "impressora" }))).toEqual([]);
  });
  it("combina categoria, faixa de quantidade e pesquisa", () => {
    expect(applyFlowFilters(rows, f({ category: "ram" })).map((r) => r.name)).toEqual(["Memória RAM 16GB", "Memória RAM 8GB"]);
    expect(applyFlowFilters(rows, f({ category: "ram", minQty: "10" })).map((r) => r.name)).toEqual(["Memória RAM 8GB"]);
    expect(applyFlowFilters(rows, f({ category: "ram", minQty: "10", search: "16gb" }))).toEqual([]);
    expect(applyFlowFilters(rows, f({ minQty: "3", maxQty: "12" })).map((r) => r.name)).toEqual(["Cabo HDMI", "Monitor LG 24"]);
    expect(applyFlowFilters(rows, f({ category: NO_CATEGORY })).map((r) => r.name)).toEqual(["Cabo HDMI"]);
  });
  it("ordena em ambos os sentidos", () => {
    expect(applyFlowFilters(rows, f({ sort: "name-asc" }))[0].name).toBe("Cabo HDMI");
    expect(applyFlowFilters(rows, f({ sort: "name-desc" }))[0].name).toBe("Monitor LG 24");
    expect(applyFlowFilters(rows, f({ sort: "qty-desc" }))[0].qty).toBe(40);
    expect(applyFlowFilters(rows, f({ sort: "qty-asc" }))[0].qty).toBe(2);
  });
  it("limpar filtros volta ao conjunto completo", () => {
    const active = f({ search: "lg", category: "mon", minQty: "1" });
    expect(activeFilterCount(active)).toBe(3);
    expect(activeFilterCount(DEFAULT_FLOW_FILTERS)).toBe(0);
    expect(applyFlowFilters(rows, DEFAULT_FLOW_FILTERS)).toHaveLength(rows.length);
  });
  it("destaca o termo pesquisado", () => {
    expect(splitHighlight("Memória RAM", "memoria")).toEqual([{ text: "Memória", hit: true }, { text: " RAM", hit: false }]);
    expect(splitHighlight("Cabo", "")).toEqual([{ text: "Cabo", hit: false }]);
  });
  it("aguenta centenas de registros", () => {
    const many = groupByName(Array.from({ length: 800 }, (_, i) => ({ name: `Item ${i}`, qty: i, categoryId: i % 2 ? "a" : "b" })));
    expect(many).toHaveLength(800);
    expect(applyFlowFilters(many, f({ category: "a", minQty: "400", sort: "qty-desc" }))[0].qty).toBe(799);
  });
});

import { buildInventory, inventoryStats, paginate, qtyBands, sortTable, topItems, topWithOthers, totalsByCategory } from "@/lib/inventory-flow";

describe("dashboard do inventário", () => {
  const labels: Record<string, string> = { mon: "Monitores", ram: "Memórias" };
  const labelOf = (id: string) => labels[id] ?? "Sem categoria";
  const inv = buildInventory([
    { name: "Monitor LG", categoryId: "mon", available: 3, inUse: 28 },
    { name: "monitor lg", categoryId: "mon", available: 1, inUse: 0 },
    { name: "RAM 8GB", categoryId: "ram", available: 7, inUse: 0 },
    { name: "Cabo", categoryId: null, available: 1, inUse: 0 },
    { name: "Zerado", categoryId: "ram", available: 0, inUse: 0 },
  ]);
  const cats = totalsByCategory(inv, labelOf);

  it("junta nomes, soma disponível + em uso e ignora itens zerados", () => {
    expect(inv).toHaveLength(3);
    expect(inv.find((r) => r.name === "Monitor LG")).toMatchObject({ qty: 32, available: 4, inUse: 28 });
  });
  it("calcula indicadores com dados reais", () => {
    const s = inventoryStats(inv, cats);
    expect(s).toMatchObject({ items: 3, units: 40, categories: 3 });
    expect(s.topCategory).toMatchObject({ name: "Monitores", qty: 32 });
    expect(s.avgPerItem).toBeCloseTo(40 / 3);
  });
  it("sinaliza itens sem categoria sem inventar classificação", () => {
    expect(cats.map((c) => c.name)).toEqual(["Monitores", "Memórias", "Sem categoria"]);
    expect(cats.reduce((t, c) => t + c.qty, 0)).toBe(40);
  });
  it("top itens e faixas", () => {
    expect(topItems(inv, 2).map((r) => r.name)).toEqual(["Monitor LG", "RAM 8GB"]);
    expect(qtyBands(inv).map((b) => b.items)).toEqual([1, 0, 1, 1]);
  });
  it("agrupa o excedente em Outras preservando o total", () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ key: String(i), name: `C${i}`, qty: 12 - i, items: 1 }));
    const out = topWithOthers(many, 5);
    expect(out).toHaveLength(6);
    expect(out.reduce((t, c) => t + c.qty, 0)).toBe(many.reduce((t, c) => t + c.qty, 0));
  });
  it("ordena por coluna e pagina", () => {
    expect(sortTable(inv, { key: "qty", dir: "asc" }, labelOf)[0].name).toBe("Cabo");
    expect(sortTable(inv, { key: "category", dir: "asc" }, labelOf)[0].name).toBe("RAM 8GB");
    const big = buildInventory(Array.from({ length: 1000 }, (_, i) => ({ name: `I${i}`, available: 1, inUse: 0 })));
    const p = paginate(big, 99, 25);
    expect(p).toMatchObject({ page: 40, pages: 40 });
    expect(p.rows).toHaveLength(25);
  });
});
