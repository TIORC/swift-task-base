import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { SmTask } from "@/types/social";

const sb = supabase as any;

export interface SmTasksFilters {
  /** "all" | id do responsável (já resolvido: "mine" vira o id do usuário). */
  assignedTo: string;
  clientId: string; // "all" | "none" | id
  nature: string; // "all" | natureza
  statuses: string[]; // vazio = todos
  priority: string; // "all" | prioridade
  dateFrom?: Date;
  dateTo?: Date;
}

/** Filtros que valem para a lista e para os contadores dos chips de status. */
function applyBaseFilters(q: any, f: SmTasksFilters) {
  // Modelos recorrentes são configuração, não tarefas operacionais.
  q = q.or("is_recurring_template.is.null,is_recurring_template.eq.false");
  if (f.assignedTo !== "all") q = q.eq("assigned_to", f.assignedTo);
  if (f.nature !== "all") {
    q = f.nature === "avulsa" ? q.or("nature.is.null,nature.eq.avulsa") : q.eq("nature", f.nature);
  }
  if (f.clientId === "none") q = q.is("client_id", null);
  else if (f.clientId !== "all") q = q.eq("client_id", f.clientId);
  return q;
}

function applyListFilters(q: any, f: SmTasksFilters) {
  q = applyBaseFilters(q, f);
  if (f.statuses.length > 0) q = q.in("status", f.statuses);
  if (f.priority !== "all") q = q.eq("priority", f.priority);
  if (f.dateFrom) q = q.gte("created_at", f.dateFrom.toISOString());
  if (f.dateTo) {
    const end = new Date(f.dateTo);
    end.setHours(23, 59, 59, 999);
    q = q.lte("created_at", end.toISOString());
  }
  return q;
}

const COUNT_STATUSES = ["backlog", "pendente", "em_andamento", "concluido", "descartado"] as const;

/** Página de tarefas M7 com filtros e total calculados no servidor (RLS do invocador). */
export function useSmTasksPage(filters: SmTasksFilters, page: number, pageSize: number, enabled = true) {
  return useQuery({
    queryKey: ["sm_tasks", "page", filters, page, pageSize],
    enabled,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<{ tasks: SmTask[]; total: number }> => {
      const from = (Math.max(1, page) - 1) * pageSize;
      const q = applyListFilters(sb.from("sm_tasks").select("*", { count: "exact" }), filters)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, from + pageSize - 1);
      const { data, error, count } = await q;
      if (error) throw error;
      return { tasks: (data as SmTask[]) ?? [], total: count ?? 0 };
    },
  });
}

/** Contadores dos chips de status (ignoram status, prioridade e período, como antes). */
export function useSmTaskStatusCounts(filters: Pick<SmTasksFilters, "assignedTo" | "clientId" | "nature">, enabled = true) {
  return useQuery({
    queryKey: ["sm_tasks", "counts", filters],
    enabled,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<Record<string, number>> => {
      const results = await Promise.all(
        COUNT_STATUSES.map(async (status) => {
          const q = applyBaseFilters(
            sb.from("sm_tasks").select("id", { count: "exact", head: true }),
            { ...filters, statuses: [], priority: "all" },
          ).eq("status", status);
          const { count, error } = await q;
          if (error) throw error;
          return [status, count ?? 0] as const;
        }),
      );
      const byStatus = Object.fromEntries(results) as Record<string, number>;
      const all = results.reduce((s, [, n]) => s + n, 0);
      return {
        all,
        active: (byStatus.backlog ?? 0) + (byStatus.pendente ?? 0) + (byStatus.em_andamento ?? 0),
        open: byStatus.backlog ?? 0,
        in_progress: byStatus.em_andamento ?? 0,
        pending: byStatus.pendente ?? 0,
        done: byStatus.concluido ?? 0,
        discarded: byStatus.descartado ?? 0,
      };
    },
  });
}

/** Busca uma tarefa pelo id (abrir detalhe por link/notificação quando ela não está na página atual). */
export function useSmTaskById(id: string | null) {
  return useQuery({
    queryKey: ["sm_tasks", "by-id", id],
    enabled: !!id,
    staleTime: 30_000,
    queryFn: async (): Promise<SmTask | null> => {
      const { data, error } = await sb.from("sm_tasks").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return (data as SmTask | null) ?? null;
    },
  });
}
