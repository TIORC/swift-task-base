import { useState, useMemo } from "react";
import { useCreateTask, useAssignableProfiles, TaskStatus } from "@/hooks/useTasks";
import { useUserRole } from "@/hooks/useUserRole";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { CalendarIcon, GitBranch, Loader2, Plus, Repeat, X } from "lucide-react";
import { toast } from "sonner";
import { useCreateTaskFlowSteps, type NewFlowStep } from "@/hooks/useTaskFlow";
import { cn } from "@/lib/utils";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RecurrenceScheduleFields, type RecurrenceSchedule } from "@/components/RecurrenceScheduleFields";
import { isMonthBased } from "@/lib/recurrence";


const PRIORITY_OPTIONS = [
  { value: "low", label: "Baixa" },
  { value: "medium", label: "Média" },
  { value: "high", label: "Alta" },
  { value: "urgent", label: "Urgente" },
] as const;

const STATUS_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: "backlog", label: "Backlog" },
  { value: "pending", label: "Pendente" },
  { value: "in_progress", label: "Em Andamento" },
  { value: "review", label: "Em Validação" },
  { value: "done", label: "Concluído" },
  { value: "discarded", label: "Descartado" },
];

const RECURRENCE_OPTIONS = [
  { value: "none", label: "Não repetir" },
  { value: "daily", label: "Diária" },
  { value: "weekly", label: "Semanal" },
  { value: "decendial", label: "Decendial (a cada 10 dias)" },
  { value: "monthly", label: "Mensal" },
  { value: "bimonthly", label: "Bimestral" },
  { value: "quarterly", label: "Trimestral" },
  { value: "semiannual", label: "Semestral" },
  { value: "annual", label: "Anual" },
  { value: "custom", label: "Personalizado (a cada N dias)" },
] as const;

interface CreateTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultStatus?: TaskStatus;
}

