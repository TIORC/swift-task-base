import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useDeleteTask, useUpdateTask, Task, COLUMNS } from "@/hooks/useTasks";
import { useMarkTaskMentionsRead, useUnreadMentionsByTask } from "@/hooks/useNotifications";
import { useTasksPage, useLinkedTask } from "@/hooks/useTasksPage";
import { taskPageCount } from "@/lib/task-pagination";
import { useTaskFilter } from "@/hooks/useTaskFilter";
import { useUserRole } from "@/hooks/useUserRole";
import { useGlobalTimer } from "@/hooks/useGlobalTimer";
import { formatTime, formatMinutes } from "@/hooks/useTimeTracker";
import { useAuth } from "@/hooks/useAuth";
import { CreateTaskDialog } from "@/components/CreateTaskDialog";
import { TaskDetailDialog } from "@/components/TaskDetailDialog";
import { TaskFilterSelect } from "@/components/TaskFilterSelect";
import { TaskDueDate } from "@/components/TaskDueDate";
import RecurringTasksAdmin from "@/pages/RecurringTasksAdmin";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PageHeader } from "@/components/PageHeader";
import { TaskProgress } from "@/components/TaskProgress";
import { useTasksProgress } from "@/hooks/useTaskProgress";
import { taskPercent } from "@/lib/task-progress";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/EmptyState";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  Plus, Loader2, Trash2, Clock, ListTodo,
  Play, Square, CheckCircle, CalendarDays, Filter, Repeat, ChevronLeft, ChevronRight,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

type StatusChip = "all" | "open" | "in_progress" | "pending" | "done" | "discarded";

const STATUS_CHIPS: { key: StatusChip; label: string; statuses: string[] }[] = [
  { key: "all", label: "Todas", statuses: [] },
  { key: "open", label: "Abertas", statuses: ["backlog", "todo"] },
  { key: "in_progress", label: "Em andamento", statuses: ["in_progress"] },
  { key: "pending", label: "Pendentes", statuses: ["pending", "review"] },
  { key: "done", label: "Concluídas", statuses: ["done"] },
  { key: "discarded", label: "Desconsideradas", statuses: ["discarded"] },
];

const PRIORITY_CHIPS = [
  { key: "all", label: "Todas" },
  { key: "urgent", label: "Urgente" },
  { key: "high", label: "Alta" },
  { key: "medium", label: "Média" },
  { key: "low", label: "Baixa" },
];

const WEEKDAY_CHIPS = [
  { key: "all", label: "Todos os dias", code: null as string | null },
  { key: "SEG", label: "SEG", code: "SEG" },
  { key: "TER", label: "TER", code: "TER" },
  { key: "QUA", label: "QUA", code: "QUA" },
  { key: "QUI", label: "QUI", code: "QUI" },
  { key: "SEX", label: "SEX", code: "SEX" },
  { key: "SAB", label: "SAB", code: "SAB" },
  { key: "DOM", label: "DOM", code: "DOM" },
];

const isRecurringTask = (t: Task) =>
  !!(t.is_recurring_template || t.recurrence_type || t.recurrence_days?.length);

