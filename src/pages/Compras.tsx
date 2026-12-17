import { useMemo, useRef, useState } from "react";
import { ShoppingCart, Plus, Check, X, Undo2, Trash2, TrendingUp, TrendingDown, Minus, Loader2, Paperclip } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { canRequestPurchase } from "@/lib/purchase-requesters";
import { useUserRole } from "@/hooks/useUserRole";
import {
  usePurchaseRequests,
  useCreatePurchaseRequest,
  useDecidePurchaseRequest,
  useDeletePurchaseRequest,
  validatePurchaseFiles,
  MAX_PURCHASE_FILE_MB,
  type PurchaseCategory,
  type PurchaseRequest,
  type PurchaseStatus,
} from "@/hooks/usePurchaseRequests";
import { getKanbanFileUrl, isImageMime } from "@/hooks/useKanbanAttachments";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const PEDIDOS_MENORES_URL = "https://drive.google.com/drive/u/0/folders/1Yl00OVaUnd4N-ccnBI_3qz1D8x4Q0qkN";
const PEDIDOS_MAIORES_URL = "https://docs.google.com/forms/d/e/1FAIpQLSehKWLZh3CEsmcxx4d9UeS6m9AciWZOGdq8c3hdGTg6UzDO_A/viewform";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const COLUMNS: { status: PurchaseStatus; title: string; tone: string }[] = [
  { status: "pending", title: "Solicitações de Compras", tone: "border-t-amber-500" },
  { status: "approved", title: "Aprovados", tone: "border-t-emerald-500" },
  { status: "rejected", title: "Recusados", tone: "border-t-red-500" },
];

const monthLabel = (d: Date) => d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

