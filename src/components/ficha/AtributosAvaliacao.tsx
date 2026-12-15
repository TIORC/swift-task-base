import { Link } from "react-router-dom";
import { ClipboardCheck, Shield } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { ATRIBUTOS, MIN_AVALIACOES_VALIDAS } from "@/lib/atributos";
import { cn } from "@/lib/utils";

// Linha de eval_results (média consolidada de um atributo num ciclo fechado).
export interface EvalResultRow {
  cycle_id: string;
  attribute: string;
  valid_count: number;
  score100: number | null;
  eval_cycles: { title: string; ends_on: string } | null;
}

// Nota individual: quem avaliou quem. Só chega aqui para líderes e administradores.
export interface NotaAvaliador {
  cycle_id: string;
  evaluator_id: string;
  evaluator_name: string;
  attribute: string;
  score: number;
}

interface Props {
  rows: EvalResultRow[];
  souEu: boolean;
  // Ciclo em andamento (status 'open'), se houver. Mostrado enquanto os atributos ainda não fecharam.
  cicloAberto?: { title: string; ends_on: string } | null;
  // undefined = o usuário não é líder/admin (seção oculta). Array = notas do colaborador.
  notas?: NotaAvaliador[];
}

// Atributos da ficha. A média consolidada é visível a todos. As notas individuais
// (quem deu quanto) aparecem só se a prop `notas` for passada, ou seja, para líderes e admins.
export function AtributosAvaliacao({ rows, souEu, notas, cicloAberto }: Props) {
  // Ciclos fechados, do mais recente para o mais antigo.
  const ciclos = Array.from(
    new Map(rows.filter((r) => r.eval_cycles).map((r) => [r.cycle_id, r.eval_cycles!])).entries(),
  )
    .map(([id, c]) => ({ id, title: c.title, ends: c.ends_on }))
    .sort((a, b) => (a.ends < b.ends ? 1 : -1));
  const atual = ciclos[0];
  const anterior = ciclos[1];

  const valorDe = (cicloId: string | undefined, attr: string) =>
    rows.find((r) => r.cycle_id === cicloId && r.attribute === attr);

  // Notas do ciclo mais recente, agrupadas por avaliador (só quando a seção está liberada).
  const notasDoCiclo = notas && atual ? notas.filter((n) => n.cycle_id === atual.id) : [];
  const avaliadores = Array.from(new Map(notasDoCiclo.map((n) => [n.evaluator_id, n.evaluator_name])).entries());
  const notaDe = (evaluatorId: string, attr: string) =>
    notasDoCiclo.find((n) => n.evaluator_id === evaluatorId && n.attribute === attr)?.score;

  const disponiveis = atual
    ? ATRIBUTOS.map((a) => valorDe(atual.id, a.key)).filter((r): r is EvalResultRow => !!r && r.valid_count >= MIN_AVALIACOES_VALIDAS && r.score100 !== null)
    : [];
  const pontuacaoGeral = disponiveis.length
    ? Math.round(disponiveis.reduce((s, r) => s + (r.score100 ?? 0), 0) / disponiveis.length)
    : null;

  return (
    <Card className="shadow-card border-amber-500/20 bg-slate-950 text-slate-100">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm flex items-center gap-2"><Shield className="h-4 w-4 text-primary" />Atributos</CardTitle>
          {souEu && (
            <Button asChild variant="outline" size="sm">
              <Link to="/avaliacoes"><ClipboardCheck className="h-4 w-4 mr-1.5" />Avaliar colegas</Link>
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {!atual ? (
          cicloAberto ? (
            <div className="space-y-1">
              <p className="text-[10px] uppercase tracking-[0.2em] text-amber-400/80">Ciclo em andamento</p>
              <p className="text-sm font-semibold text-slate-100">{cicloAberto.title}</p>
              <p className="text-sm text-slate-400">
                Prazo: {new Date(`${cicloAberto.ends_on}T12:00:00`).toLocaleDateString("pt-BR")}. Os atributos aparecem aqui quando o ciclo fechar.
              </p>
            </div>
          ) : (
            <p className="text-sm text-slate-400">
              Nenhum ciclo de avaliação fechado ainda. Os atributos aparecem aqui depois do fechamento do ciclo.
            </p>
          )
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-amber-400/80">Ciclo mais recente</p>
                <p className="text-sm font-semibold text-slate-100">{atual.title}</p>
              </div>
              {pontuacaoGeral !== null && (
                <p className="text-sm text-slate-300">
                  Pontuação geral: <span className="font-bold text-amber-300 tabular-nums">{pontuacaoGeral}</span>
                  {disponiveis.length < ATRIBUTOS.length && (
                    <span className="text-xs text-slate-500"> ({disponiveis.length} de {ATRIBUTOS.length} atributos)</span>
                  )}
                </p>
              )}
            </div>

            <div className="space-y-3">
              {ATRIBUTOS.map((a) => {
                const r = valorDe(atual.id, a.key);
                const pronto = !!r && r.valid_count >= MIN_AVALIACOES_VALIDAS && r.score100 !== null;
                return (
                  <div key={a.key} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-medium text-slate-100">{a.nome}</p>
                      <p className="text-[11px] text-slate-500">{a.descricao}</p>
                    </div>
                    {pronto ? (
                      <div className="flex items-center gap-3">
                        <Progress value={r!.score100!} className="h-2 flex-1" />
                        <span className="w-10 text-right text-sm font-semibold tabular-nums text-amber-200">{r!.score100}</span>
                      </div>
                    ) : (
                      <p className={cn("text-[11px]", r ? "text-slate-500" : "text-slate-600")}>
                        Aguardando avaliações suficientes{r ? ` (${r.valid_count} de ${MIN_AVALIACOES_VALIDAS})` : ""}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {notas !== undefined && (
              <div className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Quem avaliou · visível só para líderes e administradores
                </p>
                {avaliadores.length === 0 ? (
                  <p className="text-[11px] text-slate-500">Nenhuma nota enviada neste ciclo.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-slate-500">
                          <th className="py-1 pr-3 font-medium">Avaliador</th>
                          {ATRIBUTOS.map((a) => (
                            <th key={a.key} className="py-1 pr-2 font-medium text-right">{a.nome}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {avaliadores.map(([evId, nome]) => (
                          <tr key={evId} className="border-t border-slate-800 text-slate-300">
                            <td className="py-1.5 pr-3">{nome}</td>
                            {ATRIBUTOS.map((a) => (
                              <td key={a.key} className="py-1.5 pr-2 text-right tabular-nums">{notaDe(evId, a.key) ?? "—"}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {anterior && (
              <div className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Evolução entre ciclos</p>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-slate-500">
                        <th className="py-1 pr-3 font-medium">Atributo</th>
                        <th className="py-1 pr-3 font-medium text-right">{anterior.title}</th>
                        <th className="py-1 pr-3 font-medium text-right">{atual.title}</th>
                        <th className="py-1 font-medium text-right">Variação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ATRIBUTOS.map((a) => {
                        const antes = valorDe(anterior.id, a.key)?.score100 ?? null;
                        const depois = valorDe(atual.id, a.key)?.score100 ?? null;
                        const delta = antes !== null && depois !== null ? depois - antes : null;
                        return (
                          <tr key={a.key} className="border-t border-slate-800 text-slate-300">
                            <td className="py-1.5 pr-3">{a.nome}</td>
                            <td className="py-1.5 pr-3 text-right tabular-nums">{antes ?? "—"}</td>
                            <td className="py-1.5 pr-3 text-right tabular-nums">{depois ?? "—"}</td>
                            <td className={cn("py-1.5 text-right tabular-nums",
                              delta === null ? "text-slate-600" : delta > 0 ? "text-emerald-400" : delta < 0 ? "text-rose-400" : "text-slate-400")}>
                              {delta === null ? "—" : delta > 0 ? `▲ +${delta}` : delta < 0 ? `▼ ${delta}` : "="}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
