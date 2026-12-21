import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceStrict, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Camera, Smartphone, Aperture, Mic, Lightbulb, Move3d, Plane, Radio, Podcast, Cable, Package, HardDrive, Gauge, ImagePlus, History, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useSocialAssignableProfiles } from "@/hooks/useTasks";
import { PageHeader } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

const sb = supabase as any;

/** Só estes usuários trocam a imagem dos equipamentos (espelha a policy do banco). */
const IMAGE_EDITOR_EMAILS = [
  "timaracas@orcoma.com.br",
  "daniel.silva@orcoma.com.br", "daniel@m7agencia.com.br",
  "patrick.leite@orcoma.com.br", "patrick@m7agencia.com.br",
  "silvia.vieira@orcoma.com.br", "silvia.vieira@m7agencia.com.br",
];

type Equipment = {
  id: string; code: string; name: string; category: string;
  brand: string | null; model: string | null; notes: string | null; image_url: string | null;
};
type Loan = { id: string; equipment_id: string; user_id: string; borrowed_at: string; returned_at: string | null; expected_return_at: string | null };

const CODE_PREFIXES: Record<string, string> = {
  "Celular": "CEL", "Câmera": "CAM", "Lente": "LEN", "Áudio": "AUD", "Iluminação": "ILU", "Tripé / Suporte": "TRP",
  "Estabilizador / Gimbal": "GIM", "Drone": "DRN", "Comunicação": "COM", "Podcast / Transmissão": "POD",
  "Cabos": "CAB", "Acessórios": "ACS", "Armazenamento": "MEM",
};
const NEW_CATEGORY = "__new__";

const CATEGORY_ICONS: Record<string, any> = {
  "Celular": Smartphone, "Câmera": Camera, "Lente": Aperture, "Áudio": Mic, "Iluminação": Lightbulb,
  "Tripé / Suporte": Move3d, "Estabilizador / Gimbal": Gauge, "Drone": Plane, "Comunicação": Radio,
  "Podcast / Transmissão": Podcast, "Cabos": Cable, "Acessórios": Package, "Armazenamento": HardDrive,
};

function useEquipmentData() {
  return useQuery({
    queryKey: ["sm-equipment"],
    queryFn: async () => {
      const [eq, loans] = await Promise.all([
        sb.from("sm_equipment").select("*").order("code"),
        sb.from("sm_equipment_loans").select("*").order("borrowed_at", { ascending: false }),
      ]);
      if (eq.error) throw eq.error;
      if (loans.error) throw loans.error;
      return { equipment: eq.data as Equipment[], loans: loans.data as Loan[] };
    },
  });
}

const dur = (from: string, to?: string | null) => formatDistanceStrict(new Date(from), to ? new Date(to) : new Date(), { locale: ptBR });