function MonthlyComparison({ requests }: { requests: PurchaseRequest[] }) {
  const { current, previous, curDate, prevDate } = useMemo(() => {
    const now = new Date();
    const curDate = new Date(now.getFullYear(), now.getMonth(), 1);
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const sum = (ref: Date) =>
      requests
        .filter((r) => {
          const d = new Date(r.created_at);
          return r.status === "approved" && d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth();
        })
        .reduce((acc, r) => acc + r.total_amount, 0);
    return { current: sum(curDate), previous: sum(prevDate), curDate, prevDate };
  }, [requests]);

  const diff = current - previous;
  const pct = previous > 0 ? (diff / previous) * 100 : null;
  const Icon = diff > 0 ? TrendingUp : diff < 0 ? TrendingDown : Minus;

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Card>
        <CardContent className="p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground capitalize">{monthLabel(prevDate)}</p>
          <p className="mt-1 text-2xl font-bold">{brl(previous)}</p>
          <p className="text-xs text-muted-foreground">total aprovado</p>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground capitalize">{monthLabel(curDate)}</p>
          <p className="mt-1 text-2xl font-bold">{brl(current)}</p>
          <p className="text-xs text-muted-foreground">total aprovado</p>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Variação mês a mês</p>
          <p className={cn("mt-1 flex items-center gap-2 text-2xl font-bold", diff > 0 ? "text-red-500" : diff < 0 ? "text-emerald-500" : "")}>
            <Icon className="h-5 w-5" />
            {brl(Math.abs(diff))}
          </p>
          <p className="text-xs text-muted-foreground">
            {pct === null ? "sem base de comparação" : `${pct > 0 ? "+" : ""}${pct.toFixed(1)}% vs. mês anterior`}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

type DraftItem = { name: string; quantity: string; unit_price: string };
const emptyItem = (): DraftItem => ({ name: "", quantity: "1", unit_price: "" });
const num = (v: string) => Number(v.replace(",", ".")) || 0;

function NewRequestDialog({ open, onOpenChange, category }: { open: boolean; onOpenChange: (o: boolean) => void; category: PurchaseCategory | null }) {
  const create = useCreatePurchaseRequest();
  const [title, setTitle] = useState("");
  const [supplier, setSupplier] = useState("");
  const [functionality, setFunctionality] = useState("");
  const [description, setDescription] = useState("");
  const [risks, setRisks] = useState("");
  const [items, setItems] = useState<DraftItem[]>([emptyItem()]);
  const [files, setFiles] = useState<File[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const total = items.reduce((a, i) => a + Math.max(1, num(i.quantity)) * num(i.unit_price), 0);
  const validItems = items.filter((i) => i.name.trim());
  const patch = (idx: number, p: Partial<DraftItem>) => setItems((l) => l.map((it, i) => (i === idx ? { ...it, ...p } : it)));

  const submit = () => {
    if (!title.trim() || validItems.length === 0) return;
    create.mutate(
      {
        title: title.trim(),
        category,
        supplier: supplier.trim() || null,
        functionality: functionality.trim() || null,
        description: description.trim() || null,
        risks: risks.trim() || null,
        items: validItems.map((i) => ({ name: i.name.trim(), quantity: Math.max(1, Math.floor(num(i.quantity))), unit_price: num(i.unit_price) })),
        files,
      },
      {
        onSuccess: () => {
          setTitle(""); setSupplier(""); setFunctionality(""); setDescription(""); setRisks(""); setItems([emptyItem()]); setFiles([]);
          onOpenChange(false);
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {category === "menor" ? "Registrar pedido menor" : category === "maior" ? "Registrar pedido maior" : "Nova solicitação de compra"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-[110px_1fr] items-center gap-3">
            <Label className="text-left">Título *</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Compra de equipamentos de rede" />
            <Label className="text-left">Fornecedor</Label>
            <Input value={supplier} onChange={(e) => setSupplier(e.target.value)} />
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-[1fr_80px_130px_32px] gap-2 text-xs font-medium text-muted-foreground">
              <span className="text-left">Item *</span><span>Qtd.</span><span>Valor unit. (R$)</span><span />
            </div>
            {items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_80px_130px_32px] items-center gap-2">
                <Input value={it.name} onChange={(e) => patch(idx, { name: e.target.value })} placeholder="Ex.: Switch 24 portas" />
                <Input type="number" min={1} value={it.quantity} onChange={(e) => patch(idx, { quantity: e.target.value })} />
                <Input inputMode="decimal" value={it.unit_price} onChange={(e) => patch(idx, { unit_price: e.target.value })} placeholder="0,00" />
                <Button
                  type="button" size="icon" variant="ghost" className="h-8 w-8" title="Remover item"
                  disabled={items.length === 1}
                  onClick={() => setItems((l) => l.filter((_, i) => i !== idx))}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => setItems((l) => [...l, emptyItem()])}>
              <Plus className="h-4 w-4" /> Adicionar item
            </Button>
          </div>

          <div className="space-y-1.5">
            <Label>Qual a funcionalidade do pedido de compra?</Label>
            <p className="text-xs text-muted-foreground">Qual dor do produto/serviço irá resolver? (opcional)</p>
            <Textarea value={functionality} onChange={(e) => setFunctionality(e.target.value)} rows={2} />
          </div>
          <div className="space-y-1.5">
            <Label>Justificativa</Label>
            <p className="text-xs text-muted-foreground">Qual o porquê deste pedido de compras? (opcional)</p>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </div>
          <div className="space-y-1.5">
            <Label>Riscos</Label>
            <p className="text-xs text-muted-foreground">A ausência deste item pode causar qual impacto na operação ou estrutura da empresa a curto e longo prazo? (opcional)</p>
            <Textarea value={risks} onChange={(e) => setRisks(e.target.value)} rows={2} />
          </div>

          <div className="space-y-2">
            <Label>Anexos e imagens</Label>
            <input
              ref={fileRef} type="file" multiple className="hidden"
              onChange={(e) => {
                const picked = Array.from(e.target.files ?? []);
                e.target.value = "";
                const ok = picked.filter((f) => {
                  try { validatePurchaseFiles([f]); return true; } catch (err) { toast.error((err as Error).message); return false; }
                });
                setFiles((l) => [...l, ...ok]);
              }}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => fileRef.current?.click()}>
                <Paperclip className="h-4 w-4" /> Anexar arquivos
              </Button>
              <span className="text-xs text-muted-foreground">Máx. {MAX_PURCHASE_FILE_MB}MB por arquivo</span>
              {files.map((f, i) => (
                <Badge key={i} variant="secondary" className="gap-1">
                  <span className="max-w-[160px] truncate">{f.name}</span>
                  <button type="button" onClick={() => setFiles((l) => l.filter((_, j) => j !== i))}><X className="h-3 w-3" /></button>
                </Badge>
              ))}
            </div>
          </div>

          <p className="text-sm text-muted-foreground">Total: <strong className="text-foreground">{brl(total)}</strong></p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={submit} disabled={!title.trim() || validItems.length === 0 || create.isPending}>
            {create.isPending ? "Enviando..." : "Enviar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RequestCard({ r, canDecide }: { r: PurchaseRequest; canDecide: boolean }) {
  const decide = useDecidePurchaseRequest();
  const remove = useDeletePurchaseRequest();
  const set = (status: PurchaseStatus) => decide.mutate({ id: r.id, status });

  return (
    <Card>
      <CardContent className="space-y-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-semibold leading-snug">{r.title}</p>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <Badge variant="secondary">{brl(r.total_amount)}</Badge>
            {r.category && (
              <Badge className={cn("text-white", r.category === "menor" ? "bg-emerald-600 hover:bg-emerald-600" : "bg-red-600 hover:bg-red-600")}>
                {r.category === "menor" ? "Menor" : "Maior"}
              </Badge>
            )}
          </div>
        </div>
        {r.supplier && <p className="text-xs text-muted-foreground">{r.supplier}</p>}
        <ul className="space-y-0.5 text-xs text-muted-foreground">
          {r.items.map((it, i) => (
            <li key={i} className="flex justify-between gap-2">
              <span className="truncate">{it.quantity}× {it.name}</span>
              <span className="shrink-0">{brl(it.quantity * it.unit_price)}</span>
            </li>
          ))}
        </ul>
        {[["Funcionalidade", r.functionality], ["Justificativa", r.description], ["Riscos", r.risks]].map(
          ([label, text]) =>
            text && (
              <p key={label} className="text-xs text-muted-foreground">
                <strong className="text-foreground">{label}:</strong> {text}
              </p>
            ),
        )}
        {r.attachments.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {r.attachments.map((a) => (
              <a key={a.path} href={getKanbanFileUrl(a.path)} target="_blank" rel="noreferrer" title={a.name}>
                {isImageMime(a.mime) ? (
                  <img src={getKanbanFileUrl(a.path)} alt={a.name} loading="lazy" className="h-12 w-12 rounded border object-cover" />
                ) : (
                  <Badge variant="outline" className="gap-1"><Paperclip className="h-3 w-3" /><span className="max-w-[110px] truncate">{a.name}</span></Badge>
                )}
              </a>
            ))}
          </div>
        )}
        {r.decided_at && r.status !== "pending" && (
          <div className="rounded border bg-muted/40 p-2 text-[11px] leading-relaxed text-muted-foreground">
            <p>
              <strong className="text-foreground">{r.status === "approved" ? "Aceito" : "Recusado"}</strong>
              {r.decided_via === "email" ? " por e-mail" : r.decided_via === "sistema" ? " no sistema" : ""} em{" "}
              {new Date(r.decided_at).toLocaleString("pt-BR")}
            </p>
            {r.decided_email && <p>E-mail: {r.decided_email}</p>}
            {r.decided_ip && <p>IP da máquina: {r.decided_ip}</p>}
            {r.decided_device && <p>Dispositivo: {r.decided_device}</p>}
            {r.status === "rejected" && r.decision_note && <p>Motivo: {r.decision_note}</p>}
          </div>
        )}
        <p className="text-[11px] text-muted-foreground">{new Date(r.created_at).toLocaleDateString("pt-BR")}</p>
        {canDecide && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {r.status === "pending" ? (
              <>
                <Button size="sm" className="h-7 gap-1" onClick={() => set("approved")} disabled={decide.isPending}>
                  <Check className="h-3.5 w-3.5" /> Aprovar
                </Button>
                <Button size="sm" variant="outline" className="h-7 gap-1" onClick={() => set("rejected")} disabled={decide.isPending}>
                  <X className="h-3.5 w-3.5" /> Recusar
                </Button>
              </>
            ) : (
              <Button size="sm" variant="outline" className="h-7 gap-1" onClick={() => set("pending")} disabled={decide.isPending}>
                <Undo2 className="h-3.5 w-3.5" /> Voltar p/ solicitações
              </Button>
            )}
            <Button
              size="icon"
              variant="ghost"
              className="ml-auto h-7 w-7 text-destructive"
              title="Excluir"
              onClick={() => window.confirm("Excluir este pedido?") && remove.mutate(r.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// Menu Pedidos > Compras: pedidos de compra do setor de TI em formato kanban.
export default function Compras() {
  const { isAdmin, isGestor } = useUserRole();
  const { user } = useAuth();
  const canDecide = isAdmin || isGestor;
  const canRequest = canRequestPurchase(user?.email);
  const { data: requests = [], isLoading } = usePurchaseRequests();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<PurchaseCategory | null>(null);
  const openDialog = (c: PurchaseCategory | null, url?: string) => {
    if (url) window.open(url, "_blank", "noopener,noreferrer");
    setCategory(c);
    setOpen(true);
  };

  return (
    <div className="space-y-6 w-full max-w-none">
      <PageHeader
        title="Compras"
        description="Pedidos de compra do setor de TI"
        icon={<ShoppingCart className="h-5 w-5" />}
        actions={
          canRequest ? (
          <>
            <Button className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => openDialog("menor", PEDIDOS_MENORES_URL)}>Pedidos Menores</Button>
            <Button className="gap-1.5 bg-red-600 text-white hover:bg-red-700" onClick={() => openDialog("maior", PEDIDOS_MAIORES_URL)}>Pedidos Maiores</Button>
            <Button onClick={() => openDialog(null)} className="gap-1.5">
            <Plus className="h-4 w-4" /> Nova solicitação
            </Button>
          </>
          ) : undefined
        }
      />

      <MonthlyComparison requests={requests} />

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {COLUMNS.map((col) => {
            const items = requests.filter((r) => r.status === col.status);
            const sum = items.reduce((a, r) => a + r.total_amount, 0);
            return (
              <div key={col.status} className={cn("rounded-lg border border-t-4 bg-muted/30 p-3", col.tone)}>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold">{col.title} <span className="text-muted-foreground">({items.length})</span></h2>
                  <span className="text-xs font-medium text-muted-foreground">{brl(sum)}</span>
                </div>
                <div className="space-y-2">
                  {items.map((r) => <RequestCard key={r.id} r={r} canDecide={canDecide} />)}
                  {items.length === 0 && <p className="py-6 text-center text-xs text-muted-foreground">Nenhum pedido</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {canRequest && <NewRequestDialog open={open} onOpenChange={setOpen} category={category} />}
    </div>
  );
}
