-- Prazo por etapa de fluxo (data limite para o responsável concluir a etapa).
-- Opcional. Etapa atrasada = prazo passou e a etapa ainda não foi concluída.
ALTER TABLE public.task_flow_steps ADD COLUMN IF NOT EXISTS due_date date;
