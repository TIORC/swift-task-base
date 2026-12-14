import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Circle, Clock, GitBranch, Plus, Trash2, Undo2 } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAssignableProfiles } from "@/hooks/useTasks";
import {
  useAddTaskFlowStep, useDeleteTaskFlowStep, useSetTaskFlowStepDone, useTaskFlowSteps,
} from "@/hooks/useTaskFlow";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

interface TaskFlowProps {
  taskId: string;
  readOnly?: boolean;
}

// Fluxo da tarefa: etapas em sequência. Só a etapa ativa (a seguinte à última concluída) pode ser concluída.
// O responsável da etapa pode concluí-la mesmo sem poder editar a tarefa; o banco confere as regras.
export function TaskFlow({ taskId, readOnly }: TaskFlowProps) {
  const { user } = useAuth();
  const { data: steps = [], isLoading } = useTaskFlowSteps(taskId);
  const { data: profiles = [] } = useAssignableProfiles();
  const { data: adminIds } = useQuery({
    queryKey: ["admin-user-ids"],
    queryFn: async () => {
      const { data } = await supabase.rpc("get_admin_user_ids");
      return (data as string[]) ?? [];
    },
  });
  const setDone = useSetTaskFlowStepDone();
  const addStep = useAddTaskFlowStep();
  const delStep = useDeleteTaskFlowStep();

  const [title, setTitle] = useState("");
  const [assignee, setAssignee] = useState("");
  const [due, setDue] = useState("");
  const todayStr = format(new Date(), "yyyy-MM-dd");

  const selectable = useMemo(
    () => profiles.filter((p) => !adminIds?.includes(p.id)),
    [profiles, adminIds],
  );
  const nameOf = (id: string | null) => (id ? profiles.find((p) => p.id === id)?.full_name || "Sem nome" : "Sem responsável");

  if (isLoading) return null;
  if (steps.length === 0 && readOnly) return null;

  const activeIndex = steps.findIndex((s) => !s.done);
  let lastDoneIndex = -1;
  steps.forEach((s, i) => { if (s.done) lastDoneIndex = i; });
  const doneCount = steps.filter((s) => s.done).length;
  const nextPosition = steps.length ? Math.max(...steps.map((s) => s.position)) + 1 : 0;

  const canAct = (assigneeId: string | null) => !readOnly || assigneeId === user?.id;

  const submitStep = () => {
    const t = title.trim();
    if (!t || !assignee) return;
    addStep.mutate(
      { taskId, position: nextPosition, step: { title: t, assignee_id: assignee, due_date: due || null } },
      { onSuccess: () => { setTitle(""); setAssignee(""); setDue(""); } },
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            <GitBranch className="h-4 w-4 text-muted-foreground" />Fluxo
          </h4>
          <p className="text-[11px] text-muted-foreground">
            Cada etapa concluída dá +1 XP ao responsável. Ao concluir a tarefa inteira, cada envolvido ganha +1 XP.
          </p>
        </div>
        {steps.length > 0 && (
          <span className="text-xs text-muted-foreground">{doneCount} de {steps.length} etapa(s) concluída(s)</span>
        )}
      </div>

      {steps.length > 0 && (
        <ol className="space-y-2">
          {steps.map((s, i) => {
            const isActive = i === activeIndex;
            const isLastDone = s.done && i === lastDoneIndex;
            return (
              <li
                key={s.id}
                className={cn(
                  "rounded-lg border p-3 flex flex-col gap-2 sm:flex-row sm:items-center",
                  s.done && "border-emerald-500/40 bg-emerald-500/5",
                  isActive && "border-primary/60 bg-primary/5",
                  !s.done && !isActive && "border-border bg-muted/20 opacity-80",
                )}
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  {s.done ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
                  ) : isActive ? (
                    <Circle className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                  ) : (
                    <Clock className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className={cn("text-sm font-medium break-words", s.done && "line-through text-muted-foreground")}>
                      {i + 1}. {s.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {nameOf(s.assignee_id)} · {s.done ? "Concluída" : isActive ? "Ativa" : "Aguardando etapa anterior"}
                      {s.due_date && ` · prazo ${format(new Date(`${s.due_date}T12:00:00`), "dd/MM/yyyy")}`}
                    </p>
                    {!s.done && s.due_date && s.due_date < todayStr && (
                      <span className="mt-1 inline-flex items-center rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-red-600 dark:text-red-400">
                        Atrasada
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!s.done && isActive && canAct(s.assignee_id) && (
                    <Button
                      size="sm"
                      onClick={() => setDone.mutate({ id: s.id, taskId, done: true })}
                      disabled={setDone.isPending}
                    >
                      Concluir etapa <span className="ml-1 text-[10px] opacity-80">(+1 XP)</span>
                    </Button>
                  )}
                  {isLastDone && canAct(s.assignee_id) && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setDone.mutate({ id: s.id, taskId, done: false })}
                      disabled={setDone.isPending}
                    >
                      <Undo2 className="h-3.5 w-3.5 mr-1" /> Desfazer
                    </Button>
                  )}
                  {!readOnly && !s.done && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      aria-label="Remover etapa"
                      onClick={() => delStep.mutate({ id: s.id, taskId })}
                      disabled={delStep.isPending}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {!readOnly && (
        <div className="grid gap-2 sm:grid-cols-[1fr_180px_150px_auto] items-end">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Nova etapa (ex: Validar alteração)"
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); submitStep(); } }}
          />
          <Select value={assignee} onValueChange={setAssignee}>
            <SelectTrigger><SelectValue placeholder="Responsável" /></SelectTrigger>
            <SelectContent>
              {selectable.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name || "Sem nome"}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Prazo da etapa" />
          <Button type="button" variant="outline" onClick={submitStep} disabled={!title.trim() || !assignee || addStep.isPending}>
            <Plus className="h-4 w-4 mr-1" /> Etapa
          </Button>
        </div>
      )}
    </div>
  );
}
