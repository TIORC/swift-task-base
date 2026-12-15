import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { TaskProgressCounts } from "@/lib/task-progress";
import { taskFlowClient } from "@/hooks/useTaskFlow";

/**
 * Conta itens de checklist e etapas de fluxo concluídos, por tarefa.
 * Só lê as tabelas de checklist e fluxo (leitura liberada a todo usuário autenticado),
 * e só para os IDs pedidos, então não altera a consulta paginada de /tarefas.
 */
export function useTasksProgress(taskIds: string[]) {
  const key = [...taskIds].sort().join(",");
  return useQuery({
    queryKey: ["task-progress", key],
    enabled: taskIds.length > 0,
    queryFn: async (): Promise<Record<string, TaskProgressCounts>> => {
      const [checklist, flow] = await Promise.all([
        supabase.from("task_checklist_items").select("task_id, done").in("task_id", taskIds),
        taskFlowClient.from("task_flow_steps").select("task_id, done").in("task_id", taskIds),
      ]);
      if (checklist.error) throw checklist.error;
      if (flow.error) throw flow.error;

      const out: Record<string, TaskProgressCounts> = {};
      const add = (rows: { task_id: string; done: boolean }[] | null) => {
        for (const r of rows ?? []) {
          const c = (out[r.task_id] ??= { total: 0, done: 0 });
          c.total += 1;
          if (r.done) c.done += 1;
        }
      };
      add(checklist.data);
      add(flow.data);
      return out;
    },
  });
}
