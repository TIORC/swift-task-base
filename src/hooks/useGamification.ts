import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { AVATAR_IMAGES } from "@/lib/gamification-avatars";

// ============================================================================
// FONTE ÚNICA DE VERDADE
// ----------------------------------------------------------------------------
// Todo o cálculo de XP, tarefas concluídas e medalhas vem da função
// `public.gamification_stats()` no banco. Nenhum componente recalcula nada:
// ranking, perfil (sidebar), Meu Progresso e Medalhas leem o MESMO cache.
//
// Regras (configuráveis em public.xp_settings):
//  - 1 XP por tarefa/chamado concluído (primeira conclusão apenas)
//  - 50 XP por automação concluída (primeira conclusão apenas)
//  - 1 XP por tarefa interna de automação concluída (via xp_ledger)
//  - Bônus de conclusão por complexidade (via xp_ledger)
//  - XP semente por tempo de casa (public.xp_seeds)
//  - 1 medalha a cada 30 tarefas/chamados no mês + 1 por automação no mês
// ============================================================================

// Níveis de XP (inalterados). Só o nome exibido muda conforme o mascote.
export const LEVELS = [
  { level: 1, name: "Ferro", minXp: 0 },
  { level: 2, name: "Bronze", minXp: 500 },
  { level: 3, name: "Prata", minXp: 1500 },
  { level: 4, name: "Ouro", minXp: 3000 },
  { level: 5, name: "Platina", minXp: 5000 },
  { level: 6, name: "Diamante", minXp: 8000 },
  { level: 7, name: "Mestre", minXp: 12000 },
  { level: 8, name: "Desafiante", minXp: 15000 },
];

// Título de cada nível (mesma ordem de LEVELS), por mascote. Mascote vem de AVATAR_IMAGES (campo alt).
export const MASCOT_TITULOS: Record<string, string[]> = {
  Corvo: ["Filhote Misterioso", "Corvo Aprendiz", "Explorador", "Astuto", "Guardião", "Veterano", "Arcano", "Lendário"],
  Mamute: ["Filhote Glacial", "Mamute Aprendiz", "Explorador das Geleiras", "Colosso", "Guardião Ancestral", "Titã Glacial", "Senhor das Montanhas", "Colosso Lendário"],
  Fantasma: ["Espírito Perdido", "Fantasminha", "Assombração", "Espectro", "Guardião Espiritual", "Fantasma Sombrio", "Espírito Arcano", "Espectro Lendário"],
  Lince: ["Filhote Selvagem", "Lince Aprendiz", "Rastreador", "Caçador Ágil", "Sentinela", "Predador Experiente", "Mestre da Caçada", "Lince Lendário"],
};

/** Nível atual do colaborador (XP inalterado) com o título do mascote. */
export function getLevel(xp: number, fullName: string) {
  const mascote = AVATAR_IMAGES[fullName]?.alt ?? null;
  const titulos = (mascote && MASCOT_TITULOS[mascote]) || null;
  const tituloDe = (i: number) => titulos?.[i] ?? LEVELS[i].name;

  let idx = 0;
  LEVELS.forEach((l, i) => {
    if (xp >= l.minXp) idx = i;
  });
  const current = LEVELS[idx];
  const next = LEVELS[idx + 1];
  const progressToNext = next
    ? ((xp - current.minXp) / (next.minXp - current.minXp)) * 100
    : 100;

  return {
    ...current,
    titulo: tituloDe(idx),
    mascote,
    xp,
    nextLevel: next ? { ...next, titulo: tituloDe(idx + 1) } : undefined,
    progressToNext,
    niveis: LEVELS.map((l, i) => ({ ...l, titulo: tituloDe(i) })),
  };
}

// Equipe TI exibida no Ranking XP (notas de tempo de casa apenas para exibição —
// o valor do XP semente vive em public.xp_seeds).
export const TI_TEAM: Record<string, { seedXp: number; note?: string }> = {
  "f7c4a624-0f8f-432d-b7c0-047b36817670": { seedXp: 3600, note: "6 anos TI" },
  "242acd59-00fb-478f-8d78-b25219798aa6": { seedXp: 1750, note: "2 anos TI" },
  "5bbd3dc1-985c-4ffd-a0c0-b4223faff98e": { seedXp: 0 },
  "2f71bd5e-c557-486e-aff8-0606cba4ebbb": { seedXp: 0 },
  "e74f0e91-1e77-40f8-945a-0e61cd889440": { seedXp: 0 },
};
export const TI_TEAM_IDS = Object.keys(TI_TEAM);

// Colaboradores removidos da gamificação (XP, contagens e medalhas não aparecem em lugar nenhum).
// Os dados e o histórico de tarefas continuam no banco; só a exibição é suprimida.
const GAMIFICATION_EXCLUDED_NAMES = ["sofia nardes"];