const Tasks = () => {
  const { selectedUserId, setSelectedUserId, canFilter } = useTaskFilter(undefined);
  const { isGestor, loading: roleLoading } = useUserRole();
  const deleteTask = useDeleteTask();
  const updateTask = useUpdateTask();
  const { user } = useAuth();
  const { activeTaskId, isRunning, elapsed, start, stop } = useGlobalTimer();
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [recurringOpen, setRecurringOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const { data: linkedTask } = useLinkedTask(searchParams.get("task"));
  useEffect(() => {
    if (linkedTask) setSelectedTask(linkedTask);
  }, [linkedTask]);

  const closeTask = () => {
    setSelectedTask(null);
    if (searchParams.has("task")) setSearchParams({}, { replace: true });
  };

  // Menções não lidas por tarefa; ao abrir a tarefa, elas viram lidas.
  const { data: mentionCounts = {} } = useUnreadMentionsByTask();
  const markMentionsRead = useMarkTaskMentionsRead().mutate;
  const openTaskId = selectedTask?.id;
  useEffect(() => {
    if (openTaskId) markMentionsRead(openTaskId);
  }, [openTaskId, markMentionsRead]);

  // Advanced filters
  const [statusChip, setStatusChip] = useState<StatusChip>("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState<Date | undefined>();
  const [dateTo, setDateTo] = useState<Date | undefined>();
  const [recurringOnly, setRecurringOnly] = useState(false);
  const [weekdayFilter, setWeekdayFilter] = useState<string>("all");

  const filterKey = JSON.stringify([selectedUserId, statusChip, priorityFilter, dateFrom, dateTo, recurringOnly, weekdayFilter]);
  const [pagination, setPagination] = useState({ key: filterKey, page: 1 });
  const page = pagination.key === filterKey ? pagination.page : 1;
  const endOfDay = dateTo ? new Date(dateTo) : undefined;
  endOfDay?.setHours(23, 59, 59, 999);
  const { data: taskPage, isLoading, isError, refetch } = useTasksPage({
    page,
    selectedUserId,
    statuses: statusChip === "all" ? undefined : STATUS_CHIPS.find(c => c.key === statusChip)?.statuses,
    priority: priorityFilter === "all" ? undefined : priorityFilter,
    dateFrom: dateFrom?.toISOString(),
    dateTo: endOfDay?.toISOString(),
    recurring: recurringOnly,
    weekday: weekdayFilter === "all" ? undefined : weekdayFilter,
  }, !roleLoading);
  const advancedFiltered = taskPage?.tasks ?? [];
  const { data: progressByTask = {} } = useTasksProgress(advancedFiltered.map((t) => t.id));
  const chipCounts = taskPage?.counts ?? {};
  const totalPages = taskPageCount(taskPage?.total ?? 0);
  useEffect(() => {
    if (taskPage && page > totalPages) setPagination({ key: filterKey, page: totalPages });
  }, [taskPage, page, totalPages, filterKey]);

  const handleComplete = (task: Task) => {
    if (activeTaskId === task.id && isRunning) stop();
    updateTask.mutate({ id: task.id, status: "done" as any });
  };

  const clearDateFilters = () => { setDateFrom(undefined); setDateTo(undefined); };
  const hasDateFilter = dateFrom || dateTo;

  if (isLoading || roleLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (isError) return (
    <div className="space-y-3 py-10 text-center">
      <p className="text-muted-foreground">Não foi possível carregar as tarefas.</p>
      <Button variant="outline" onClick={() => void refetch()}>Tentar novamente</Button>
    </div>
  );

  return (
    <div className="space-y-4 max-w-5xl">
      <PageHeader
        title="Tarefas"
        description="Gerencie e acompanhe o tempo das tarefas."
        icon={<ListTodo className="h-5 w-5" />}
        actions={
          <div className="flex items-center gap-2">
            {canFilter && (
              <TaskFilterSelect value={selectedUserId} onChange={setSelectedUserId} />
            )}
            <Button variant="outline" onClick={() => setRecurringOpen(true)} className="h-9">
              <Repeat className="mr-2 h-4 w-4" />
              Recorrentes
            </Button>
            {!isGestor && (
              <Button onClick={() => setCreateOpen(true)} className="h-9">
                <Plus className="mr-2 h-4 w-4" />
                Nova Tarefa
              </Button>
            )}
          </div>
        }
      />

      {/* Status Chips */}
      <div className="flex flex-wrap items-center gap-2">
        {STATUS_CHIPS.map(chip => (
          <button
            key={chip.key}
            onClick={() => setStatusChip(chip.key)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-150
              ${statusChip === chip.key
                ? "bg-primary text-primary-foreground shadow-sm"
                : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
              }`}
          >
            {chip.label}
            <span className={`text-[10px] ${statusChip === chip.key ? "text-primary-foreground/70" : "text-muted-foreground/60"}`}>
              {chipCounts[chip.key] || 0}
            </span>
          </button>
        ))}

        <div className="h-4 w-px bg-border mx-1" />

        {/* Priority filter */}
        {PRIORITY_CHIPS.map(p => (
          <button
            key={p.key}
            onClick={() => setPriorityFilter(p.key)}
            className={`inline-flex items-center px-2.5 py-1.5 rounded-full text-[11px] font-medium transition-all duration-150
              ${priorityFilter === p.key
                ? "bg-accent text-accent-foreground shadow-sm"
                : "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
          >
            {p.label}
          </button>
        ))}

        <div className="h-4 w-px bg-border mx-1" />

        {/* Date filter */}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant={hasDateFilter ? "default" : "outline"} size="sm" className="h-7 text-xs rounded-full gap-1.5">
              <CalendarDays className="h-3 w-3" />
              {hasDateFilter
                ? `${dateFrom ? format(dateFrom, "dd/MM", { locale: ptBR }) : "..."} - ${dateTo ? format(dateTo, "dd/MM", { locale: ptBR }) : "..."}`
                : "Período"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-3" align="start">
            <div className="space-y-3">
              <div>
                <p className="text-xs text-muted-foreground mb-1">De:</p>
                <Calendar
                  mode="single"
                  selected={dateFrom}
                  onSelect={setDateFrom}
                  locale={ptBR}
                  className="rounded-lg"
                />
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Até:</p>
                <Calendar
                  mode="single"
                  selected={dateTo}
                  onSelect={setDateTo}
                  locale={ptBR}
                  className="rounded-lg"
                />
              </div>
              {hasDateFilter && (
                <Button variant="ghost" size="sm" className="w-full text-xs" onClick={clearDateFilters}>
                  Limpar período
                </Button>
              )}
            </div>
          </PopoverContent>
        </Popover>

        <div className="h-4 w-px bg-border mx-1" />

        {/* Recurring toggle */}
        <button
          onClick={() => setRecurringOnly((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-150 border ${
            recurringOnly
              ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40 shadow-sm"
              : "bg-muted text-muted-foreground border-transparent hover:bg-muted/80 hover:text-foreground"
          }`}
          title="Mostrar apenas tarefas recorrentes"
        >
          <Repeat className="h-3 w-3" />
          Recorrentes
        </button>
      </div>

      {/* Weekday filter */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] text-muted-foreground mr-1">Dia:</span>
        {WEEKDAY_CHIPS.map((w) => (
          <button
            key={w.key}
            onClick={() => setWeekdayFilter(w.key)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-all ${
              weekdayFilter === w.key
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground border-border hover:bg-muted"
            }`}
          >
            {w.label}
          </button>
        ))}
      </div>

      {advancedFiltered.length === 0 ? (
        <Card className="shadow-card">
          <CardContent className="p-0">
            <EmptyState
              icon={ListTodo}
              title="Nenhuma tarefa encontrada"
              description="Nenhuma tarefa para os filtros selecionados."
              actionLabel="Criar Tarefa"
              onAction={() => setCreateOpen(true)}
            />
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {advancedFiltered.map((task) => {
            const initials = task.profiles?.full_name
              ? task.profiles.full_name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()
              : null;
            const isMyTask = task.assigned_to === user?.id;
            const isActive = task.status !== "done" && task.status !== "discarded";
            const isTimerOnThis = activeTaskId === task.id && isRunning;
            // total_minutes pode vir fracionado do banco; arredonda para não mostrar "12.98...m"
            const totalMin = Math.round(task.total_minutes || 0);
            const hours = Math.floor(totalMin / 60);
            const mins = totalMin % 60;
            const recurring = isRecurringTask(task);
            const recDays: string[] = Array.isArray((task as any).recurrence_days) ? (task as any).recurrence_days : [];
            const startTime = (task as any).recurrence_start_time as string | null;
            const percent = taskPercent(task.status, progressByTask[task.id] ?? { total: 0, done: 0 });

            return (
              <div
                key={task.id}
                onClick={() => setSelectedTask(task)}
                className={`relative flex items-center gap-4 rounded-xl border-2 bg-card p-3.5 cursor-pointer
                  shadow-card hover:shadow-card-hover transition-all duration-150
                  ${isTimerOnThis
                    ? "border-primary/40 ring-1 ring-primary/20"
                    : recurring
                      ? "border-amber-500/50 bg-amber-500/[0.03] hover:border-amber-500/70"
                      : "border-border hover:border-primary/20"}`}
              >
                {(mentionCounts[task.id] ?? 0) > 0 && (
                  <span
                    title="Menções não lidas"
                    className="absolute -top-2 -right-2 z-10 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-sky-500 px-1.5 text-[10px] font-bold text-white shadow ring-2 ring-background"
                  >
                    {mentionCounts[task.id]}
                  </span>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {recurring && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/40 shrink-0">
                        <Repeat className="h-2.5 w-2.5" />
                        Recorrente
                      </span>
                    )}
                    <p className="text-sm font-medium text-foreground truncate">{task.title}</p>
                  </div>
                  {recurring && (recDays.length > 0 || startTime) && (
                    <p className="text-[10px] text-amber-700/80 dark:text-amber-300/80 mt-0.5">
                      {recDays.length > 0 ? recDays.join(" · ") : "Todos os dias"}
                      {startTime ? ` · ${startTime}` : ""}
                    </p>
                  )}
                  {task.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2 whitespace-pre-line mt-0.5">{task.description}</p>
                  )}
                </div>

                <TaskDueDate dueDate={task.due_date} done={task.status === "done"} className="shrink-0" />
                <StatusBadge type="status" value={task.status} />
                <StatusBadge type="priority" value={task.priority} />
                <TaskProgress percent={percent} className="shrink-0" />

                {!isGestor && isMyTask && isActive && (
                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    {isTimerOnThis && (
                      <span className="text-sm font-mono font-bold text-primary animate-pulse">
                        {formatTime(elapsed)}
                      </span>
                    )}
                    {!isTimerOnThis && (task.total_minutes || 0) > 0 && (
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {hours > 0 ? `${hours}h ${mins}m` : `${mins}m`}
                      </span>
                    )}
                    {isTimerOnThis ? (
                      <Button
                        variant="destructive"
                        size="icon"
                        className="h-7 w-7 rounded-lg shrink-0"
                        onClick={(e) => { e.stopPropagation(); stop(); }}
                      >
                        <Square className="h-3 w-3" />
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7 rounded-lg shrink-0 text-primary hover:text-primary hover:bg-primary/10 border-primary/30"
                        onClick={(e) => { e.stopPropagation(); start(task.id); }}
                      >
                        <Play className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                )}

                {(isGestor || !isMyTask || !isActive) && (task.total_minutes || 0) > 0 && (
                  <div className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                    <Clock className="h-3 w-3" />
                    {hours > 0 ? `${hours}h ${mins}m` : `${mins}m`}
                  </div>
                )}

                {initials && (
                  <Avatar className="h-6 w-6 shrink-0">
                    <AvatarFallback className="bg-primary/10 text-primary text-[9px] font-semibold">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                )}

                {!isGestor && (isMyTask || task.created_by === user?.id) && isActive && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0 text-muted-foreground hover:text-success transition-colors"
                    onClick={(e) => { e.stopPropagation(); handleComplete(task); }}
                    title="Concluir tarefa"
                  >
                    <CheckCircle className="h-3.5 w-3.5" />
                  </Button>
                )}

                {!isGestor && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive transition-colors"
                    onClick={(e) => { e.stopPropagation(); deleteTask.mutate(task.id); }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-muted-foreground">{taskPage?.total ?? 0} tarefas · Página {page} de {totalPages}</span>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" aria-label="Página anterior" title="Página anterior" disabled={page <= 1} onClick={() => setPagination({ key: filterKey, page: page - 1 })}><ChevronLeft className="h-4 w-4" /></Button>
          <Button variant="outline" size="icon" aria-label="Próxima página" title="Próxima página" disabled={page >= totalPages} onClick={() => setPagination({ key: filterKey, page: page + 1 })}><ChevronRight className="h-4 w-4" /></Button>
        </div>
      </div>

      {!isGestor && <CreateTaskDialog open={createOpen} onOpenChange={setCreateOpen} />}
      <TaskDetailDialog task={selectedTask} open={!!selectedTask} onOpenChange={(o) => !o && closeTask()} isReadOnly={isGestor} />

      <Dialog open={recurringOpen} onOpenChange={setRecurringOpen}>
        <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Repeat className="h-5 w-5 text-primary" />Tarefas Recorrentes
            </DialogTitle>
          </DialogHeader>
          <RecurringTasksAdmin />
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Tasks;
