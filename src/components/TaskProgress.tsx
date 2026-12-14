import { cn } from "@/lib/utils";
import { progressTone } from "@/lib/task-progress";

interface TaskProgressProps {
  percent: number | null;
  className?: string;
}

/** Barra de conclusão com o percentual. Não aparece quando a tarefa está descartada (percent null). */
export function TaskProgress({ percent, className }: TaskProgressProps) {
  if (percent === null) return null;
  const tone = progressTone(percent);
  return (
    <div
      className={cn("flex items-center gap-2 min-w-[110px]", className)}
      title={`${percent}% concluída · ${tone.label}`}
      aria-label={`Conclusão: ${percent}%`}
    >
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full transition-all", tone.bar)} style={{ width: `${percent}%` }} />
      </div>
      <span className={cn("w-10 text-right text-xs font-semibold tabular-nums", tone.text)}>{percent}%</span>
    </div>
  );
}