export function CreateTaskDialog({ open, onOpenChange, defaultStatus = "backlog" }: CreateTaskDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<string>("medium");
  const [status, setStatus] = useState<TaskStatus>(defaultStatus);
  const [assignedTo, setAssignedTo] = useState<string>("");
  const [dueDate, setDueDate] = useState<Date | undefined>(undefined);
  const [legalDate, setLegalDate] = useState<Date | undefined>(undefined);
  const [legalIsBusinessDay, setLegalIsBusinessDay] = useState(false);
  const [metaDate, setMetaDate] = useState<Date | undefined>(undefined);
  const [metaIsBusinessDay, setMetaIsBusinessDay] = useState(false);
  const [recurrenceType, setRecurrenceType] = useState<string>("none");
  const [recurrenceInterval, setRecurrenceInterval] = useState<number>(1);
  const [recurrenceUntil, setRecurrenceUntil] = useState<Date | undefined>(undefined);
  const [recurrenceDays, setRecurrenceDays] = useState<string[]>([]);
  const [recurrenceStartTime, setRecurrenceStartTime] = useState<string>("07:00");
  const [onlyBusinessDays, setOnlyBusinessDays] = useState<boolean>(false);
  const [schedule, setSchedule] = useState<RecurrenceSchedule>({
    dayOfMonth: null, months: [], direction: "next", deadlineDays: null,
  });


  // Fluxo: etapas em sequência, cada uma com responsável. Só a seguinte à última concluída fica ativa.
  const [useFlow, setUseFlow] = useState(false);
  const [flowSteps, setFlowSteps] = useState<NewFlowStep[]>([]);
  const [flowTitle, setFlowTitle] = useState("");
  const [flowAssignee, setFlowAssignee] = useState("");
  const [flowDue, setFlowDue] = useState("");
  const addFlowStep = () => {
    const t = flowTitle.trim();
    if (!t || !flowAssignee) return;
    setFlowSteps((prev) => [...prev, { title: t, assignee_id: flowAssignee, due_date: flowDue || null }]);
    setFlowTitle("");
    setFlowAssignee("");
    setFlowDue("");
  };

  const [checklist, setChecklist] = useState<string[]>([]);
  const [newItem, setNewItem] = useState("");
  const addItem = () => {
    const v = newItem.trim();
    if (!v) return;
    setChecklist((prev) => [...prev, v]);
    setNewItem("");
  };

  const WEEK_DAYS = [
    { code: "SEG", label: "SEG", weekend: false },
    { code: "TER", label: "TER", weekend: false },
    { code: "QUA", label: "QUA", weekend: false },
    { code: "QUI", label: "QUI", weekend: false },
    { code: "SEX", label: "SEX", weekend: false },
    { code: "SAB", label: "SAB", weekend: true },
    { code: "DOM", label: "DOM", weekend: true },
  ];

  const toggleDay = (code: string) => {
    setRecurrenceDays((prev) =>
      prev.includes(code) ? prev.filter((d) => d !== code) : [...prev, code]
    );
  };

  const { data: profiles } = useAssignableProfiles();
  const { data: adminIds } = useQuery({
    queryKey: ["admin-user-ids"],
    queryFn: async () => {
      const { data } = await supabase.rpc("get_admin_user_ids");
      return (data as string[]) ?? [];
    },
  });
  const assignableProfiles = useMemo(
    () => profiles?.filter((p) => !adminIds?.includes(p.id)) ?? [],
    [profiles, adminIds]
  );
  const createTask = useCreateTask();
  const createFlow = useCreateTaskFlowSteps();

  const isRecurring = recurrenceType !== "none";
  // Fluxo não se aplica a tarefas recorrentes (o modelo recorrente gera cópias).
  const flowActive = useFlow && !isRecurring;

  const toNextBusinessDay = (d: Date): Date => {
    const out = new Date(d);
    while (out.getDay() === 0 || out.getDay() === 6) out.setDate(out.getDate() + 1);
    return out;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (flowActive && flowSteps.length === 0) {
      toast.error("Adicione pelo menos uma etapa ao fluxo, ou desligue o fluxo.");
      return;
    }
    const adjustedLegal =legalDate ? (legalIsBusinessDay ? toNextBusinessDay(legalDate) : legalDate) : null;
    const adjustedMeta = metaDate ? (metaIsBusinessDay ? toNextBusinessDay(metaDate) : metaDate) : null;
    createTask.mutate(
      {
        title,
        description: description || null,
        priority: priority as any,
        status: status as any,
        assigned_to: assignedTo && assignedTo !== "none" ? assignedTo : null,
        due_date: dueDate ? dueDate.toISOString() : null,
        legal_date: adjustedLegal ? adjustedLegal.toISOString() : null,
        legal_is_business_day: legalIsBusinessDay,
        meta_date: adjustedMeta ? adjustedMeta.toISOString() : null,
        meta_is_business_day: metaIsBusinessDay,
        recurrence_type: isRecurring ? recurrenceType : null,
        recurrence_interval: isRecurring ? recurrenceInterval : null,
        recurrence_until: isRecurring && recurrenceUntil ? recurrenceUntil.toISOString() : null,
        is_recurring_template: isRecurring,
        recurrence_days: isRecurring
          ? (onlyBusinessDays
              ? recurrenceDays.filter((d) => d !== "SAB" && d !== "DOM")
              : recurrenceDays)
          : [],
        recurrence_start_time: isRecurring ? (recurrenceStartTime || "07:00") : "07:00",
        recurrence_only_business_days: isRecurring ? onlyBusinessDays : false,
        recurrence_day_of_month: isRecurring && isMonthBased(recurrenceType) ? schedule.dayOfMonth : null,
        recurrence_months: isRecurring && isMonthBased(recurrenceType) ? schedule.months : [],
        recurrence_business_day_direction: schedule.direction,
        recurrence_deadline_days: isRecurring && isMonthBased(recurrenceType) ? schedule.deadlineDays : null,
        checklist,
      } as any,

      {
        onSuccess: (task) => {
          if (flowActive && flowSteps.length) {
            createFlow.mutate({ taskId: task.id, steps: flowSteps });
          }
          setUseFlow(false); setFlowSteps([]); setFlowTitle(""); setFlowAssignee(""); setFlowDue("");
          onOpenChange(false);
          setTitle(""); setDescription(""); setPriority("medium"); setStatus(defaultStatus);
          setAssignedTo(""); setDueDate(undefined);
          setLegalDate(undefined); setLegalIsBusinessDay(false);
          setMetaDate(undefined); setMetaIsBusinessDay(false);
          setRecurrenceType("none"); setRecurrenceInterval(1); setRecurrenceUntil(undefined);
          setRecurrenceDays([]); setRecurrenceStartTime("07:00"); setOnlyBusinessDays(false);
          setSchedule({ dayOfMonth: null, months: [], direction: "next", deadlineDays: null });
          setChecklist([]); setNewItem("");
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl w-[95vw] max-h-[92vh] overflow-y-auto p-0">
        <div className="p-6 space-y-4">
        <DialogHeader>
          <DialogTitle className="text-foreground flex items-center gap-2">
            <Plus className="h-5 w-5 text-primary" />
            Nova Tarefa
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Título</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex: Corrigir bug na API" required />
          </div>

          <div className="space-y-2">
            <Label>Descrição</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descreva a tarefa... (Enter pula linha)" rows={6} className="resize-y whitespace-pre-wrap" />
            <p className="text-[11px] text-muted-foreground">Enter pula linha. Dois Enters deixam uma linha em branco entre os parágrafos.</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Prioridade</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PRIORITY_OPTIONS.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as TaskStatus)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{STATUS_OPTIONS.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Responsável</Label>
              <Select value={assignedTo} onValueChange={setAssignedTo}>
                <SelectTrigger><SelectValue placeholder="Selecionar..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Nenhum</SelectItem>
                  {assignableProfiles.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name || "Sem nome"}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Prazo</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-full justify-start text-left font-normal h-10", !dueDate && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {dueDate ? format(dueDate, "dd/MM/yyyy") : "Selecionar..."}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={dueDate} onSelect={setDueDate} initialFocus className="p-3 pointer-events-auto" />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {/* Fluxo */}
          {!isRecurring && (
            <div className="space-y-3 rounded-lg border border-border p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Label className="flex items-center gap-1.5"><GitBranch className="h-4 w-4 text-muted-foreground" />Fluxo (opcional)</Label>
                  <p className="text-[11px] text-muted-foreground">
                    Etapas em sequência, cada uma com um responsável. A próxima só é liberada quando a anterior for concluída.
                  </p>
                </div>
                <Switch checked={useFlow} onCheckedChange={setUseFlow} />
              </div>

              {useFlow && (
                <>
                  {flowSteps.length > 0 && (
                    <ol className="space-y-1.5">
                      {flowSteps.map((s, i) => {
                        const name = assignableProfiles.find((p) => p.id === s.assignee_id)?.full_name || "Sem nome";
                        return (
                          <li key={i} className="flex items-center gap-2 rounded-md border border-border bg-muted/30 px-2 py-1.5 text-sm">
                            <span className="text-xs text-muted-foreground w-5">{i + 1}.</span>
                            <span className="flex-1 break-words">{s.title}</span>
                            {s.due_date && (
                              <span className="text-xs text-muted-foreground shrink-0">prazo {format(new Date(`${s.due_date}T12:00:00`), "dd/MM/yyyy")}</span>
                            )}
                            <span className="text-xs text-muted-foreground shrink-0">{name}</span>
                            <button
                              type="button"
                              onClick={() => setFlowSteps((prev) => prev.filter((_, j) => j !== i))}
                              className="text-muted-foreground hover:text-destructive"
                              aria-label="Remover etapa"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                  <div className="grid gap-2 sm:grid-cols-[1fr_180px_150px_auto] items-end">
                    <Input
                      value={flowTitle}
                      onChange={(e) => setFlowTitle(e.target.value)}
                      placeholder="Ex: Validar o que foi alterado"
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addFlowStep(); } }}
                    />
                    <Select value={flowAssignee} onValueChange={setFlowAssignee}>
                      <SelectTrigger><SelectValue placeholder="Responsável" /></SelectTrigger>
                      <SelectContent>
                        {assignableProfiles.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name || "Sem nome"}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Input type="date" value={flowDue} onChange={(e) => setFlowDue(e.target.value)} aria-label="Prazo da etapa" />
                    <Button type="button" variant="outline" onClick={addFlowStep} disabled={!flowTitle.trim() || !flowAssignee}>
                      <Plus className="h-4 w-4 mr-1" /> Etapa
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Checklist */}
          <div className="space-y-2">
            <Label>Checklist (opcional)</Label>
            {checklist.length > 0 && (
              <ul className="space-y-1">
                {checklist.map((item, i) => (
                  <li key={i} className="flex items-center gap-2 rounded-md border border-border bg-muted/30 px-2 py-1.5 text-sm">
                    <span className="flex-1 break-words">{item}</span>
                    <button
                      type="button"
                      onClick={() => setChecklist((prev) => prev.filter((_, j) => j !== i))}
                      className="text-muted-foreground hover:text-destructive"
                      aria-label="Remover item"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex gap-2">
              <Input
                value={newItem}
                onChange={(e) => setNewItem(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addItem(); } }}
                placeholder="Adicionar item e pressionar Enter"
                className="h-9"
              />
              <Button type="button" variant="outline" size="sm" className="h-9" onClick={addItem}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            {isRecurring && (
              <p className="text-[10px] text-muted-foreground">Cada tarefa gerada pela recorrência recebe este checklist.</p>
            )}
          </div>

          {/* Datas Legal / Meta */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Data Legal</Label>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-muted-foreground">Dia útil</span>
                  <Switch checked={legalIsBusinessDay} onCheckedChange={setLegalIsBusinessDay} />
                </div>
              </div>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-full justify-start text-left font-normal h-9", !legalDate && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {legalDate ? format(legalDate, "dd/MM/yyyy") : "Selecionar..."}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={legalDate} onSelect={setLegalDate} initialFocus className="p-3 pointer-events-auto" />
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Data Meta</Label>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-muted-foreground">Dia útil</span>
                  <Switch checked={metaIsBusinessDay} onCheckedChange={setMetaIsBusinessDay} />
                </div>
              </div>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-full justify-start text-left font-normal h-9", !metaDate && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {metaDate ? format(metaDate, "dd/MM/yyyy") : "Selecionar..."}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={metaDate} onSelect={setMetaDate} initialFocus className="p-3 pointer-events-auto" />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {/* Recurrence */}
          <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-3">
            <div className="flex items-center gap-2">
              <Repeat className="h-4 w-4 text-primary" />
              <Label className="text-sm font-medium">Recorrência</Label>
              <Switch
                checked={isRecurring}
                onCheckedChange={(v) => setRecurrenceType(v ? "daily" : "none")}
                className="ml-auto"
              />
            </div>
            {isRecurring && (
              <>
                <p className="text-[11px] text-muted-foreground">
                  O sistema abrirá uma nova tarefa automaticamente conforme a frequência. A tarefa criada agora é o modelo.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label className="text-xs">Frequência</Label>
                    <Select value={recurrenceType} onValueChange={setRecurrenceType}>
                      <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {RECURRENCE_OPTIONS.filter(o => o.value !== "none").map(o => (
                          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {recurrenceType === "custom" && (
                    <div className="space-y-2">
                      <Label className="text-xs">A cada (dias)</Label>
                      <Input
                        type="number"
                        min={1}
                        value={recurrenceInterval}
                        onChange={(e) => setRecurrenceInterval(Math.max(1, parseInt(e.target.value) || 1))}
                        className="h-9"
                      />
                    </div>
                  )}
                  <RecurrenceScheduleFields type={recurrenceType} value={schedule} onChange={setSchedule} />

                  <div className="space-y-2 col-span-2">
                    <Label className="text-xs">Repetir até (opcional)</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className={cn("w-full justify-start text-left font-normal h-9", !recurrenceUntil && "text-muted-foreground")}>
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {recurrenceUntil ? format(recurrenceUntil, "dd/MM/yyyy") : "Sem data limite"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar mode="single" selected={recurrenceUntil} onSelect={setRecurrenceUntil} initialFocus className="p-3 pointer-events-auto" />
                      </PopoverContent>
                    </Popover>
                  </div>
                  <div className="space-y-2 col-span-2">
                    <Label className="text-xs">Horário de início</Label>
                    <Input
                      type="time"
                      value={recurrenceStartTime}
                      onChange={(e) => setRecurrenceStartTime(e.target.value || "07:00")}
                      className="h-9"
                    />
                    <p className="text-[10px] text-muted-foreground">Padrão 07:00. Toda tarefa gerada inicia neste horário.</p>
                  </div>
                  <div className="space-y-2 col-span-2">
                    <Label className="text-xs">Dias da semana</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {WEEK_DAYS.map((d) => {
                        const disabled = onlyBusinessDays && d.weekend;
                        const active = recurrenceDays.includes(d.code) && !disabled;
                        return (
                          <button
                            key={d.code}
                            type="button"
                            disabled={disabled}
                            onClick={() => toggleDay(d.code)}
                            className={cn(
                              "px-2.5 py-1 rounded-md text-[11px] font-medium border transition",
                              active
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-background text-foreground border-border hover:bg-muted",
                              disabled && "opacity-40 cursor-not-allowed"
                            )}
                          >
                            {d.label}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[10px] text-muted-foreground">Vazio = todos os dias permitidos pela frequência.</p>
                  </div>
                  <label className="col-span-2 flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={onlyBusinessDays}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setOnlyBusinessDays(checked);
                        if (checked) {
                          setRecurrenceDays((prev) => prev.filter((d) => d !== "SAB" && d !== "DOM"));
                        }
                      }}
                      className="h-4 w-4 rounded border-border"
                    />
                    <span className="text-xs">Somente em dias úteis (ignora SAB e DOM)</span>
                  </label>
                </div>
              </>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={createTask.isPending}>
              {createTask.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Criar Tarefa
            </Button>
          </div>
        </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
