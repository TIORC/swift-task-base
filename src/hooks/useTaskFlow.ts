import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";

export type TaskFlowStep = {
  id: string;
  task_id: string;
  position: number;
  title: string;
  assignee_id: string | null;
  due_date: string | null;
  done: boolean;
  done_at: string | null;
  done_by: string | null;
  created_at: string;
};

type TaskFlowInsert = Pick<TaskFlowStep, "task_id" | "title"> & Partial<Omit<TaskFlowStep, "task_id" | "title">>;
type TaskFlowDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Tables"> & {
    Tables: Database["public"]["Tables"] & {
      task_flow_steps: {
        Row: TaskFlowStep;
        Insert: TaskFlowInsert;
        Update: Partial<TaskFlowStep>;
        Relationships: [];
      };
    };
  };
};

// Reuse the authenticated client while generated types lag behind the flow migrations.
export const taskFlowClient = supabase as unknown as SupabaseClient<TaskFlowDatabase>;

export interface NewFlowStep {
  title: string;
  assignee_id: string;
  due_date?: string | null; // yyyy-mm-dd, opcional
}

export function useTaskFlowSteps(taskId: string | null) {
  return useQuery({
    queryKey: ["task-flow", taskId],
    enabled: !!taskId,
    queryFn: async () => {
      if (!taskId) return [];
      const { data, error } = await taskFlowClient
        .from("task_flow_steps")
        .select("*")
        .eq("task_id", taskId)
        .order("position");
      if (error) throw error;
      return data as TaskFlowStep[];
    },
  });
}

function invalidateFlow(qc: ReturnType<typeof useQueryClient>, taskId: string) {
  qc.invalidateQueries({ queryKey: ["task-flow", taskId] });
  qc.invalidateQueries({ queryKey: ["task-progress"] });
  qc.invalidateQueries({ queryKey: ["notifications"] });
}

/** Grava as etapas de uma tarefa recém-criada, na ordem informada. */
export function useCreateTaskFlowSteps() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ taskId, steps }: { taskId: string; steps: NewFlowStep[] }) => {
      const rows = steps
        .map((s) => ({ title: s.title.trim(), assignee_id: s.assignee_id || null, due_date: s.due_date || null }))
        .filter((s) => s.title)
        .map((s, position) => ({ task_id: taskId, position, ...s }));
      if (!rows.length) return;
      const { error } = await taskFlowClient.from("task_flow_steps").insert(rows);
      if (error) throw error;
    },
    onSuccess: (_, vars) => invalidateFlow(qc, vars.taskId),
    onError: (e: Error) => toast.error(`Tarefa criada, mas o fluxo falhou: ${e.message}`),
  });
}

/** Conclui ou desfaz uma etapa. O banco garante a ordem e quem pode fazer. */
export function useSetTaskFlowStepDone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, done }: { id: string; taskId: string; done: boolean }) => {
      const { error } = await taskFlowClient.from("task_flow_steps").update({ done }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      invalidateFlow(qc, vars.taskId);
      qc.invalidateQueries({ queryKey: ["tasks"] });
      toast.success(vars.done ? "Etapa concluída" : "Etapa reaberta");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useAddTaskFlowStep() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ taskId, position, step }: { taskId: string; position: number; step: NewFlowStep }) => {
      const { error } = await taskFlowClient.from("task_flow_steps").insert({
        task_id: taskId, position, title: step.title.trim(), assignee_id: step.assignee_id || null,
        due_date: step.due_date || null,
      });
      if (error) throw error;
    },
    onSuccess: (_, vars) => invalidateFlow(qc, vars.taskId),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteTaskFlowStep() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string; taskId: string }) => {
      const { error } = await taskFlowClient.from("task_flow_steps").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_, vars) => invalidateFlow(qc, vars.taskId),
    onError: (e: Error) => toast.error(e.message),
  });
}
