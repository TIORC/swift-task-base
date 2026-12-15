import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, ClipboardCheck, Loader2, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { useMyGamification } from "@/hooks/useGamification";
import { ATRIBUTOS, ESCALA_AVALIACAO, MIN_MEDALHAS_PARA_AVALIAR } from "@/lib/atributos";

// Notas por colega: { [colegaId]: { [atributo]: "1".."5" } }. Só o que foi alterado nesta tela.
type Rascunhos = Record<string, Record<string, string>>;

// Avaliação dos colegas no ciclo aberto. O banco não devolve quem avaliou quem para o avaliado;
// esta tela só lê as notas que o próprio usuário enviou (RLS de eval_scores).
const Avaliacoes = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [rascunhos, setRascunhos] = useState<Rascunhos>({});
  const [enviando, setEnviando] = useState<string | null>(null);
  // Requisito: medalhas no ano (a mesma regra é checada no banco em eval_submit_scores).
  const { data: meu } = useMyGamification();
  const medalhas = meu?.medalsYear ?? 0;
  const podeAvaliar = medalhas >= MIN_MEDALHAS_PARA_AVALIAR;

  const { data, isLoading } = useQuery({
    queryKey: ["eval-open", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const sb = supabase as any;
      const { data: ciclo, error: cErr } = await sb
        .from("eval_cycles").select("id, title, ends_on").eq("status", "open").maybeSingle();
      if (cErr) throw cErr;
      if (!ciclo) return null;

      const { data: parts, error: pErr } = await sb
        .from("eval_cycle_participants").select("user_id").eq("cycle_id", ciclo.id);
      if (pErr) throw pErr;
      const ids: string[] = ((parts ?? []) as { user_id: string }[]).map((p) => p.user_id);

      const { data: perfis, error: prErr } = await sb.from("profiles").select("id, full_name").in("id", ids);
      if (prErr) throw prErr;

      const { data: minhas, error: sErr } = await sb
        .from("eval_scores").select("evaluated_id, attribute, score")
        .eq("cycle_id", ciclo.id).eq("evaluator_id", user!.id);
      if (sErr) throw sErr;

      const nomes = new Map<string, string>(
        ((perfis ?? []) as { id: string; full_name: string | null }[]).map((p) => [p.id, p.full_name || "Sem nome"]),
      );
      const colegas = ids
        .filter((id) => id !== user!.id)
        .map((id) => ({ id, nome: nomes.get(id) ?? "Sem nome" }))
        .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

      return {
        ciclo: ciclo as { id: string; title: string; ends_on: string },
        colegas,
        enviadas: (minhas ?? []) as { evaluated_id: string; attribute: string; score: number }[],
      };
    },
  });

  const valorAtual = (colegaId: string, attr: string) => {
    const digitado = rascunhos[colegaId]?.[attr];
    if (digitado !== undefined) return digitado;
    const enviada = data?.enviadas.find((e) => e.evaluated_id === colegaId && e.attribute === attr);
    return enviada ? String(enviada.score) : "";
  };

  const alterar = (colegaId: string, attr: string, valor: string) =>
    setRascunhos((prev) => ({ ...prev, [colegaId]: { ...prev[colegaId], [attr]: valor } }));

  const enviar = async (colegaId: string) => {
    if (!data) return;
    if (!podeAvaliar) {
      toast.error(`É preciso ter ${MIN_MEDALHAS_PARA_AVALIAR} medalhas no ano para avaliar colegas`);
      return;
    }
    const scores: Record<string, string> = {};
    for (const a of ATRIBUTOS) {
      const v = valorAtual(colegaId, a.key);
      if (!v) {
        toast.error("Preencha a nota de todos os atributos");
        return;
      }
      scores[a.key] = v;
    }
    setEnviando(colegaId);
    const { error } = await (supabase as any).rpc("eval_submit_scores", {
      _cycle: data.ciclo.id,
      _evaluated: colegaId,
      _scores: scores,
    });
    setEnviando(null);
    if (error) {
      toast.error(error.message || "Não foi possível enviar a avaliação");
      return;
    }
    toast.success("Avaliação enviada");
    setRascunhos((prev) => {
      const { [colegaId]: _removido, ...resto } = prev;
      return resto;
    });
    qc.invalidateQueries({ queryKey: ["eval-open", user?.id] });
  };

  if (isLoading) {
    return <div className="flex items-center justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <Button asChild variant="outline" size="sm">
        <Link to={user ? `/ranking/${user.id}` : "/ranking"}><ArrowLeft className="h-4 w-4 mr-1.5" />Voltar à ficha</Link>
      </Button>

      <PageHeader
        title="Avaliação de atributos"
        description="Avalie seus colegas de 1 a 5 em cada atributo. Sua identidade não é revelada ao colaborador avaliado."
        icon={<ClipboardCheck className="h-5 w-5" />}
      />

      {!podeAvaliar && (
        <Card className="shadow-card border-amber-500/30">
          <CardContent className="flex items-center gap-3 py-4 text-sm">
            <Lock className="h-4 w-4 shrink-0 text-amber-500" />
            <p>
              Você tem <span className="font-semibold">{medalhas}</span> {medalhas === 1 ? "medalha" : "medalhas"} no ano.
              São necessárias <span className="font-semibold">{MIN_MEDALHAS_PARA_AVALIAR}</span> para avaliar colegas.
            </p>
          </CardContent>
        </Card>
      )}

      {!data ? (
        <Card className="shadow-card"><CardContent className="p-0"><EmptyState icon={ClipboardCheck} title="Nenhum ciclo de avaliação aberto" /></CardContent></Card>
      ) : (
        <>
          <Card className="shadow-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">{data.ciclo.title}</CardTitle>
              <p className="text-xs text-muted-foreground">
                Prazo: {new Date(`${data.ciclo.ends_on}T12:00:00`).toLocaleDateString("pt-BR")}. Você pode reenviar uma avaliação até o fechamento do ciclo.
              </p>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                {ESCALA_AVALIACAO.map((e) => (
                  <span key={e.nota} className="rounded border border-border/60 px-2 py-1">{e.nota} — {e.texto}</span>
                ))}
              </div>
            </CardContent>
          </Card>

          {data.colegas.length === 0 ? (
            <Card className="shadow-card"><CardContent className="p-0"><EmptyState icon={ClipboardCheck} title="Nenhum colega para avaliar neste ciclo" /></CardContent></Card>
          ) : (
            data.colegas.map((c) => {
              const completo = ATRIBUTOS.every((a) => valorAtual(c.id, a.key) !== "");
              const algumaEnviada = data.enviadas.some((e) => e.evaluated_id === c.id);
              return (
                <Card key={c.id} className="shadow-card">
                  <CardHeader className="pb-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle className="text-sm">{c.nome}</CardTitle>
                      <Badge variant="outline" className={algumaEnviada ? "border-emerald-500/50 text-emerald-600" : "text-muted-foreground"}>
                        {algumaEnviada ? "Já avaliado" : "Pendente"}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      {ATRIBUTOS.map((a) => (
                        <label key={a.key} className="space-y-1">
                          <span className="block text-sm font-medium">{a.nome}</span>
                          <span className="block text-[11px] text-muted-foreground">{a.descricao}</span>
                          <select
                            aria-label={`${a.nome} de ${c.nome}`}
                            className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
                            value={valorAtual(c.id, a.key)}
                            disabled={!podeAvaliar}
                            onChange={(e) => alterar(c.id, a.key, e.target.value)}
                          >
                            <option value="">Selecione</option>
                            {ESCALA_AVALIACAO.map((e) => (
                              <option key={e.nota} value={String(e.nota)}>{e.nota} — {e.texto}</option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      {!completo && <span className="flex items-center gap-1 text-[11px] text-muted-foreground"><Lock className="h-3 w-3" />Preencha os 8 atributos</span>}
                      <Button size="sm" onClick={() => enviar(c.id)} disabled={enviando === c.id || !podeAvaliar}>
                        {enviando === c.id ? "Enviando…" : algumaEnviada ? "Reenviar avaliação" : "Enviar avaliação"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </>
      )}
    </div>
  );
};

export default Avaliacoes;
