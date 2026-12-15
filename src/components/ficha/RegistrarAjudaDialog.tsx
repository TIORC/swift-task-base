import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Loader2 } from "lucide-react";

// Formulário "Registrar Ajuda" da conquista Guardião da Guilda.
// O ajudante é quem está logado (o banco usa auth.uid()); o registro nasce pendente
// e só conta depois da aprovação de um administrador.

const DESCRICAO_MIN = 10;
const DESCRICAO_MAX = 500;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Usuário dono da ficha (quem está registrando a ajuda). Usado para atualizar o progresso.
  userId: string;
}

export function RegistrarAjudaDialog({ open, onOpenChange, userId }: Props) {
  const queryClient = useQueryClient();
  const [ajudado, setAjudado] = useState("");
  const [descricao, setDescricao] = useState("");
  const [departamento, setDepartamento] = useState("");
  const [enviando, setEnviando] = useState(false);

  // Lista de colaboradores (a própria pessoa fica de fora). A tabela profiles é legível por todos.
  const { data: colaboradores = [] } = useQuery({
    queryKey: ["guilda-colaboradores"],
    enabled: open,
    staleTime: 300_000,
    queryFn: async (): Promise<{ id: string; full_name: string }[]> => {
      const { data, error } = await (supabase as any)
        .from("profiles").select("id, full_name").order("full_name", { ascending: true });
      if (error) throw error;
      return ((data ?? []) as { id: string; full_name: string | null }[])
        .filter((p) => p.id !== userId)
        .map((p) => ({ id: p.id, full_name: p.full_name || "Sem nome" }));
    },
  });

  const dataAtendimento = new Date().toLocaleDateString("pt-BR");
  const tamanhoDescricao = descricao.trim().length;
  const valido = !!ajudado && tamanhoDescricao >= DESCRICAO_MIN && tamanhoDescricao <= DESCRICAO_MAX;

  const limpar = () => {
    setAjudado("");
    setDescricao("");
    setDepartamento("");
  };

  const enviar = async () => {
    if (!valido || enviando) return;
    setEnviando(true);
    try {
      const { error } = await (supabase as any).rpc("guild_help_register", {
        _helped: ajudado,
        _description: descricao.trim(),
        _department: departamento.trim() || null,
      });
      if (error) throw error;
      toast.success("Ajuda registrada. Ela conta depois da aprovação de um administrador.");
      await queryClient.invalidateQueries({ queryKey: ["guilda-progresso", userId] });
      limpar();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e?.message || "Não foi possível registrar a ajuda.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!enviando) onOpenChange(v); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Registrar ajuda</DialogTitle>
          <DialogDescription>
            Conte uma ajuda que você prestou a um colega. Ela vai para aprovação antes de contar para a conquista.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Colaborador que recebeu a ajuda</Label>
            <Select value={ajudado} onValueChange={setAjudado}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione um colaborador" />
              </SelectTrigger>
              <SelectContent>
                {colaboradores.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.full_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ajuda-descricao">Descrição da ajuda</Label>
            <Textarea
              id="ajuda-descricao"
              value={descricao}
              maxLength={DESCRICAO_MAX}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex.: ajudei a resolver um erro de integração no sistema X"
              rows={4}
            />
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {tamanhoDescricao}/{DESCRICAO_MAX} · mínimo {DESCRICAO_MIN} caracteres
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ajuda-departamento">Departamento (opcional)</Label>
              <Input
                id="ajuda-departamento"
                value={departamento}
                maxLength={80}
                onChange={(e) => setDepartamento(e.target.value)}
                placeholder="Ex.: Financeiro"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Data do atendimento</Label>
              <Input value={dataAtendimento} readOnly disabled />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={enviando}>
            Cancelar
          </Button>
          <Button onClick={enviar} disabled={!valido || enviando}>
            {enviando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Registrar ajuda
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
