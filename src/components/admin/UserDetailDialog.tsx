import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Loader2, ArrowRightLeft } from "lucide-react";
import { toast } from "sonner";

export interface DetailUser {
  id: string;
  email: string;
  full_name: string;
  roles: string[];
}

export interface TransferTarget {
  id: string;
  label: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: DetailUser | null;
  roleLabels: Record<string, string>;
  sectorLabels: string[];
  allSectors: boolean;
  targets: TransferTarget[];
  onTransferred: () => void;
}

interface Assignment {
  kind: "task" | "kanban" | "automation";
  id: string;
  title: string;
  status: string;
}

const KIND_LABEL: Record<Assignment["kind"], string> = {
  task: "Tarefa",
  kanban: "Kanban",
  automation: "Automação",
};

// A RPC ainda não consta nos tipos gerados do Supabase; chamada tipada manualmente.
type RpcFn = (name: string, args: Record<string, unknown>) => Promise<{ data: any; error: { message: string } | null }>;
const rpc = (supabase as unknown as { rpc: RpcFn }).rpc.bind(supabase);

const KIND_ORDER: Assignment["kind"][] = ["task", "kanban", "automation"];

const keyOf = (a: { kind: string; id: string }) => `${a.kind}:${a.id}`;

export function UserDetailDialog({
  open, onOpenChange, user, roleLabels, sectorLabels, allSectors, targets, onTransferred,
}: Props) {
  const [tab, setTab] = useState("detalhes");
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loadingAssign, setLoadingAssign] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [targetId, setTargetId] = useState("");
  const [transferring, setTransferring] = useState(false);
  const [includeClosed, setIncludeClosed] = useState(false);

  const otherTargets = useMemo(
    () => targets.filter((t) => t.id !== user?.id),
    [targets, user?.id],
  );

  const loadAssignments = useCallback(async (userId: string, withClosed: boolean) => {
    setLoadingAssign(true);
    try {
      const { data, error } = await rpc("admin_list_user_assignments", {
        _user_id: userId,
        _include_closed: withClosed,
      });
      if (error) throw new Error(error.message);
      const rows = (data ?? []) as Assignment[];
      rows.sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
      setAssignments(rows);
      setSelected(new Set());
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoadingAssign(false);
    }
  }, []);

  useEffect(() => {
    if (open && user) {
      setTab("detalhes");
      setTargetId("");
      setIncludeClosed(false);
      loadAssignments(user.id, false);
    }
  }, [open, user, loadAssignments]);

  const countOf = (kind: Assignment["kind"]) => assignments.filter((a) => a.kind === kind).length;

  if (!user) return null;

  const initials = user.full_name
    ? user.full_name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()
    : user.email?.slice(0, 2).toUpperCase() || "?";

  const toggle = (a: Assignment) => {
    setSelected((prev) => {
      const next = new Set(prev);
      const k = keyOf(a);
      if (next.has(k)) next.delete(k); else next.add(k);
      return next;
    });
  };

  const handleTransfer = async () => {
    if (!targetId) { toast.error("Selecione o colaborador de destino"); return; }
    const items = assignments
      .filter((a) => selected.has(keyOf(a)))
      .map((a) => ({ kind: a.kind, id: a.id }));
    if (items.length === 0) { toast.error("Selecione ao menos um item"); return; }

    setTransferring(true);
    try {
      const { data, error } = await rpc("admin_transfer_assignments", {
        _from: user.id,
        _to: targetId,
        _items: items,
      });
      if (error) throw new Error(error.message);
      toast.success(`${data} item(ns) transferido(s)`);
      await loadAssignments(user.id, includeClosed);
      onTransferred();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setTransferring(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[98vw] w-[98vw] h-[94vh] max-h-[94vh] flex flex-col overflow-hidden">
        <DialogHeader>
          <div className="flex items-center gap-4">
            <Avatar className="h-14 w-14 shrink-0">
              <AvatarFallback className="bg-primary/10 text-primary text-lg font-semibold">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <DialogTitle className="truncate">{user.full_name || user.email}</DialogTitle>
              <DialogDescription className="truncate">{user.email}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <Tabs value={tab} onValueChange={setTab} className="flex-1 min-h-0 flex flex-col">
          <TabsList>
            <TabsTrigger value="detalhes">Detalhes</TabsTrigger>
            <TabsTrigger value="transferencia">Transferência</TabsTrigger>
          </TabsList>

          <TabsContent value="detalhes" className="space-y-4 pt-4 overflow-y-auto">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-lg border border-border p-4">
                <p className="text-xs text-muted-foreground mb-1">Nome</p>
                <p className="text-sm font-medium text-foreground">{user.full_name || "—"}</p>
              </div>
              <div className="rounded-lg border border-border p-4">
                <p className="text-xs text-muted-foreground mb-1">Email</p>
                <p className="text-sm font-medium text-foreground break-all">{user.email}</p>
              </div>
              <div className="rounded-lg border border-border p-4">
                <p className="text-xs text-muted-foreground mb-1">Setor</p>
                <div className="flex flex-wrap gap-1.5">
                  {allSectors ? (
                    <Badge className="text-[10px] bg-primary/10 text-primary border-primary/20">Todos os setores</Badge>
                  ) : sectorLabels.length > 0 ? (
                    sectorLabels.map((s) => (
                      <Badge key={s} variant="outline" className="text-[10px]">{s}</Badge>
                    ))
                  ) : (
                    <Badge className="text-[10px] bg-amber-500/10 text-amber-500 border-amber-500/20">
                      Setor não definido
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            <div className="rounded-lg border border-border p-4">
              <p className="text-xs text-muted-foreground mb-2">Papel</p>
              <div className="flex flex-wrap gap-1.5">
                {user.roles.length > 0 ? user.roles.map((r) => (
                  <Badge key={r} variant="outline" className="text-[10px]">{roleLabels[r] || r}</Badge>
                )) : (
                  <span className="text-sm text-muted-foreground">Sem papel</span>
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="transferencia" className="space-y-4 pt-4 flex-1 min-h-0 flex flex-col data-[state=inactive]:hidden">
            <p className="text-sm text-muted-foreground">
              Transfere tarefas, itens do Kanban e automações deste colaborador para outro, de forma total ou parcial.
            </p>

            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
              <span>Tarefas: {countOf("task")}</span>
              <span>· Kanban: {countOf("kanban")}</span>
              <span>· Automações: {countOf("automation")}</span>
              <label className="ml-auto flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={includeClosed}
                  onCheckedChange={(v) => {
                    const next = v === true;
                    setIncludeClosed(next);
                    loadAssignments(user.id, next);
                  }}
                />
                Mostrar concluídos e descartados
              </label>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
              <div className="flex-1">
                <Select value={targetId} onValueChange={setTargetId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Transferir para..." />
                  </SelectTrigger>
                  <SelectContent>
                    {otherTargets.map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={assignments.length === 0}
                onClick={() => setSelected(new Set(assignments.map(keyOf)))}
              >
                Selecionar todas
              </Button>
              <Button variant="outline" size="sm" disabled={selected.size === 0} onClick={() => setSelected(new Set())}>
                Tirar seleção
              </Button>
              <Button
                size="sm"
                className="gap-2"
                disabled={transferring || selected.size === 0 || !targetId}
                onClick={handleTransfer}
              >
                {transferring ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRightLeft className="h-4 w-4" />}
                Transferir ({selected.size})
              </Button>
            </div>

            {loadingAssign ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : assignments.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                Nenhum item em aberto atribuído a este colaborador.
              </p>
            ) : (
              <div className="scrollbar-azul flex-1 min-h-0 rounded-lg border border-border divide-y divide-border overflow-y-auto">
                {assignments.map((a) => {
                  const k = keyOf(a);
                  return (
                    <label key={k} className="flex items-center gap-3 p-3 cursor-pointer hover:bg-muted/40">
                      <Checkbox checked={selected.has(k)} onCheckedChange={() => toggle(a)} />
                      <span className="flex-1 min-w-0 text-sm text-foreground truncate">{a.title || "Sem título"}</span>
                      <Badge variant="outline" className="text-[10px] shrink-0">{KIND_LABEL[a.kind]}</Badge>
                      <Badge variant="outline" className="text-[10px] shrink-0">{a.status}</Badge>
                    </label>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
