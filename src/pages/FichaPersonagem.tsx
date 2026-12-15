import { useNavigate, useParams } from "react-router-dom";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Bot, CheckCircle2, Loader2, Medal, Scroll, Shield, Sword, Trophy, X, Zap } from "lucide-react";
import {
  useGamificationStats, useRecentXp, getLevel, LEVELS, MEDAL_ICON, MEDAL_PER_TASKS, TI_TEAM, TI_TEAM_IDS,
  TI_START_DATES, formatTenure,
} from "@/hooks/useGamification";
import { AVATAR_IMAGES } from "@/lib/gamification-avatars";
import { LevelIcon, LISTA_NIVEIS, ITEM_NIVEL } from "@/components/LevelIcon";
import { motion } from "framer-motion";
import { ConquistasRpg, type GuildaProgresso } from "@/components/ficha/ConquistasRpg";
import { RegistrarAjudaDialog } from "@/components/ficha/RegistrarAjudaDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { AtributosAvaliacao, type EvalResultRow, type NotaAvaliador } from "@/components/ficha/AtributosAvaliacao";
import { useAuth } from "@/hooks/useAuth";
import { useUserRole } from "@/hooks/useUserRole";

// Tela cheia (sem o menu lateral): o botão "Fechar" volta ao ranking.
const FichaPersonagem = () => {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const { data: stats, isLoading } = useGamificationStats();
  const { data: recent = [] } = useRecentXp(userId);
  // Níveis da trilha já conquistados (histórico gravado pelo banco; não some se a contagem cair).
  const { data: trilhaDesbloqueados = [] } = useQuery({
    queryKey: ["automation-trail", userId],
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: async (): Promise<number[]> => {
      const { data, error } = await (supabase as any)
        .from("automation_trail_unlocks").select("level").eq("user_id", userId!);
      if (error) throw error;
      return ((data ?? []) as { level: number }[]).map((r) => Number(r.level));
    },
  });
  // Níveis da trilha do Guardião do Suporte já conquistados (mesmo modelo da trilha de Automação).
  const { data: suporteDesbloqueados = [] } = useQuery({
    queryKey: ["support-trail", userId],
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: async (): Promise<number[]> => {
      const { data, error } = await (supabase as any)
        .from("support_trail_unlocks").select("level").eq("user_id", userId!);
      if (error) throw error;
      return ((data ?? []) as { level: number }[]).map((r) => Number(r.level));
    },
  });
  // Progresso do Guardião da Guilda (contagens ao vivo, não o snapshot do ranking).
  const [ajudaAberta, setAjudaAberta] = useState(false);
  const { data: guilda = null } = useQuery({
    queryKey: ["guilda-progresso", userId],
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: async (): Promise<GuildaProgresso | null> => {
      const { data, error } = await (supabase as any).rpc("guild_guardian_progress", { _uid: userId! });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      if (!row) return null;
      return {
        pessoas_ajudadas: Number(row.pessoas_ajudadas) || 0,
        pendentes: Number(row.pendentes) || 0,
        aprovadas: Number(row.aprovadas) || 0,
        desbloqueada_em: row.desbloqueada_em ?? null,
      };
    },
  });
  // Médias consolidadas (eval_results): visíveis a todos os colaboradores logados.
  const { user } = useAuth();
  // Quem avaliou quem: só líderes e administradores (RLS de eval_scores também bloqueia o resto).
  const { roles } = useUserRole();
  const podeVerNotas = roles.includes("lider") || roles.includes("admin");
  const { data: notasAvaliadores = [] } = useQuery({
    queryKey: ["eval-scores-leader", userId],
    enabled: !!userId && podeVerNotas,
    staleTime: 60_000,
    queryFn: async (): Promise<NotaAvaliador[]> => {
      const { data, error } = await (supabase as any)
        .from("eval_scores")
        .select("cycle_id, evaluator_id, attribute, score")
        .eq("evaluated_id", userId!);
      if (error) throw error;
      const linhas = (data ?? []) as { cycle_id: string; evaluator_id: string; attribute: string; score: number }[];
      const ids = [...new Set(linhas.map((l) => l.evaluator_id))];
      const nomes = new Map<string, string>();
      if (ids.length) {
        const { data: perfis, error: erroPerfis } = await (supabase as any)
          .from("profiles").select("id, full_name").in("id", ids);
        if (erroPerfis) throw erroPerfis;
        for (const p of (perfis ?? []) as { id: string; full_name: string | null }[]) {
          nomes.set(p.id, p.full_name || "Sem nome");
        }
      }
      return linhas.map((l) => ({
        cycle_id: l.cycle_id,
        evaluator_id: l.evaluator_id,
        evaluator_name: nomes.get(l.evaluator_id) ?? "Sem nome",
        attribute: l.attribute,
        score: Number(l.score),
      }));
    },
  });
  const { data: avaliacoes = [] } = useQuery({
    queryKey: ["eval-results", userId],
    enabled: !!userId,
    staleTime: 60_000,
    queryFn: async (): Promise<EvalResultRow[]> => {
      const { data, error } = await (supabase as any)
        .from("eval_results")
        .select("cycle_id, attribute, valid_count, score100, eval_cycles(title, ends_on)")
        .eq("evaluated_id", userId!);
      if (error) throw error;
      return (data ?? []) as EvalResultRow[];
    },
  });
  // Ciclo de avaliação em andamento (se houver), para mostrar prazo enquanto os atributos não fecharam.
  const { data: cicloAberto = null } = useQuery({
    queryKey: ["eval-cycle-open"],
    staleTime: 60_000,
    queryFn: async (): Promise<{ title: string; ends_on: string } | null> => {
      const { data, error } = await (supabase as any)
        .from("eval_cycles").select("title, ends_on").eq("status", "open").maybeSingle();
      if (error) throw error;
      return (data as { title: string; ends_on: string } | null) ?? null;
    },
  });
  const voltar = () => navigate("/ranking");

  const shell = (children: React.ReactNode) => (
    <div className="dark fixed inset-0 z-50 overflow-y-auto bg-background text-foreground">
      <div className="w-full space-y-6 p-6">
        <div className="flex items-center justify-between">
          <Button variant="outline" size="sm" onClick={voltar}><ArrowLeft className="h-4 w-4 mr-1.5" />Voltar ao ranking</Button>
          <Button variant="ghost" size="icon" onClick={voltar} aria-label="Fechar ficha"><X className="h-5 w-5" /></Button>
        </div>
        {children}
      </div>
    </div>
  );

  if (isLoading) {
    return shell(<div className="flex items-center justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>);
  }

  const p = (stats ?? []).find((s) => s.user_id === userId && TI_TEAM_IDS.includes(s.user_id));

  if (!p) {
    return shell(<Card className="shadow-card border-amber-500/20 bg-slate-950 text-slate-100"><CardContent className="p-0"><EmptyState icon={Trophy} title="Ficha não encontrada" /></CardContent></Card>);
  }

  const level = getLevel(p.total_xp, p.full_name);
  const img = AVATAR_IMAGES[p.full_name];
  const initials = p.full_name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
  const startIso = TI_START_DATES[p.full_name.trim().toLowerCase()];
  const tenure = startIso ? formatTenure(startIso) : TI_TEAM[p.user_id]?.note;
  const tarefas = p.tasks_done - p.chamados_done;
  const xpBase = p.total_xp - p.seed_xp - p.ledger_xp;

  const atributos = [
    { label: "Tarefas", value: tarefas, icon: CheckCircle2, color: "text-emerald-500" },
    { label: "Chamados", value: p.chamados_done, icon: Zap, color: "text-amber-500" },
    { label: "Automações", value: p.automations_done, icon: Bot, color: "text-indigo-500" },
    { label: "Medalhas no mês", value: `${MEDAL_ICON} ${p.medals_month}`, icon: Medal, color: "text-amber-600" },
    { label: "Medalhas no ano", value: `${MEDAL_ICON} ${p.medals_year}`, icon: Trophy, color: "text-primary" },
  ];

  return shell(
    <>
      <PageHeader
        title="Ficha do personagem"
        description={p.full_name}
        icon={<Scroll className="h-5 w-5" />}
      />

      {/* Cabeçalho da ficha: retrato, nome, classe (nível) e XP */}
      <Card className="shadow-card border-amber-500/20 bg-slate-950 text-slate-100">
        <CardContent className="py-6 px-6 flex flex-col sm:flex-row items-center gap-6">
          {img ? (
            <img src={img.src} alt={img.alt} className="h-[160px] w-[160px] shrink-0 object-contain [image-rendering:pixelated]" />
          ) : (
            <Avatar className="h-32 w-32 shrink-0">
              <AvatarFallback className="bg-primary/10 text-primary text-3xl font-semibold">{initials}</AvatarFallback>
            </Avatar>
          )}
          <div className="flex-1 min-w-0 w-full space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-2xl font-bold text-foreground">{p.full_name}</h2>
              <Badge variant="outline" className="inline-flex items-center gap-1.5"><LevelIcon level={level.level} size={16} />{level.titulo}</Badge>
              {tenure && <span className="text-xs text-muted-foreground">({tenure})</span>}
            </div>
            <p className="text-sm text-muted-foreground">Nível {level.level}{level.nextLevel ? ` · próximo: ${level.nextLevel.titulo} (${level.nextLevel.minXp} XP)` : " · nível máximo"}</p>
            <div className="flex items-center gap-3">
              <Progress value={level.progressToNext} className="h-2.5 flex-1" />
              <span className="text-sm font-semibold tabular-nums">{p.total_xp} XP</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Atributos */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-5">
        {atributos.map((a) => (
          <Card key={a.label} className="shadow-card">
            <CardContent className="py-4 px-4 flex flex-col items-center text-center gap-1">
              <a.icon className={`h-6 w-6 ${a.color}`} />
              <p className="text-2xl font-bold tabular-nums">{a.value}</p>
              <p className="text-[11px] text-muted-foreground">{a.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Atributos: média consolidada da avaliação 360° (visível a todos); notas por avaliador só para líderes e admins */}
      <AtributosAvaliacao
        rows={avaliacoes}
        souEu={user?.id === userId}
        cicloAberto={cicloAberto}
        notas={podeVerNotas ? notasAvaliadores : undefined}
      />

      <div className="grid gap-4 md:grid-cols-2">
        {/* Origem do XP */}
        <Card className="shadow-card border-amber-500/20 bg-slate-950 text-slate-100">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2"><Sword className="h-4 w-4 text-primary" />Origem do XP</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Tarefas, chamados e automações</span><span className="font-semibold tabular-nums">{xpBase}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">XP inicial (tempo de TI)</span><span className="font-semibold tabular-nums">{p.seed_xp}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Ajustes manuais</span><span className="font-semibold tabular-nums">{p.ledger_xp}</span></div>
            <p className="text-[11px] text-muted-foreground pt-1">Tarefas valem 1 XP; automações valem o XP definido pelo líder.</p>
          </CardContent>
        </Card>

        {/* Progressão de níveis */}
        <Card className="shadow-card border-amber-500/20 bg-slate-950 text-slate-100">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2"><Shield className="h-4 w-4 text-primary" />Classes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            <motion.div variants={LISTA_NIVEIS} initial="hidden" animate="show" className="space-y-1.5">
              {level.niveis.map((l) => {
                const reached = p.total_xp >= l.minXp;
                return (
                  <motion.div key={l.level} variants={ITEM_NIVEL} className={`flex items-center gap-3 rounded-lg p-2 ${reached ? "bg-primary/5" : "opacity-50"}`}>
                    <LevelIcon level={l.level} size={26} />
                    <span className="flex-1 text-sm">{l.titulo}</span>
                    <span className="text-xs text-muted-foreground">{l.minXp} XP</span>
                    {reached && <Badge variant="outline" className="text-[10px] text-primary border-primary/20">✓</Badge>}
                  </motion.div>
                );
              })}
            </motion.div>
          </CardContent>
        </Card>
      </div>

      {/* Crônica: histórico mensal */}
      <Card className="shadow-card border-amber-500/20 bg-slate-950 text-slate-100">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2"><Scroll className="h-4 w-4 text-primary" />Crônica mensal</CardTitle>
        </CardHeader>
        <CardContent>
          {p.monthly.length === 0 ? (
            <EmptyState icon={Scroll} title="Sem conclusões registradas" />
          ) : (
            <div className="space-y-2">
              {p.monthly.map((m) => (
                <div key={m.key} className="flex items-center gap-3 rounded-xl border border-border/60 p-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium capitalize">{m.label}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {m.tasksDone} tarefas/chamados · {m.autosDone} automações · {m.xp} XP
                      {m.tasksDone > 0 && ` · ${MEDAL_PER_TASKS - (m.tasksDone % MEDAL_PER_TASKS)} para a próxima medalha`}
                    </p>
                  </div>
                  <Badge variant="outline" className="text-[10px] shrink-0">{m.total} {MEDAL_ICON}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ConquistasRpg
        p={p}
        desbloqueados={trilhaDesbloqueados}
        suporteDesbloqueados={suporteDesbloqueados}
        guilda={guilda}
        podeRegistrarAjuda={!!user && user.id === userId}
        onRegistrarAjuda={() => setAjudaAberta(true)}
        recent={recent}
      />
      {!!user && user.id === userId && (
        <RegistrarAjudaDialog open={ajudaAberta} onOpenChange={setAjudaAberta} userId={userId!} />
      )}
    </>,
  );
};

export default FichaPersonagem;