export default function SocialEquipamentos() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data, isLoading } = useEquipmentData();
  const { data: profiles } = useSocialAssignableProfiles();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [checkout, setCheckout] = useState<Equipment | null>(null);
  const [borrower, setBorrower] = useState<string>("");
  const [addOpen, setAddOpen] = useState(false);
  const [newForm, setNewForm] = useState({ name: "", category: "", customCategory: "", brand: "", model: "", notes: "" });
  const [saving, setSaving] = useState(false);
  const [newImage, setNewImage] = useState<File | null>(null);
  const newImagePreview = useMemo(() => (newImage ? URL.createObjectURL(newImage) : null), [newImage]);
  const [borrowedAt, setBorrowedAt] = useState("");
  const [returnAt, setReturnAt] = useState("");
  const [history, setHistory] = useState<Equipment | null>(null);
  const [uploadFor, setUploadFor] = useState<Equipment | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const toLocalInput = (d: Date) => format(d, "yyyy-MM-dd'T'HH:mm");
  const borrowerOptions = useMemo(() => {
    const list = (profiles ?? []).map((p: any) => ({ id: p.id as string, name: (p.full_name as string) || "Sem nome" }));
    if (user && !list.some((p) => p.id === user.id)) list.unshift({ id: user.id, name: `Eu (${user.email ?? "usuário atual"})` });
    return list;
  }, [profiles, user]);
  const canEditImages = IMAGE_EDITOR_EMAILS.includes((user?.email ?? "").trim().toLowerCase());
  const nameOf = (id: string) => borrowerOptions.find((p) => p.id === id)?.name ?? "Usuário";
  const openLoans = useMemo(() => {
    const m = new Map<string, Loan>();
    (data?.loans ?? []).forEach((l) => { if (!l.returned_at) m.set(l.equipment_id, l); });
    return m;
  }, [data]);
  const categories = useMemo(() => Array.from(new Set((data?.equipment ?? []).map((e) => e.category))), [data]);

  const filtered = (data?.equipment ?? []).filter((e) => {
    const inUse = openLoans.has(e.id);
    if (category !== "all" && e.category !== category) return false;
    if (status === "available" && inUse) return false;
    if (status === "inuse" && !inUse) return false;
    const q = search.trim().toLowerCase();
    return !q || [e.code, e.name, e.brand, e.model].some((v) => (v ?? "").toLowerCase().includes(q));
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["sm-equipment"] });
    qc.invalidateQueries({ queryKey: ["sm-equipment-my-open-loans"] });
  };

  const saveNew = async () => {
    const name = newForm.name.trim();
    const cat = (newForm.category === NEW_CATEGORY ? newForm.customCategory : newForm.category).trim();
    if (!name || !cat) return toast.error("Informe o nome e a categoria.");
    const prefix = CODE_PREFIXES[cat] ?? (cat.normalize("NFD").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "EQP");
    const used = (data?.equipment ?? []).filter((e) => e.code.startsWith(prefix + "-")).map((e) => parseInt(e.code.slice(prefix.length + 1), 10)).filter((n) => !isNaN(n));
    const code = `${prefix}-${String(Math.max(0, ...used) + 1).padStart(3, "0")}`;
    setSaving(true);
    let image_url: string | null = null;
    if (newImage) {
      const path = `${code}-${Date.now()}.${newImage.name.split(".").pop()}`;
      const up = await supabase.storage.from("equipment-images").upload(path, newImage, { upsert: true });
      if (up.error) { setSaving(false); return toast.error(up.error.message); }
      image_url = supabase.storage.from("equipment-images").getPublicUrl(path).data.publicUrl;
    }
    const { error } = await sb.from("sm_equipment").insert({
      code, name, category: cat, brand: newForm.brand.trim() || null, model: newForm.model.trim() || null, notes: newForm.notes.trim() || null, image_url,
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(`Equipamento ${code} cadastrado`);
    setAddOpen(false);
    setNewImage(null);
    setNewForm({ name: "", category: "", customCategory: "", brand: "", model: "", notes: "" });
    refresh();
  };

  const confirmCheckout = async () => {
    if (!checkout || !user) return;
    if (!borrower) return toast.error("Escolha quem vai usar.");
    if (!borrowedAt || !returnAt) return toast.error("Informe o horário de retirada e de devolução.");
    const from = new Date(borrowedAt), to = new Date(returnAt);
    if (to <= from) return toast.error("A devolução precisa ser depois da retirada.");
    const { error } = await sb.from("sm_equipment_loans").insert({
      equipment_id: checkout.id, user_id: borrower, borrowed_at: from.toISOString(), expected_return_at: to.toISOString(),
    });
    if (error) return toast.error(error.code === "23505" ? "Este equipamento já está em uso." : error.message);
    toast.success("Retirada registrada");
    setCheckout(null);
    refresh();
  };

  const giveBack = async (loan: Loan) => {
    const { error } = await sb.from("sm_equipment_loans").update({ returned_at: new Date().toISOString() }).eq("id", loan.id);
    if (error) return toast.error(error.message);
    toast.success("Devolução registrada");
    refresh();
  };

  const onFile = async (file?: File) => {
    const eq = uploadFor;
    setUploadFor(null);
    if (!file || !eq) return;
    if (!file.type.startsWith("image/")) return toast.error("Envie um arquivo de imagem.");
    const path = `${eq.code}-${Date.now()}.${file.name.split(".").pop()}`;
    const up = await supabase.storage.from("equipment-images").upload(path, file, { upsert: true });
    if (up.error) return toast.error(up.error.message);
    const url = supabase.storage.from("equipment-images").getPublicUrl(path).data.publicUrl;
    const { error } = await sb.from("sm_equipment").update({ image_url: url }).eq("id", eq.id);
    if (error) return toast.error(error.message);
    toast.success("Imagem atualizada");
    refresh();
  };

  const total = data?.equipment.length ?? 0;
  const inUseCount = openLoans.size;

  return (
    <div className="space-y-6">
      <PageHeader title="Equipamentos" description={`${total - inUseCount} disponíveis · ${inUseCount} em uso · ${total} no total`}
        actions={canEditImages ? <Button className="bg-green-600 text-white hover:bg-green-700" onClick={() => setAddOpen(true)}><Plus className="mr-1 h-4 w-4" /> Novo equipamento</Button> : undefined} />
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />

      <div className="flex flex-wrap gap-2">
        <Input placeholder="Buscar por código, nome, marca ou modelo" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-xs" />
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-52"><SelectValue placeholder="Categoria" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as categorias</SelectItem>
            {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="available">Disponíveis</SelectItem>
            <SelectItem value="inuse">Em uso</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? <p className="text-muted-foreground">Carregando...</p> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((e) => {
            const loan = openLoans.get(e.id);
            const Icon = CATEGORY_ICONS[e.category] ?? Package;
            return (
              <Card key={e.id} className="overflow-hidden">
                <div className={`group relative flex aspect-[4/3] w-full items-center justify-center ${e.image_url ? "bg-white" : "bg-muted"}`}>
                  {e.image_url ? <img src={e.image_url} alt={e.name} className="h-full w-full object-contain p-2" loading="lazy" /> : <Icon className="h-12 w-12 text-muted-foreground/60" />}
                  {canEditImages && <Button size="icon" variant="secondary" className="absolute right-2 top-2 h-7 w-7 opacity-0 transition group-hover:opacity-100" title="Trocar imagem"
                    onClick={() => { setUploadFor(e); setTimeout(() => fileRef.current?.click(), 0); }}>
                    <ImagePlus className="h-4 w-4" />
                  </Button>}
                </div>
                <CardContent className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">{e.code}</p>
                      <p className="font-medium leading-tight">{e.name}</p>
                    </div>
                    <Badge className={`shrink-0 border-transparent text-white ${loan ? "bg-red-600 hover:bg-red-600" : "bg-green-600 hover:bg-green-600"}`}>{loan ? "Em uso" : "Disponível"}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {e.category}{e.brand ? ` · ${e.brand}` : ""}{e.model ? ` · ${e.model}` : ""}
                  </p>
                  {loan && (
                    <p className="text-xs">
                      Com <strong>{nameOf(loan.user_id)}</strong> há {dur(loan.borrowed_at)}
                      <span className="text-muted-foreground"> (desde {format(new Date(loan.borrowed_at), "dd/MM HH:mm")})</span>
                    </p>
                  )}
                  {loan?.expected_return_at && (
                    <p className={`text-xs ${new Date(loan.expected_return_at) < new Date() ? "font-semibold text-red-500" : "text-muted-foreground"}`}>
                      Devolução prevista: {format(new Date(loan.expected_return_at), "dd/MM/yyyy HH:mm")}
                      {new Date(loan.expected_return_at) < new Date() ? " (atrasada)" : ""}
                    </p>
                  )}
                  <div className="flex gap-2 pt-1">
                    {loan
                      ? <Button size="sm" className="flex-1" variant="outline" onClick={() => giveBack(loan)}>Devolver</Button>
                      : <Button size="sm" className="flex-1 bg-green-600 text-white hover:bg-green-700" onClick={() => {
                        const now = new Date();
                        setBorrower(user?.id ?? ""); setBorrowedAt(toLocalInput(now));
                        setReturnAt(toLocalInput(new Date(now.getTime() + 3600_000))); setCheckout(e);
                      }}>Retirar</Button>}
                    <Button size="icon" variant="ghost" className="h-8 w-8" title="Histórico" onClick={() => setHistory(e)}><History className="h-4 w-4" /></Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {filtered.length === 0 && <p className="text-muted-foreground">Nenhum equipamento encontrado.</p>}
        </div>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="border-green-700/50 bg-black text-white">
          <DialogHeader><DialogTitle className="text-green-500">Novo equipamento</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Nome *</Label>
              <Input value={newForm.name} onChange={(e) => setNewForm({ ...newForm, name: e.target.value })} className="border-green-700/60 bg-black focus-visible:ring-green-600" />
            </div>
            <div className="space-y-1.5">
              <Label>Categoria *</Label>
              <Select value={newForm.category} onValueChange={(v) => setNewForm({ ...newForm, category: v })}>
                <SelectTrigger className="border-green-700/60 bg-black focus:ring-green-600"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {Array.from(new Set([...Object.keys(CODE_PREFIXES), ...categories])).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  <SelectItem value={NEW_CATEGORY}>+ Nova categoria...</SelectItem>
                </SelectContent>
              </Select>
              {newForm.category === NEW_CATEGORY && (
                <Input placeholder="Nome da nova categoria" value={newForm.customCategory} onChange={(e) => setNewForm({ ...newForm, customCategory: e.target.value })} className="border-green-700/60 bg-black focus-visible:ring-green-600" />
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Marca</Label>
                <Input value={newForm.brand} onChange={(e) => setNewForm({ ...newForm, brand: e.target.value })} className="border-green-700/60 bg-black focus-visible:ring-green-600" />
              </div>
              <div className="space-y-1.5">
                <Label>Modelo</Label>
                <Input value={newForm.model} onChange={(e) => setNewForm({ ...newForm, model: e.target.value })} className="border-green-700/60 bg-black focus-visible:ring-green-600" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Observações</Label>
              <Input value={newForm.notes} onChange={(e) => setNewForm({ ...newForm, notes: e.target.value })} className="border-green-700/60 bg-black focus-visible:ring-green-600" />
            </div>
            <div className="space-y-1.5">
              <Label>Imagem</Label>
              <label className="flex cursor-pointer items-center gap-3 rounded-md border border-dashed border-green-700/60 p-3 hover:bg-green-950/40">
                {newImagePreview
                  ? <img src={newImagePreview} alt="Prévia" className="h-16 w-16 rounded bg-white object-contain" />
                  : <ImagePlus className="h-6 w-6 text-green-500" />}
                <span className="text-sm text-white/80">{newImage ? newImage.name : "Clique para escolher uma imagem (opcional)"}</span>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f && !f.type.startsWith("image/")) toast.error("Envie um arquivo de imagem."); else setNewImage(f ?? null);
                  e.target.value = "";
                }} />
              </label>
              {newImage && <button type="button" className="text-xs text-red-400 hover:underline" onClick={() => setNewImage(null)}>Remover imagem</button>}
            </div>
            <p className="text-xs text-white/60">O código é gerado automaticamente.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" className="border-green-700/60 bg-transparent text-white hover:bg-green-950 hover:text-white" onClick={() => { setAddOpen(false); setNewImage(null); }}>Cancelar</Button>
            <Button className="bg-green-600 text-white hover:bg-green-700" disabled={saving} onClick={saveNew}>Cadastrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!checkout} onOpenChange={(o) => !o && setCheckout(null)}>
        <DialogContent className="border-green-700/50 bg-black text-white">
          <DialogHeader><DialogTitle className="text-green-500">Retirar {checkout?.name}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Quem vai usar</Label>
              <Select value={borrower} onValueChange={setBorrower}>
                <SelectTrigger className="border-green-700/60 bg-black focus:ring-green-600"><SelectValue placeholder="Selecione a pessoa" /></SelectTrigger>
                <SelectContent>
                  {borrowerOptions.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Retirada (data e hora)</Label>
                <Input type="datetime-local" value={borrowedAt} onChange={(e) => setBorrowedAt(e.target.value)} className="border-green-700/60 bg-black [color-scheme:dark] focus-visible:ring-green-600" />
              </div>
              <div className="space-y-1.5">
                <Label>Devolução prevista (data e hora)</Label>
                <Input type="datetime-local" value={returnAt} min={borrowedAt} onChange={(e) => setReturnAt(e.target.value)} className="border-green-700/60 bg-black [color-scheme:dark] focus-visible:ring-green-600" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="border-green-700/60 bg-transparent text-white hover:bg-green-950 hover:text-white" onClick={() => setCheckout(null)}>Cancelar</Button>
            <Button className="bg-green-600 text-white hover:bg-green-700" onClick={confirmCheckout}>Confirmar retirada</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!history} onOpenChange={(o) => !o && setHistory(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Histórico · {history?.name}</DialogTitle></DialogHeader>
          <div className="max-h-80 space-y-2 overflow-y-auto text-sm">
            {(data?.loans ?? []).filter((l) => l.equipment_id === history?.id).map((l) => (
              <div key={l.id} className="rounded border p-2">
                <p className="font-medium">{nameOf(l.user_id)}</p>
                <p className="text-xs text-muted-foreground">
                  {format(new Date(l.borrowed_at), "dd/MM/yyyy HH:mm")} → {l.returned_at ? format(new Date(l.returned_at), "dd/MM/yyyy HH:mm") : "em uso"} · {dur(l.borrowed_at, l.returned_at)}
                  {l.expected_return_at ? ` · previsto ${format(new Date(l.expected_return_at), "dd/MM/yyyy HH:mm")}` : ""}
                </p>
              </div>
            ))}
            {!(data?.loans ?? []).some((l) => l.equipment_id === history?.id) && <p className="text-muted-foreground">Sem retiradas registradas.</p>}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
