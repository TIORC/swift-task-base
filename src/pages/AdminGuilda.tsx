import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Scroll, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

// Revisão das ajudas do Guardião da Guilda. Só administradores chegam aqui (RoleGate em App.tsx)
// e o banco também só devolve os registros a admins (RLS).

type Status = "pendente" | "aprovado" | "rejeitado";
type Filtro = "todos" | Status;

interface RegistroAjuda {
  id: string;
  helper_id: string;
  helped_id: string;
  description: string;
  department: string | null;
  help_date: string;
  status: Status;
  created_at: string;
  reviewed_at: string | null;
  helper: { full_name: string | null } | null;
  helped: { full_name: string | null } | null;
}

const FILTROS: { value: Filtro; label: string }[] = [
  { value: "pendente", label: "Pendentes" },
  { value: "aprovado", label: "Aprovadas" },
  { value: "rejeitado", label: "Rejeitadas" },
  { value: "todos", label: "Todas" },
];

const STATUS_BADGE: Record<Status, { label: string; className: string }> = {
  pendente: { label: "Pendente", className: "border-amber-500/50 text-amber-300" },
  aprovado: { label: "Aprovado", className: "border-emerald-500/50 text-emerald-300" },
  rejeitado: { label: "Rejeitado", className: "border-rose-500/50 text-rose-300" },
};

export default function AdminGuilda() {
  const queryClient = useQueryClient();
  const [filtro, setFiltro] = useState<Filtro>("pendente");
  const [revisando, setRevisando] = useState<string | null>(null);

  const { data: registros = [], isLoading } = useQuery({
    queryKey: ["guilda-admin", filtro],
    staleTime: 30_000,
    queryFn: async (): Promise<RegistroAjuda[]> => {
      let q = (supabase as any)
        .from("guild_help_records")
        .select(
          "id, helper_id, helped_id, description, department, help_date, status, created_at, reviewed_at, " +
          "helper:profiles!helper_id(full_name), helped:profiles!helped_id(full_name)",
        )
        .order("created_at", { ascending: false })
        .limit(500);
      if (filtro !== "todos") q = q.eq("status", filtro);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as RegistroAjuda[];
    },
  });

  const revisar = async (id: string, status: "aprovado" | "rejeitado") => {
    setRevisando(id);
    try {
      const { error } = await (supabase as any).rpc("guild_help_review", {
        _id: id,
        _status: status,
        _note: null,
      });
      if (error) throw error;
      toast.success(status === "aprovado" ? "Ajuda aprovada." : "Ajuda rejeitada.");
      await queryClient.invalidateQueries({ queryKey: ["guilda-admin"] });
      await queryClient.invalidateQueries({ queryKey: ["guilda-progresso"] });
    } catch (e: any) {
      toast.error(e?.message || "Não foi possível concluir a revisão.");
    } finally {
      setRevisando(null);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl">
      <PageHeader
        title="Guardião da Guilda"
        description="Aprovação e histórico das ajudas registradas pelos colaboradores"
        icon={<Scroll className="h-5 w-5" />}
      />

      <div className="flex flex-wrap gap-2">
        {FILTROS.map((f) => (
          <Button
            key={f.value}
            size="sm"
            variant={filtro === f.value ? "default" : "outline"}
            onClick={() => setFiltro(f.value)}
          >
            {f.label}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : registros.length === 0 ? (
        <EmptyState icon={Scroll} title="Nenhuma ajuda nesta lista" description="Quando colaboradores registrarem ajudas, elas aparecem aqui." />
      ) : (
        <div className="space-y-3">
          {registros.map((r) => {
            const badge = STATUS_BADGE[r.status];
            const pendente = r.status === "pendente";
            return (
              <Card key={r.id} className="shadow-card">
                <CardContent className="py-4 px-5 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 justify-between">
                    <p className="text-sm">
                      <span className="font-semibold">{r.helper?.full_name || "Sem nome"}</span>
                      <span className="text-muted-foreground"> ajudou </span>
                      <span className="font-semibold">{r.helped?.full_name || "Sem nome"}</span>
                    </p>
                    <Badge variant="outline" className={cn("text-[10px]", badge.className)}>{badge.label}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">{r.description}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      Atendimento: {new Date(`${r.help_date}T12:00:00`).toLocaleDateString("pt-BR")}
                      {" · "}Registrado em {new Date(r.created_at).toLocaleDateString("pt-BR")}
                      {r.department ? ` · Departamento: ${r.department}` : ""}
                      {r.reviewed_at ? ` · Revisado em ${new Date(r.reviewed_at).toLocaleDateString("pt-BR")}` : ""}
                    </p>
                    {pendente && (
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" disabled={revisando === r.id} onClick={() => revisar(r.id, "rejeitado")} className="gap-1">
                          <X className="h-3.5 w-3.5" /> Rejeitar
                        </Button>
                        <Button size="sm" disabled={revisando === r.id} onClick={() => revisar(r.id, "aprovado")} className="gap-1">
                          {revisando === r.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                          Aprovar
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
