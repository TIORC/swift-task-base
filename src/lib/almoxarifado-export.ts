// Exportação dos dados do almoxarifado para Excel (.xls, XML 2003) e PDF.
// Os dados já carregados na tela são usados; nada é buscado de novo no banco.

import type {
  InventoryAsset, InventoryCategory, InventoryCollaborator, InventoryDepartment, InventoryItem,
  InventoryLocation, InventoryMovement, InventoryRequest,
} from "@/hooks/useInventory";

export interface ExportSheet {
  name: string;
  headers: string[];
  rows: (string | number)[][];
}

export interface AlmoxarifadoExportData {
  items: InventoryItem[];
  assets: InventoryAsset[];
  movements: InventoryMovement[];
  requests: InventoryRequest[];
  categories: InventoryCategory[];
  locations: InventoryLocation[];
  departments: InventoryDepartment[];
  collaborators: InventoryCollaborator[];
}

const STATUS_LABELS: Record<string, string> = {
  available: "Disponível", in_use: "Em uso", damaged: "Danificado", discarded: "Descartado", maintenance: "Manutenção",
};
const MOVEMENT_LABELS: Record<string, string> = {
  in: "Entrada", out: "Saída", transfer: "Transferência", damage: "Avaria", discard: "Descarte",
  adjust: "Ajuste", assign: "Atribuição", return: "Devolução",
};
const REQUEST_LABELS: Record<string, string> = {
  pending: "Pendente", approved: "Aprovada", rejected: "Recusada", delivered: "Entregue", cancelled: "Cancelada",
};

const dt = (v: string | null | undefined) => (v ? new Date(v).toLocaleString("pt-BR") : "");
const dateOnly = (v: string | null | undefined) => (v ? new Date(v).toLocaleDateString("pt-BR") : "");
const sim = (v: boolean | null | undefined) => (v ? "Sim" : "Não");
const txt = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const num = (v: number | null | undefined) => (typeof v === "number" ? v : 0);

