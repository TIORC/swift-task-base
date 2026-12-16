// Desenho do dashboard no PDF (indicadores + 4 gráficos) com jsPDF puro.
// Os gráficos são desenhados a partir dos mesmos números da tela: nada de valores estimados.

import type { jsPDF } from "jspdf";
import type { CategoryTotal, DashboardStats, InvRow, QtyBand } from "@/lib/inventory-flow";

export interface DashboardPdfData {
  stats: DashboardStats;
  chartCategories: CategoryTotal[];
  top: InvRow[];
  bands: QtyBand[];
}

type RGB = [number, number, number];
const PALETTE: RGB[] = [[61, 90, 224], [20, 160, 224], [31, 172, 107], [240, 160, 20], [141, 70, 232], [222, 49, 49], [44, 158, 158]];
const OTHERS: RGB = [108, 116, 132];
const BLUE: RGB = [0, 45, 98];
const GRAY: RGB = [110, 118, 130];
const colorOf = (c: CategoryTotal, i: number): RGB => (c.key === "__others__" ? OTHERS : PALETTE[i % PALETTE.length]);

const nf = (n: number) => n.toLocaleString("pt-BR");
const clip = (doc: jsPDF, s: string, maxW: number) => {
  if (doc.getTextWidth(s) <= maxW) return s;
  let out = s;
  while (out.length > 1 && doc.getTextWidth(`${out}…`) > maxW) out = out.slice(0, -1);
  return `${out}…`;
};

const PAGE_W = 297;
const MARGIN = 12;
const CONTENT_W = PAGE_W - MARGIN * 2;
const BOTTOM = 196;

function panel(doc: jsPDF, x: number, y: number, w: number, h: number, title: string) {
  doc.setDrawColor(220, 224, 230); doc.setFillColor(255, 255, 255);
  doc.roundedRect(x, y, w, h, 1.5, 1.5, "FD");
  doc.setTextColor(30); doc.setFont("helvetica", "bold"); doc.setFontSize(9);
  doc.text(title, x + 4, y + 6);
  doc.setFont("helvetica", "normal");
}

function hBars(doc: jsPDF, x: number, y: number, w: number, h: number, rows: { label: string; value: number; color: RGB }[]) {
  if (!rows.length) { doc.setFontSize(8); doc.setTextColor(...GRAY); doc.text("Sem dados para os filtros aplicados.", x, y + 6); return; }
  const labelW = Math.min(52, w * 0.38);
  const valueW = 14;
  const barW = w - labelW - valueW;
  const rowH = Math.min(7, h / rows.length);
  const max = Math.max(...rows.map((r) => r.value), 1);
  doc.setFontSize(7.5);
  rows.forEach((r, i) => {
    const ry = y + i * rowH;
    doc.setTextColor(50); doc.text(clip(doc, r.label, labelW - 2), x, ry + rowH * 0.62);
    doc.setFillColor(...r.color);
    doc.rect(x + labelW, ry + rowH * 0.18, Math.max(0.6, (r.value / max) * barW), rowH * 0.64, "F");
    doc.setTextColor(30); doc.setFont("helvetica", "bold");
    doc.text(nf(r.value), x + labelW + Math.max(0.6, (r.value / max) * barW) + 1.5, ry + rowH * 0.62);
    doc.setFont("helvetica", "normal");
  });
}

function donut(doc: jsPDF, cx: number, cy: number, r: number, slices: { value: number; color: RGB }[]) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  if (total <= 0) return;
  let a = -Math.PI / 2;
  slices.forEach((s) => {
    const sweep = (s.value / total) * Math.PI * 2;
    doc.setFillColor(...s.color); doc.setDrawColor(...s.color);
    if (slices.length === 1) { doc.circle(cx, cy, r, "FD"); return; }
    const steps = Math.max(2, Math.ceil(sweep / (Math.PI / 60)));
    const pts: [number, number][] = [[cx, cy]];
    for (let i = 0; i <= steps; i++) { const t = a + (sweep * i) / steps; pts.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); }
    const deltas = pts.slice(1).map((p, i) => [p[0] - pts[i][0], p[1] - pts[i][1]]);
    doc.lines(deltas, pts[0][0], pts[0][1], [1, 1], "FD", true);
    a += sweep;
  });
  doc.setFillColor(255, 255, 255); doc.setDrawColor(255, 255, 255);
  doc.circle(cx, cy, r * 0.58, "FD");
}

