import { useState, type ElementType } from "react";
import {
  ChevronDown, Castle, Cpu, Crown, Flame, Gem, Headset, Lock, Monitor, Network, Plus, Scroll, Server, Shield, ShieldCheck,
  Sparkles, Sprout, Star, Sun, Swords, Sword, Trophy, Wand, Wrench, Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { GamificationStat } from "@/hooks/useGamification";
import { cn } from "@/lib/utils";
import { GuardiaoEmblema } from "@/components/ficha/GuardiaoEmblema";

// ============================================================================
// Seção "Últimas conquistas" da ficha, em estilo de jogo de RPG.
// Só muda a apresentação: os requisitos e o XP vêm das mesmas regras do banco.
// ============================================================================

type Raridade = "comum" | "incomum" | "rara" | "epica" | "lendaria";

// Paleta por raridade. "lendaria" recebe a animação de brilho (classe rpg-lendaria).
const RARIDADE: Record<Raridade, { rotulo: string; borda: string; texto: string; faixa: string; brilho: string }> = {
  comum: { rotulo: "Comum", borda: "border-slate-500/60", texto: "text-slate-300", faixa: "bg-slate-500/20 text-slate-300", brilho: "" },
  incomum: { rotulo: "Incomum", borda: "border-emerald-500/60", texto: "text-emerald-400", faixa: "bg-emerald-500/20 text-emerald-300", brilho: "shadow-[0_0_18px_-6px_rgba(16,185,129,0.6)]" },
  rara: { rotulo: "Rara", borda: "border-sky-500/70", texto: "text-sky-400", faixa: "bg-sky-500/20 text-sky-300", brilho: "shadow-[0_0_18px_-6px_rgba(14,165,233,0.7)]" },
  epica: { rotulo: "Épica", borda: "border-purple-500/70", texto: "text-purple-400", faixa: "bg-purple-500/20 text-purple-300", brilho: "shadow-[0_0_20px_-6px_rgba(168,85,247,0.75)]" },
  lendaria: { rotulo: "Lendária", borda: "border-amber-400/80", texto: "text-amber-300", faixa: "bg-amber-400/20 text-amber-200", brilho: "rpg-lendaria" },
};

// Trilha "Mestre da Automação". Níveis e recompensas espelham a migration
// 20261216150000_trilha_automacao_mestre.sql, que é quem concede o XP (uma vez por nível).
const TRILHA: { nivel: number; titulo: string; requisito: number; xp: number; raridade: Raridade; icon: ElementType }[] = [
  { nivel: 1, titulo: "Novato em Automações", requisito: 5, xp: 25, raridade: "comum", icon: Sprout },
  { nivel: 2, titulo: "Aspirante em Automações", requisito: 10, xp: 50, raridade: "incomum", icon: Wand },
  { nivel: 3, titulo: "Especialista em Automações", requisito: 40, xp: 100, raridade: "rara", icon: Gem },
  { nivel: 4, titulo: "Mestre da Automação", requisito: 100, xp: 250, raridade: "lendaria", icon: Crown },
];

// Conquistas desbloqueáveis. Requisitos inalterados. "Guardião da Guilda" tem cartão próprio (abaixo).
const CONQUISTAS: {
  nome: string; descricao: string; xp: number; icon: ElementType; raridade: Raridade;
  progresso: (p: GamificationStat) => { atual: number | null; meta: number };
}[] = [
  { nome: "Primeiro Sangue", descricao: "Concluir o primeiro chamado.", xp: 20, icon: Sword, raridade: "comum", progresso: (p) => ({ atual: p.chamados_done, meta: 1 }) },
  { nome: "Lenda dos 100", descricao: "Concluir 100 tarefas.", xp: 150, icon: Trophy, raridade: "epica", progresso: (p) => ({ atual: p.tasks_done, meta: 100 }) },
];

// Guardião da Guilda: 20 pessoas ajudadas, contadas só com registros aprovados.
const GUILDA_META = 20;
const GUILDA_XP = 80;

// Progresso vindo de guild_guardian_progress(). Só as pessoas aprovadas contam para o desbloqueio.
export interface GuildaProgresso {
  pessoas_ajudadas: number;
  pendentes: number;
  aprovadas: number;
  desbloqueada_em: string | null;
}

// Animações discretas. Respeitam "reduzir movimento" do sistema.
const ESTILOS = `
@keyframes rpg-entrar { from { opacity: 0; transform: translateY(8px) scale(0.98); } to { opacity: 1; transform: none; } }
@keyframes rpg-brilho { 0%, 100% { box-shadow: 0 0 0 0 rgba(251,191,36,0); } 50% { box-shadow: 0 0 22px 2px rgba(251,191,36,0.35); } }
@keyframes rpg-reflexo { from { background-position: -200% 0; } to { background-position: 200% 0; } }
@keyframes rpg-pulsar { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.06); } }
.rpg-entrar { animation: rpg-entrar 0.45s ease-out both; }
.rpg-lendaria { animation: rpg-brilho 2.4s ease-in-out infinite; }
.rpg-lendaria::after {
  content: ""; position: absolute; inset: 0; pointer-events: none; border-radius: inherit;
  background: linear-gradient(110deg, transparent 35%, rgba(255,255,255,0.16) 50%, transparent 65%);
  background-size: 200% 100%; animation: rpg-reflexo 3s linear infinite;
}
.rpg-proximo { animation: rpg-pulsar 2s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .rpg-entrar, .rpg-lendaria, .rpg-lendaria::after, .rpg-proximo { animation: none; }
}
`;

function TrilhaAutomacao({ contagem, desbloqueados }: { contagem: number; desbloqueados: number[] }) {
  const [aberta, setAberta] = useState(false);
  // Conquistado = registrado no banco OU já atingido pela contagem atual (a contagem é a fonte da verdade
  // para o que está atingido; a tabela guarda o histórico e pode estar atrasada).
  const conquistadoDe = (n: (typeof TRILHA)[number]) => desbloqueados.includes(n.nivel) || contagem >= n.requisito;
  const atual = TRILHA.filter(conquistadoDe).pop();
  // O próximo marco vem da contagem atual (não só da tabela de níveis), para a barra nunca passar de 100%.
  const proximo = TRILHA.find((n) => n.requisito > contagem);
  const anterior = TRILHA.filter((n) => n.requisito <= contagem).pop()?.requisito ?? 0;
  const progresso = proximo ? Math.min(100, Math.max(0, ((contagem - anterior) / (proximo.requisito - anterior)) * 100)) : 100;

  const estadoDe = (n: (typeof TRILHA)[number]) =>
    conquistadoDe(n) ? "conquistado" : n === proximo ? "andamento" : "bloqueado";

  return (
    <div className="space-y-4 rounded-xl border border-amber-500/30 bg-gradient-to-b from-slate-900 to-slate-950 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-amber-400/80">Trilha</p>
          <p className="text-base font-semibold text-amber-200">{atual ? atual.titulo : "Sem título ainda"}</p>
          <p className="text-xs text-slate-400">
            Trilha Mestre da Automação · {contagem} automações concluídas
          </p>
        </div>

        {/* Nós da trilha: conquistados, em andamento (pulsa) e bloqueados (cinza) */}
        <div className="flex flex-wrap items-center gap-1.5">
          {TRILHA.map((n, i) => {
            const e = estadoDe(n);
            const r = RARIDADE[n.raridade];
            const Icon = n.icon;
            return (
              <div key={n.nivel} className="flex items-center gap-1.5">
                <div
                  title={`${n.titulo} · ${n.requisito} automações`}
                  className={cn(
                    "relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-lg border-2 bg-slate-950",
                    e === "conquistado" && cn(r.borda, r.texto, r.brilho),
                    e === "andamento" && cn("border-dashed border-amber-300/80 text-amber-300 rpg-proximo"),
                    e === "bloqueado" && "border-slate-700 text-slate-600 grayscale",
                  )}
                >
                  {e === "bloqueado" ? <Lock className="h-4 w-4" /> : <Icon className="h-5 w-5" />}
                </div>
                {i < TRILHA.length - 1 && (
                  <div className={cn("h-0.5 w-5 rounded", e === "conquistado" ? "bg-amber-400/70" : "bg-slate-700")} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <Progress value={progresso} className="h-2 flex-1" />
          <span className="text-[11px] tabular-nums text-slate-400">
            {proximo ? `${Math.min(contagem, proximo.requisito)}/${proximo.requisito}` : "Nível máximo"}
          </span>
        </div>
        {proximo && (
          <p className="text-xs text-slate-400">
            Próximo título: <span className="font-medium text-amber-200">{proximo.titulo}</span> · +{proximo.xp} XP
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={() => setAberta((v) => !v)}
        aria-expanded={aberta}
        className="flex w-full items-center justify-between rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 transition-colors hover:border-amber-400/50 hover:text-amber-200"
      >
        Níveis, requisitos e recompensas
        <ChevronDown className={cn("h-4 w-4 transition-transform", aberta && "rotate-180")} />
      </button>

      {aberta && (
        <div className="grid gap-2 md:grid-cols-2">
          {TRILHA.map((n) => {
            const e = estadoDe(n);
            const r = RARIDADE[n.raridade];
            const Icon = n.icon;
            return (
              <div key={n.nivel} className={cn("flex items-center gap-3 rounded-lg border bg-slate-950 p-3", e === "bloqueado" ? "border-slate-800 opacity-60" : r.borda)}>
                <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border", e === "bloqueado" ? "border-slate-700 text-slate-600" : cn(r.borda, r.texto))}>
                  {e === "bloqueado" ? <Lock className="h-4 w-4" /> : <Icon className="h-5 w-5" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-100">{n.titulo}</p>
                  <p className="text-[11px] text-slate-400">{n.requisito} automações · +{n.xp} XP</p>
                </div>
                <span className={cn("rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wider", r.faixa)}>{r.rotulo}</span>
                <Badge variant="outline" className={cn("shrink-0 text-[10px]", e === "conquistado" ? "border-emerald-500/50 text-emerald-300" : "border-slate-600 text-slate-400")}>
                  {e === "conquistado" ? "Conquistado" : e === "andamento" ? "Em andamento" : "Bloqueado"}
                </Badge>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CartaoConquista({ nome, descricao, xp, icon: Icon, raridade, atual, meta, index }: {
  nome: string; descricao: string; xp: number; icon: ElementType; raridade: Raridade;
  atual: number | null; meta: number; index: number;
}) {
  const r = RARIDADE[raridade];
  const desbloqueada = atual !== null && atual >= meta;
  return (
    <div
      className={cn("rpg-entrar relative overflow-hidden rounded-xl border-2 bg-slate-900/80 p-4", r.borda, r.brilho, !desbloqueada && "opacity-90")}
      style={{ animationDelay: `${index * 90}ms` }}
    >
      <div className="flex items-start gap-3">
        <div className={cn("flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border-2 bg-slate-950", r.borda, r.texto)}>
          <Icon className="h-7 w-7" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-slate-100">{nome}</p>
            <span className={cn("rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wider", r.faixa)}>{r.rotulo}</span>
          </div>
          <p className="text-xs text-slate-400">{descricao}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className={cn("text-sm font-bold tabular-nums", desbloqueada ? "text-emerald-400" : "text-slate-400")}>+{xp} XP</p>
          <p className="text-[10px] text-slate-500">{desbloqueada ? "recebido" : "disponível"}</p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <Badge variant="outline" className={cn("shrink-0 text-[10px]", desbloqueada ? "border-emerald-500/50 text-emerald-300" : "border-slate-600 text-slate-400")}>
          {desbloqueada ? "Desbloqueada" : "Bloqueada"}
        </Badge>
        {atual !== null ? (
          <>
            <Progress value={Math.min(100, (atual / meta) * 100)} className="h-1.5 flex-1" />
            <span className="text-[11px] tabular-nums text-slate-400">{Math.min(atual, meta)}/{meta}</span>
          </>
        ) : (
          <span className="text-[11px] text-slate-500">Progresso indisponível</span>
        )}
      </div>
    </div>
  );
}

// Trilha "Guardião do Suporte": 15 níveis, contagem de chamados concluídos (cumulativa).
// Níveis e XP espelham a migration 20261216160000_trilha_guardiao_suporte.sql.
// Categorias: iniciante (1-4), experiente (5-8), épica (9-12), lendária (13-15).
const SUPORTE_MAXIMO = 50000;
const SUPORTE_NIVEIS: { nivel: number; titulo: string; requisito: number; xp: number; raridade: Raridade; icon: ElementType }[] = [
  { nivel: 1, titulo: "Aprendiz do Suporte", requisito: 10, xp: 20, raridade: "incomum", icon: Headset },
  { nivel: 2, titulo: "Atendente de Suporte", requisito: 50, xp: 30, raridade: "incomum", icon: Wrench },
  { nivel: 3, titulo: "Atendente de Elite", requisito: 150, xp: 50, raridade: "incomum", icon: Monitor },
  { nivel: 4, titulo: "Técnico Experiente", requisito: 300, xp: 75, raridade: "incomum", icon: Cpu },
  { nivel: 5, titulo: "Especialista em Suporte", requisito: 500, xp: 100, raridade: "rara", icon: Server },
  { nivel: 6, titulo: "Mestre do Help Desk", requisito: 1000, xp: 150, raridade: "rara", icon: Swords },
  { nivel: 7, titulo: "Guardião da Tecnologia", requisito: 2000, xp: 200, raridade: "rara", icon: Shield },
  { nivel: 8, titulo: "Protetor dos Sistemas", requisito: 3500, xp: 250, raridade: "rara", icon: ShieldCheck },
  { nivel: 9, titulo: "Veterano do Suporte", requisito: 5000, xp: 300, raridade: "epica", icon: Castle },
  { nivel: 10, titulo: "Comandante do Help Desk", requisito: 7500, xp: 400, raridade: "epica", icon: Flame },
  { nivel: 11, titulo: "Lenda do Atendimento", requisito: 10000, xp: 500, raridade: "epica", icon: Star },
  { nivel: 12, titulo: "Guardião Supremo", requisito: 15000, xp: 600, raridade: "epica", icon: Crown },
  { nivel: 13, titulo: "Mestre da Infraestrutura", requisito: 20000, xp: 750, raridade: "lendaria", icon: Network },
  { nivel: 14, titulo: "Herói da Tecnologia", requisito: 35000, xp: 1000, raridade: "lendaria", icon: Sun },
  { nivel: 15, titulo: "Lenda Suprema do Suporte", requisito: 50000, xp: 2000, raridade: "lendaria", icon: Sparkles },
];

function TrilhaSuporte({ chamados, desbloqueados }: { chamados: number; desbloqueados: number[] }) {
  const atual = SUPORTE_NIVEIS.filter((n) => desbloqueados.includes(n.nivel)).pop();
  // Próximo objetivo pela contagem atual; a barra fica entre o nível anterior e o próximo.
  const proximo = SUPORTE_NIVEIS.find((n) => n.requisito > chamados);
  const anterior = SUPORTE_NIVEIS.filter((n) => n.requisito <= chamados).pop()?.requisito ?? 0;
  const progresso = proximo ? Math.min(100, Math.max(0, ((chamados - anterior) / (proximo.requisito - anterior)) * 100)) : 100;
  const maximoAlcancado = desbloqueados.includes(15);

  const estadoDe = (n: (typeof SUPORTE_NIVEIS)[number]) =>
    desbloqueados.includes(n.nivel) ? "conquistado" : n === proximo ? "andamento" : "bloqueado";

  return (
    <div className="space-y-4 rounded-xl border border-amber-500/30 bg-gradient-to-b from-slate-900 to-slate-950 p-4">
      <div>
        <p className="text-[10px] uppercase tracking-[0.2em] text-amber-400/80">Trilha</p>
        <p className="text-base font-semibold text-amber-200">Guardião do Suporte</p>
        <p className="text-xs text-slate-400">
          Título atual: <span className="text-slate-200">{atual ? atual.titulo : "nenhum ainda"}</span> · {chamados} chamados concluídos
        </p>
      </div>

      {maximoAlcancado ? (
        <div className={cn("rounded-lg border border-amber-400/70 bg-gradient-to-r from-amber-400/15 to-purple-500/15 p-3 text-center", RARIDADE.lendaria.brilho)}>
          <p className="text-[10px] uppercase tracking-[0.25em] text-amber-300">Conquista máxima</p>
          <p className="text-sm font-semibold text-amber-100">Lenda Suprema do Suporte · {SUPORTE_MAXIMO.toLocaleString("pt-BR")} chamados</p>
        </div>
      ) : (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Progress value={progresso} className="h-2 flex-1" />
            <span className="text-[11px] tabular-nums text-slate-400">
              {proximo ? `${Math.min(chamados, proximo.requisito).toLocaleString("pt-BR")}/${proximo.requisito.toLocaleString("pt-BR")}` : "Nível máximo"}
            </span>
          </div>
          {proximo && (
            <p className="text-xs text-slate-400">
              Próximo título: <span className="font-medium text-amber-200">{proximo.titulo}</span> · faltam{" "}
              {(proximo.requisito - chamados).toLocaleString("pt-BR")} chamados · +{proximo.xp} XP
            </p>
          )}
        </div>
      )}

      {/* 15 emblemas: conquistados em cor, próximo pulsando, bloqueados em cinza */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {SUPORTE_NIVEIS.map((n) => {
          const e = estadoDe(n);
          const r = RARIDADE[n.raridade];
          const Icon = n.icon;
          return (
            <div
              key={n.nivel}
              title={`${n.titulo} · ${n.requisito.toLocaleString("pt-BR")} chamados`}
              className={cn(
                "relative flex flex-col items-center gap-1 overflow-hidden rounded-lg border-2 bg-slate-950 p-2 text-center",
                e === "conquistado" && cn(r.borda, r.brilho),
                e === "andamento" && "rpg-proximo border-dashed border-amber-300/80",
                e === "bloqueado" && "border-slate-800 grayscale opacity-60",
              )}
            >
              <div className={cn("flex h-10 w-10 items-center justify-center rounded-md border", e === "conquistado" ? cn(r.borda, r.texto) : "border-slate-700 text-slate-600")}>
                {e === "bloqueado" ? <Lock className="h-4 w-4" /> : <Icon className="h-5 w-5" />}
              </div>
              <p className="text-[10px] font-semibold leading-tight text-slate-200">{n.titulo}</p>
              <p className="text-[9px] text-slate-500 tabular-nums">{n.requisito.toLocaleString("pt-BR")} · +{n.xp} XP</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CartaoGuardiao({ guilda, podeRegistrar, onRegistrar }: {
  guilda: GuildaProgresso | null;
  podeRegistrar: boolean;
  onRegistrar: () => void;
}) {
  const r = RARIDADE.epica;
  const pessoas = guilda?.pessoas_ajudadas ?? 0;
  const desbloqueada = pessoas >= GUILDA_META || !!guilda?.desbloqueada_em;
  const pct = Math.min(100, Math.round((pessoas / GUILDA_META) * 100));
  const faltam = Math.max(0, GUILDA_META - pessoas);

  return (
    <div className={cn("rpg-entrar relative overflow-hidden rounded-xl border-2 bg-slate-900/80 p-4", r.borda, r.brilho, !desbloqueada && "opacity-90")}>
      <div className="flex items-start gap-3">
        <div className={cn("h-14 w-14 shrink-0 rounded-lg border-2 bg-slate-950 p-1.5", desbloqueada ? "border-amber-400/80" : "border-slate-600 grayscale")}>
          <GuardiaoEmblema />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-slate-100">Guardião da Guilda</p>
            <span className={cn("rounded px-1.5 py-0.5 text-[10px] uppercase tracking-wider", r.faixa)}>{r.rotulo}</span>
          </div>
          <p className="text-xs text-slate-400">Ajudar {GUILDA_META} colaboradores diferentes.</p>
        </div>
        <div className="shrink-0 text-right">
          <p className={cn("text-sm font-bold tabular-nums", desbloqueada ? "text-emerald-400" : "text-slate-400")}>+{GUILDA_XP} XP</p>
          <p className="text-[10px] text-slate-500">
            {desbloqueada && guilda?.desbloqueada_em
              ? `recebido em ${new Date(guilda.desbloqueada_em).toLocaleDateString("pt-BR")}`
              : desbloqueada ? "recebido" : "disponível"}
          </p>
        </div>
      </div>

      <div className="mt-3 space-y-2">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className={cn("shrink-0 text-[10px]", desbloqueada ? "border-emerald-500/50 text-emerald-300" : "border-slate-600 text-slate-400")}>
            {desbloqueada ? "Desbloqueada" : "Bloqueada"}
          </Badge>
          <Progress value={pct} className="h-1.5 flex-1" />
          <span className="text-[11px] tabular-nums text-slate-400">{Math.min(pessoas, GUILDA_META)}/{GUILDA_META} · {pct}%</span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span className="tabular-nums">
            {desbloqueada ? "Requisito concluído" : `Faltam ${faltam} colaborador${faltam === 1 ? "" : "es"}`}
            {" · "}Aprovadas: <span className="text-slate-200">{guilda?.aprovadas ?? 0}</span>
            {" · "}Pendentes: <span className="text-amber-300">{guilda?.pendentes ?? 0}</span>
          </span>
          {podeRegistrar && (
            <Button size="sm" variant="outline" onClick={onRegistrar} className="h-7 border-amber-500/50 bg-transparent text-xs text-amber-200 hover:bg-amber-500/10 hover:text-amber-100">
              <Plus className="mr-1 h-3.5 w-3.5" /> Registrar Ajuda
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

interface Props {
  p: GamificationStat;
  desbloqueados: number[];
  suporteDesbloqueados: number[];
  guilda: GuildaProgresso | null;
  // Só a própria ficha registra ajudas: o ajudante é quem está logado.
  podeRegistrarAjuda: boolean;
  onRegistrarAjuda: () => void;
  recent: { ts: string; label: string; xp: number }[];
}

export function ConquistasRpg({ p, desbloqueados, suporteDesbloqueados, guilda, podeRegistrarAjuda, onRegistrarAjuda, recent }: Props) {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-amber-500/20 bg-slate-950 p-5 text-slate-100 shadow-xl">
      <style>{ESTILOS}</style>

      <header className="mb-5 flex items-center gap-2">
        <Scroll className="h-5 w-5 text-amber-400" />
        <h3 className="text-lg font-semibold tracking-wide text-amber-200">Últimas conquistas</h3>
      </header>

      <div className="space-y-5">
        <TrilhaAutomacao contagem={p.automations_done} desbloqueados={desbloqueados} />

        <TrilhaSuporte chamados={p.chamados_done} desbloqueados={suporteDesbloqueados} />

        <div className="grid gap-3 md:grid-cols-2">
          {CONQUISTAS.map((c, i) => {
            const { atual, meta } = c.progresso(p);
            return (
              <CartaoConquista
                key={c.nome}
                nome={c.nome}
                descricao={c.descricao}
                xp={c.xp}
                icon={c.icon}
                raridade={c.raridade}
                atual={atual}
                meta={meta}
                index={i}
              />
            );
          })}
        </div>

        <CartaoGuardiao guilda={guilda} podeRegistrar={podeRegistrarAjuda} onRegistrar={onRegistrarAjuda} />

        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Atividade recente</p>
          {recent.length === 0 ? (
            <p className="text-sm text-slate-500">Nenhum XP recente.</p>
          ) : (
            <div className="space-y-1.5">
              {recent.map((log, i) => (
                <div key={i} className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate text-slate-400">{log.label}</span>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-xs text-slate-500">{new Date(log.ts).toLocaleDateString("pt-BR")}</span>
                    <Badge variant="outline" className="border-amber-500/40 text-[10px] text-amber-300">+{log.xp} XP</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
