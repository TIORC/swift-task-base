// Percentual de conclusão da tarefa (automático).
//
// Quando a tarefa tem checklist ou fluxo: itens concluídos / total de itens + etapas.
// Quando não tem nenhum dos dois: o percentual vem do status.
//
// Faixas de cor:
//   0%        vermelho
//   1% a 50%  amarelo
//   51% a 99% laranja
//   100%      verde

export interface TaskProgressCounts {
  total: number; // itens do checklist + etapas do fluxo
  done: number;  // os que já estão concluídos
}

// Status sem checklist/fluxo. "Em validação" usa 75% (faixa laranja), como definido.
const STATUS_PERCENT: Record<string, number> = {
  backlog: 0,
  todo: 0,
  pending: 0,
  in_progress: 10,
  review: 75,
  done: 100,
};

/** Percentual de 0 a 100, ou null quando a tarefa foi descartada (não entra no cálculo). */
export function taskPercent(status: string, counts: TaskProgressCounts): number | null {
  if (status === "discarded") return null;
  if (counts.total > 0) {
    return Math.round((counts.done / counts.total) * 100);
  }
  return STATUS_PERCENT[status] ?? 0;
}

export interface ProgressTone {
  bar: string;
  text: string;
  label: string;
}

export function progressTone(percent: number): ProgressTone {
  if (percent >= 100) return { bar: "bg-green-500", text: "text-green-600 dark:text-green-400", label: "Concluída" };
  if (percent >= 51) return { bar: "bg-orange-500", text: "text-orange-600 dark:text-orange-400", label: "Quase lá" };
  if (percent >= 1) return { bar: "bg-yellow-400", text: "text-yellow-600 dark:text-yellow-400", label: "Em andamento" };
  return { bar: "bg-red-500", text: "text-red-600 dark:text-red-400", label: "Não iniciada" };
}