/** Desenha indicadores e gráficos a partir de y; devolve a próxima posição vertical livre. */
export function drawInventoryDashboard(doc: jsPDF, startY: number, d: DashboardPdfData): number {
  let y = startY;

  // Indicadores
  const cards = [
    { label: "Itens cadastrados", value: nf(d.stats.items) },
    { label: "Total de unidades", value: nf(d.stats.units) },
    { label: "Categorias", value: nf(d.stats.categories) },
    { label: "Categoria líder", value: d.stats.topCategory ? d.stats.topCategory.name : "—", sub: d.stats.topCategory ? `${nf(d.stats.topCategory.qty)} un.` : "" },
    { label: "Média por item", value: d.stats.avgPerItem.toLocaleString("pt-BR", { maximumFractionDigits: 1 }), sub: "unidades/item" },
  ];
  const gap = 3;
  const cw = (CONTENT_W - gap * (cards.length - 1)) / cards.length;
  cards.forEach((c, i) => {
    const x = MARGIN + i * (cw + gap);
    doc.setDrawColor(220, 224, 230); doc.setFillColor(247, 248, 250);
    doc.roundedRect(x, y, cw, 17, 1.5, 1.5, "FD");
    doc.setFontSize(7); doc.setTextColor(...GRAY); doc.text(c.label, x + 3, y + 5);
    doc.setFontSize(12); doc.setFont("helvetica", "bold"); doc.setTextColor(...BLUE);
    doc.text(clip(doc, c.value, cw - 6), x + 3, y + 11.5);
    doc.setFont("helvetica", "normal");
    if (c.sub) { doc.setFontSize(6.5); doc.setTextColor(...GRAY); doc.text(c.sub, x + 3, y + 15.2); }
  });
  y += 17 + 5;

  const half = (CONTENT_W - 5) / 2;
  const h = 62;
  if (y + h > BOTTOM) { doc.addPage(); y = 14; }

  // Gráfico 1: rosca por categoria
  const cats = d.chartCategories;
  const total = d.stats.units || 1;
  panel(doc, MARGIN, y, half, h, "Distribuição por categoria");
  if (cats.length) {
    donut(doc, MARGIN + 27, y + 7 + 25, 22, cats.map((c, i) => ({ value: c.qty, color: colorOf(c, i) })));
    const lx = MARGIN + 56, lw = half - 60, rowH = Math.min(5.2, (h - 12) / cats.length);
    doc.setFontSize(7);
    cats.forEach((c, i) => {
      const ry = y + 11 + i * rowH;
      doc.setFillColor(...colorOf(c, i)); doc.rect(lx, ry - 2.2, 2.6, 2.6, "F");
      doc.setTextColor(50); doc.text(clip(doc, c.name, lw - 30), lx + 4, ry);
      doc.text(nf(c.qty), lx + lw - 10, ry, { align: "right" });
      doc.text(`${Math.round((c.qty / total) * 100)}%`, lx + lw, ry, { align: "right" });
    });
  } else { doc.setFontSize(8); doc.setTextColor(...GRAY); doc.text("Sem dados para os filtros aplicados.", MARGIN + 4, y + 16); }

  // Gráfico 2: quantidade por categoria
  panel(doc, MARGIN + half + 5, y, half, h, "Quantidade por categoria (maior para menor)");
  hBars(doc, MARGIN + half + 9, y + 10, half - 12, h - 13, cats.map((c, i) => ({ label: c.name, value: c.qty, color: colorOf(c, i) })));
  y += h + 5;

  if (y + h > BOTTOM) { doc.addPage(); y = 14; }

  // Gráfico 3: top 10 itens
  panel(doc, MARGIN, y, half, h, "Top 10 itens por quantidade");
  hBars(doc, MARGIN + 4, y + 10, half - 8, h - 13, d.top.map((r) => ({ label: r.name, value: r.qty, color: PALETTE[0] })));

  // Gráfico 4: faixas de estoque
  panel(doc, MARGIN + half + 5, y, half, h, "Distribuição de estoque (itens por faixa de quantidade)");
  hBars(doc, MARGIN + half + 9, y + 12, half - 12, 36, d.bands.map((b) => ({ label: b.label, value: b.items, color: PALETTE[1] })));
  return y + h + 6;
}