/** Monta uma aba por tabela do almoxarifado, com nomes em vez de IDs quando possível. */
export function buildAlmoxarifadoSheets(d: AlmoxarifadoExportData): ExportSheet[] {
  const itemName = new Map(d.items.map((i) => [i.id, i.name]));
  const catName = new Map(d.categories.map((c) => [c.id, c.name]));
  const locName = new Map(d.locations.map((l) => [l.id, l.name]));
  const collabName = new Map(d.collaborators.map((c) => [c.id, c.full_name]));

  return [
    {
      name: "Itens",
      headers: ["Nome", "SKU", "Categoria", "Subcategoria", "Marca", "Modelo", "Local", "Controle individual", "Valor unitário (R$)",
        "Disponível", "Em uso", "Danificado", "Descartado", "Estoque mínimo", "Estoque ideal", "Status", "Descrição", "Observações", "Atualizado em"],
      rows: d.items.map((i) => [
        i.name, txt(i.sku), catName.get(i.category_id ?? "") ?? "", txt(i.subcategory), txt(i.brand), txt(i.model),
        locName.get(i.location_id ?? "") ?? "", sim(i.tracked_individually), num(i.unit_price),
        num(i.quantity), num(i.in_use_quantity), num(i.damaged_quantity), num(i.discarded_quantity),
        num(i.min_stock), num(i.ideal_stock), i.status === "active" ? "Ativo" : "Inativo",
        txt(i.description), txt(i.notes), dt(i.last_upgrade_at),
      ]),
    },
    {
      name: "Patrimônios",
      headers: ["Item", "Patrimônio", "Nº de série", "Status", "Valor (R$)", "Local", "Colaborador", "Departamento",
        "Fornecedor", "Nota fiscal", "Data de aquisição", "Observações", "Cadastrado em"],
      rows: d.assets.map((a) => [
        itemName.get(a.item_id) ?? "", a.patrimony_number, txt(a.serial_number), STATUS_LABELS[a.status] ?? a.status,
        num(a.value), locName.get(a.location_id ?? "") ?? "", collabName.get(a.collaborator_id ?? "") ?? "",
        txt(a.department), txt(a.supplier), txt(a.invoice_number), dateOnly(a.acquired_at), txt(a.notes), dt(a.created_at),
      ]),
    },
    {
      name: "Movimentações",
      headers: ["Data", "Tipo", "Item", "Quantidade", "Patrimônio", "Nº de série", "Colaborador", "Departamento",
        "Local de origem", "Local de destino", "Fornecedor", "Nota fiscal", "Valor unitário (R$)", "Motivo", "Observações", "Entrega", "E&S"],
      rows: [...d.movements]
        .sort((a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime())
        .map((m) => [
          dt(m.occurred_at), MOVEMENT_LABELS[m.type] ?? m.type, itemName.get(m.item_id) ?? "", num(m.quantity),
          txt(m.patrimony_number), txt(m.serial_number), collabName.get(m.collaborator_id ?? "") ?? "", txt(m.department),
          locName.get(m.from_location_id ?? "") ?? "", locName.get(m.to_location_id ?? "") ?? "",
          txt(m.supplier), txt(m.invoice_number), num(m.unit_price), txt(m.reason), txt(m.notes),
          txt(m.delivery_text), txt(m.es_text),
        ]),
    },
    {
      name: "Solicitações",
      headers: ["Criada em", "Solicitante (ID)", "Item", "Quantidade", "Status", "Justificativa", "Revisada em", "Observação da revisão"],
      rows: d.requests.map((r) => [
        dt(r.created_at), r.requester_id, itemName.get(r.item_id) ?? "", num(r.quantity),
        REQUEST_LABELS[r.status] ?? r.status, txt(r.justification), dt(r.reviewed_at), txt(r.review_notes),
      ]),
    },
    {
      name: "Colaboradores",
      headers: ["Nome", "Departamento", "Cargo", "E-mail", "Telefone", "Ativo"],
      rows: d.collaborators.map((c) => [c.full_name, c.department, txt(c.job_title), txt(c.email), txt(c.phone), sim(c.active)]),
    },
    {
      name: "Departamentos",
      headers: ["Nome", "Ativo"],
      rows: d.departments.map((x) => [x.name, sim(x.active)]),
    },
    {
      name: "Locais",
      headers: ["Nome", "Descrição"],
      rows: d.locations.map((l) => [l.name, txt(l.description)]),
    },
    {
      name: "Categorias",
      headers: ["Nome", "Descrição"],
      rows: d.categories.map((c) => [c.name, txt(c.description)]),
    },
  ];
}

const stamp = () => new Date().toISOString().slice(0, 10);

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const xmlEscape = (v: string) => v
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
  // Caracteres de controle não são aceitos em XML.
  // eslint-disable-next-line no-control-regex
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");

/** Excel 2003 XML (abre direto no Excel, uma aba por tabela). */
export function downloadAlmoxarifadoExcel(sheets: ExportSheet[], filePrefix = "almoxarifado") {
  const cell = (v: string | number) => typeof v === "number"
    ? `<Cell><Data ss:Type="Number">${Number.isFinite(v) ? v : 0}</Data></Cell>`
    : `<Cell><Data ss:Type="String">${xmlEscape(v)}</Data></Cell>`;
  const worksheets = sheets.map((s) => {
    const header = `<Row>${s.headers.map((h) => `<Cell ss:StyleID="h"><Data ss:Type="String">${xmlEscape(h)}</Data></Cell>`).join("")}</Row>`;
    const body = s.rows.map((r) => `<Row>${r.map(cell).join("")}</Row>`).join("");
    // Nome de aba: máximo 31 caracteres e sem []:*?/\
    const name = xmlEscape(s.name.replace(/[[\]:*?/\\]/g, " ").slice(0, 31));
    return `<Worksheet ss:Name="${name}"><Table>${header}${body}</Table></Worksheet>`;
  }).join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Styles><Style ss:ID="h"><Font ss:Bold="1"/><Interior ss:Color="#D9E1F2" ss:Pattern="Solid"/></Style></Styles>
${worksheets}
</Workbook>`;
  saveBlob(new Blob([xml], { type: "application/vnd.ms-excel;charset=utf-8" }), `${filePrefix}-${stamp()}.xls`);
}

/** PDF em paisagem, uma seção por tabela. */
export async function downloadAlmoxarifadoPdf(
  sheets: ExportSheet[], title = "Almoxarifado TI: exportação completa", filePrefix = "almoxarifado", subtitle = "",
  // Conteúdo extra antes das tabelas (ex.: dashboard). Recebe o documento e o y livre; devolve o novo y.
  intro?: (doc: import("jspdf").jsPDF, y: number) => number,
) {
  const { default: jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

  // Cabeçalho institucional
  const pageW = doc.internal.pageSize.getWidth();
  doc.setFillColor(0, 45, 98);
  doc.rect(0, 0, pageW, 20, "F");
  doc.setTextColor(255);
  doc.setFontSize(8);
  doc.text("ORCOMA · ALMOXARIFADO TI", 12, 7);
  doc.setFontSize(15);
  doc.text(title, 12, 15);
  doc.setTextColor(60);
  doc.setFontSize(8.5);
  // subtitle pode ter várias linhas (separadas por \n): filtros aplicados, indicadores etc.
  const generated = `Gerado em ${new Date().toLocaleString("pt-BR")}`;
  const header = [generated, ...(subtitle ? subtitle.split("\n") : [])];
  header.forEach((line, i) => doc.text(line, 12, 26 + i * 4.5));

  let y = 26 + header.length * 4.5 + 2;
  if (intro) y = intro(doc, y);
  doc.setTextColor(0);
  for (const s of sheets) {
    if (y > 170) { doc.addPage(); y = 14; }
    doc.setFontSize(12);
    doc.text(`${s.name} (${s.rows.length})`, 14, y);
    autoTable(doc, {
      startY: y + 3,
      head: [s.headers],
      body: s.rows.length ? s.rows.map((r) => r.map((v) => String(v))) : [["Nenhum registro"]],
      styles: { fontSize: 6.5, cellPadding: 1.2, overflow: "linebreak" },
      headStyles: { fillColor: [0, 45, 98], textColor: 255 },
      margin: { left: 10, right: 10, bottom: 14 },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12;
  }

  // Rodapé com data e numeração em todas as páginas
  const pages = doc.getNumberOfPages();
  const pageH = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(120);
    doc.text(generated, 12, pageH - 6);
    doc.text(`Página ${i} de ${pages}`, pageW - 12, pageH - 6, { align: "right" });
  }

  doc.save(`${filePrefix}-${stamp()}.pdf`);
}

// ---------------------------------------------------------------------------
// Aba Ativos: mesma aparência da tabela da tela (cabeçalho azul, linhas com borda, status colorido).
// ---------------------------------------------------------------------------

export interface AtivosExportRow {
  cells: string[]; // um texto por coluna, na ordem de `headers`
  valor: number; // valor numérico (a coluna "Valor (R$)" sai como número no Excel)
  status: string; // chave: available | in_use | damaged | discarded | maintenance
}

const ATIVOS_NAVY = "#002D62";
// Cores dos selos de status (mesmas do StatusTag da tela): [fundo, texto].
const ATIVOS_STATUS_COLORS: Record<string, [string, string]> = {
  in_use: ["#2563EB", "#FFFFFF"],
  available: ["#D1F5E3", "#000000"],
  damaged: ["#991B1B", "#FFFFFF"],
  discarded: ["#E5E7EB", "#000000"],
  maintenance: ["#FDEFC7", "#000000"],
};
const currencyBR = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Excel (.xls XML 2003) da aba Ativos, com cabeçalho azul, bordas e status colorido. */
export function downloadAtivosExcel(headers: string[], rows: AtivosExportRow[], statusCol: number, valorCol: number) {
  const b = `<Borders>${["Left", "Right", "Top", "Bottom"].map((p) => `<Border ss:Position="${p}" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#000000"/>`).join("")}</Borders>`;
  const align = `<Alignment ss:Vertical="Center" ss:WrapText="1"/>`;
  const styles = `<Styles>
<Style ss:ID="h"><Alignment ss:Vertical="Center"/>${b}<Font ss:Bold="1" ss:Color="#FFFFFF" ss:Size="11"/><Interior ss:Color="${ATIVOS_NAVY}" ss:Pattern="Solid"/></Style>
<Style ss:ID="c">${align}${b}</Style>
<Style ss:ID="v">${align}${b}<NumberFormat ss:Format="&quot;R$&quot;\\ #,##0.00"/></Style>
${Object.entries(ATIVOS_STATUS_COLORS).map(([k, [bg, fg]]) =>
    `<Style ss:ID="s_${k}"><Alignment ss:Horizontal="Center" ss:Vertical="Center"/>${b}<Font ss:Bold="1" ss:Color="${fg}"/><Interior ss:Color="${bg}" ss:Pattern="Solid"/></Style>`).join("\n")}
</Styles>`;
  const widths = headers.map((h) => (/Descrição|Observação|Histórico/.test(h) ? 220 : /Valor|Patrimônio|Status|Unidade/.test(h) ? 90 : 150));
  const cols = widths.map((w) => `<Column ss:Width="${w}"/>`).join("");
  const head = `<Row ss:Height="26">${headers.map((h) => `<Cell ss:StyleID="h"><Data ss:Type="String">${xmlEscape(h)}</Data></Cell>`).join("")}</Row>`;
  const body = rows.map((r) => `<Row ss:Height="22">${r.cells.map((t, i) => {
    if (i === valorCol) return `<Cell ss:StyleID="v"><Data ss:Type="Number">${Number.isFinite(r.valor) ? r.valor : 0}</Data></Cell>`;
    const style = i === statusCol && ATIVOS_STATUS_COLORS[r.status] ? `s_${r.status}` : "c";
    return `<Cell ss:StyleID="${style}"><Data ss:Type="String">${xmlEscape(t)}</Data></Cell>`;
  }).join("")}</Row>`).join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet" xmlns:x="urn:schemas-microsoft-com:office:excel">
${styles}
<Worksheet ss:Name="Ativos"><Table>${cols}${head}${body}</Table>
<WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel"><FreezePanes/><FrozenNoSplit/><SplitHorizontal>1</SplitHorizontal><TopRowBottomPane>1</TopRowBottomPane><ActivePane>2</ActivePane></WorksheetOptions>
<AutoFilter x:Range="R1C1:R${rows.length + 1}C${headers.length}" xmlns="urn:schemas-microsoft-com:office:excel"/>
</Worksheet>
</Workbook>`;
  saveBlob(new Blob([xml], { type: "application/vnd.ms-excel;charset=utf-8" }), `ativos-${stamp()}.xls`);
}

const hexToRgb = (h: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];

/** PDF em paisagem da aba Ativos, com cabeçalho azul, linhas com borda e selo de status colorido. */
export async function downloadAtivosPdf(headers: string[], rows: AtivosExportRow[], statusCol: number, valorCol: number, subtitle = "") {
  const { default: jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const generated = `Gerado em ${new Date().toLocaleString("pt-BR")}`;

  doc.setFillColor(...hexToRgb(ATIVOS_NAVY));
  doc.rect(0, 0, pageW, 20, "F");
  doc.setTextColor(255);
  doc.setFontSize(8);
  doc.text("ORCOMA · ALMOXARIFADO TI", 12, 7);
  doc.setFontSize(15);
  doc.text("Ativos", 12, 15);
  doc.setTextColor(60);
  doc.setFontSize(8.5);
  doc.text(`${rows.length} ativo(s)${subtitle ? ` · ${subtitle}` : ""}`, 12, 26);

  const colStyles: Record<number, { cellWidth: number }> = {};
  headers.forEach((h, i) => {
    if (/Valor/.test(h)) colStyles[i] = { cellWidth: 20 };
    else if (/Status|Unidade/.test(h)) colStyles[i] = { cellWidth: 19 };
    else if (/Patrimônio/.test(h)) colStyles[i] = { cellWidth: 20 };
  });

  autoTable(doc, {
    startY: 30,
    head: [headers],
    body: rows.length ? rows.map((r) => r.cells.map((t, i) => (i === valorCol ? currencyBR(r.valor) : t))) : [["Nenhum ativo"]],
    theme: "grid",
    styles: { fontSize: 6.8, cellPadding: 1.6, overflow: "linebreak", valign: "middle", lineColor: [0, 0, 0], lineWidth: 0.15, textColor: 0 },
    headStyles: { fillColor: hexToRgb(ATIVOS_NAVY), textColor: 255, fontStyle: "bold", lineColor: [0, 0, 0], lineWidth: 0.15 },
    columnStyles: colStyles,
    margin: { left: 8, right: 8, bottom: 14 },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === statusCol) {
        const colors = ATIVOS_STATUS_COLORS[rows[data.row.index]?.status];
        if (colors) {
          data.cell.styles.fillColor = hexToRgb(colors[0]);
          data.cell.styles.textColor = hexToRgb(colors[1]);
          data.cell.styles.fontStyle = "bold";
          data.cell.styles.halign = "center";
        }
      }
    },
  });

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(120);
    doc.text(generated, 12, pageH - 6);
    doc.text(`Página ${i} de ${pages}`, pageW - 12, pageH - 6, { align: "right" });
  }
  doc.save(`ativos-${stamp()}.pdf`);
}