// Data de entrada na TI, por nome (minúsculo). O tempo de casa é calculado a partir daqui.
export const TI_START_DATES: Record<string, string> = {
  "gabriel anacleto": "2026-05-25",
  "welder silva santos": "2021-03-01",
  "jadson amaral": "2026-12-09",
};

/** Tempo decorrido desde uma data "YYYY-MM-DD", ex.: "6 meses e 6 dias TI". */
export function formatTenure(isoDate: string, now: Date = new Date()): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const start = new Date(y, m - 1, d);
  let months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  const anchorOf = (k: number) => new Date(start.getFullYear(), start.getMonth() + k, start.getDate());
  if (anchorOf(months) > now) months -= 1;
  const days = Math.floor((now.getTime() - anchorOf(months).getTime()) / 86_400_000);
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts: string[] = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? "ano" : "anos"}`);
  if (rest > 0) parts.push(`${rest} ${rest === 1 ? "mês" : "meses"}`);
  if (days > 0 || parts.length === 0) parts.push(`${days} ${days === 1 ? "dia" : "dias"}`);
  return `${parts.join(" e ")} TI`;
}

export const XP_PER_TASK = 1;
export const XP_PER_AUTOMATION = 50;
/** Concluir uma solicitação de alteração vale este % do XP de uma automação (espelha xp_settings.xp_change_pct). */
export const XP_CHANGE_PCT = 75;
export const XP_PER_CHANGE = (XP_PER_AUTOMATION * XP_CHANGE_PCT) / 100;
export const MEDAL_PER_TASKS = 30;
export const MEDAL_PER_AUTOMATION = 1;
export const MEDAL_ICON = "🏅";

// Mantido por compatibilidade com imports antigos.
export const MEDAL_DEFS: Record<string, { name: string; description: string; icon: string }> = {};

export const GAMIFICATION_QUERY_KEY = ["gamification-stats"] as const;

/** Invalida o cache único de gamificação (perfil, ranking, progresso, medalhas). */
export function invalidateGamification(qc: QueryClient) {
  qc.invalidateQueries({ queryKey: GAMIFICATION_QUERY_KEY });
}

export interface MonthlyMedal {
  key: string;
  label: string;
  year: number;
  month: number;
  tasksDone: number;
  autosDone: number;
  changesDone: number;
  taskMedals: number;
  autoMedals: number;
  total: number;
  xp: number;
}

export interface GamificationStat {
  user_id: string;
  full_name: string;
  avatar_url: string | null;
  tasks_done: number;
  chamados_done: number;
  automations_done: number;
  seed_xp: number;
  ledger_xp: number;
  total_xp: number;
  medals_month: number;
  medals_year: number;
  monthly: MonthlyMedal[];
}

function buildMonthly(raw: any): MonthlyMedal[] {
  const list = Array.isArray(raw) ? raw : [];
  return list
    .map((m: any) => {
      const [y, mo] = String(m.key).split("-").map(Number);
      const date = new Date(y, (mo || 1) - 1, 1);
      const tasksDone = Number(m.tasks) || 0;
      const autosDone = Number(m.autos) || 0;
      const changesDone = Number(m.changes) || 0;
      const taskMedals = Math.floor(tasksDone / MEDAL_PER_TASKS);
      const autoMedals = autosDone * MEDAL_PER_AUTOMATION;
      return {
        key: String(m.key),
        label: date.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }),
        year: y,
        month: mo,
        tasksDone,
        autosDone,
        changesDone,
        taskMedals,
        autoMedals,
        total: Number(m.medals) ?? taskMedals + autoMedals,
        // XP já calculado no banco: cada automação vale o XP definido pelo líder, dividido entre os responsáveis.
        xp: Number(m.xp) || 0,
      };
    })
    .sort((a, b) => (a.key < b.key ? 1 : -1));
}

/** Consulta única — todos os componentes de gamificação usam este cache. */
export function useGamificationStats() {
  return useQuery({
    queryKey: GAMIFICATION_QUERY_KEY,
    staleTime: 300_000,
    queryFn: async (): Promise<GamificationStat[]> => {
      const { data, error } = await (supabase as any).rpc("gamification_stats");
      if (error) throw error;
      return ((data as any[]) || [])
        .filter((r) => !GAMIFICATION_EXCLUDED_NAMES.includes(String(r.full_name || "").trim().toLowerCase()))
        .map((r) => ({
        user_id: r.user_id,
        full_name: r.full_name || "Sem nome",
        avatar_url: r.avatar_url || null,
        tasks_done: Number(r.tasks_done) || 0,
        chamados_done: Number(r.chamados_done) || 0,
        automations_done: Number(r.automations_done) || 0,
        seed_xp: Number(r.seed_xp) || 0,
        ledger_xp: Number(r.ledger_xp) || 0,
        total_xp: Number(r.total_xp) || 0,
        medals_month: Number(r.medals_month) || 0,
        medals_year: Number(r.medals_year) || 0,
        monthly: buildMonthly(r.medal_months),
      }));
    },
  });
}

export interface RankingEntry {
  user_id: string;
  full_name: string;
  avatar_url: string | null;
  total_xp: number;
  tasks_done: number;
  automations_done: number;
  seed_xp: number;
  level: ReturnType<typeof getLevel>;
  medals_year: number;
  medals_month: number;
}

export function useRanking() {
  const stats = useGamificationStats();
  const entries: RankingEntry[] = (stats.data || [])
    .filter((s) => TI_TEAM_IDS.includes(s.user_id))
    .map((s) => ({
      user_id: s.user_id,
      full_name: s.full_name,
      avatar_url: s.avatar_url,
      total_xp: s.total_xp,
      tasks_done: s.tasks_done,
      automations_done: s.automations_done,
      seed_xp: s.seed_xp,
      level: getLevel(s.total_xp, s.full_name),
      medals_year: s.medals_year,
      medals_month: s.medals_month,
    }))
    .sort((a, b) => b.total_xp - a.total_xp);

  return { ...stats, data: stats.data ? entries : undefined };
}

/** XP recente do usuário (apenas exibição da linha do tempo de pontuação). */
export function useRecentXp(userId: string | undefined) {
  return useQuery({
    queryKey: ["gamification-recent", userId],
    enabled: !!userId,
    staleTime: 30_000,
    queryFn: async () => {
      const [tasksRes, autosRes, ledgerRes] = await Promise.all([
        supabase
          .from("tasks")
          .select("title, updated_at")
          .eq("assigned_to", userId!)
          .eq("status", "done")
          .order("updated_at", { ascending: false })
          .limit(10),
        supabase
          .from("automations")
          .select("title, completed_at, updated_at")
          .eq("assigned_to", userId!)
          .eq("status", "completed")
          .order("updated_at", { ascending: false })
          .limit(10),
        (supabase as any)
          .from("xp_ledger")
          .select("reason, amount, created_at")
          .eq("user_id", userId!)
          .order("created_at", { ascending: false })
          .limit(10),
      ]);

      const isChamado = (t: string | null) => !!t && /^\s*\[Chamado\]/i.test(t);

      return [
        ...((tasksRes.data as any[]) || []).map((t) => ({
          ts: t.updated_at,
          label: `${isChamado(t.title) ? "Chamado" : "Tarefa"} concluído: ${t.title || ""}`.trim(),
          xp: XP_PER_TASK,
        })),
        ...((autosRes.data as any[]) || []).map((a) => ({
          ts: a.completed_at || a.updated_at,
          label: `Automação concluída: ${a.title || ""}`.trim(),
          xp: XP_PER_AUTOMATION,
        })),
        ...((ledgerRes.data as any[]) || []).map((l) => ({
          ts: l.created_at,
          label: l.reason || "Ajuste de XP",
          xp: l.amount,
        })),
      ]
        .sort((a, b) => +new Date(b.ts) - +new Date(a.ts))
        .slice(0, 10);
    },
  });
}

export function useMyGamification() {
  const { user } = useAuth();
  const stats = useGamificationStats();
  const { data: recent = [] } = useRecentXp(user?.id);

  const mine = (stats.data || []).find((s) => s.user_id === user?.id);
  if (!mine) return { ...stats, data: undefined };

  const now = new Date();
  const curY = now.getFullYear();
  const curM = now.getMonth() + 1;
  const currentMonth = mine.monthly.find((m) => m.year === curY && m.month === curM);
  const changesDone = mine.monthly.reduce((sum, m) => sum + m.changesDone, 0);

  return {
    ...stats,
    data: {
      totalXp: mine.total_xp,
      seedXp: mine.seed_xp,
      ledgerXp: mine.ledger_xp,
      tasksDone: mine.tasks_done,
      tasksOnlyDone: mine.tasks_done - mine.chamados_done,
      chamadosDone: mine.chamados_done,
      autosDone: mine.automations_done,
      changesDone,
      level: getLevel(mine.total_xp, mine.full_name),
      monthly: mine.monthly,
      medalsYear: mine.medals_year,
      medalsMonth: mine.medals_month,
      currentMonth,
      recent,
    },
  };
}

/** Compatibilidade: as medalhas são derivadas do banco, nada a gravar. */
export async function checkAndAwardMedals(_userId: string) {
  return [];
}

/** Hook utilitário para invalidar a gamificação após concluir algo. */
export function useInvalidateGamification() {
  const qc = useQueryClient();
  return () => invalidateGamification(qc);
}
