-- ============================================================================
-- Ativos do almoxarifado passam a entrar como "Em uso".
--
-- 1) Converte de novo os patrimônios que ainda estão "Disponível" (inclui os criados
--    depois da migração 20261216220000). Só muda o status; colaborador, local,
--    valor e histórico ficam como estão.
-- 2) Novo padrão da coluna = in_use.
-- 3) Trigger: todo patrimônio inserido como "available" (formulário, grade, entrada
--    em lote, importação) vira "in_use". Voltar um ativo para Disponível depois,
--    editando, continua permitido (a trigger só age em INSERT).
-- Script repetível: pode ser rodado de novo.
-- ============================================================================

UPDATE public.inventory_assets
SET status = 'in_use', updated_at = now()
WHERE status = 'available';

ALTER TABLE public.inventory_assets ALTER COLUMN status SET DEFAULT 'in_use';

CREATE OR REPLACE FUNCTION public.inventory_assets_new_in_use()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $fn$
BEGIN
  IF NEW.status = 'available' THEN
    NEW.status := 'in_use';
  END IF;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS inventory_assets_new_in_use ON public.inventory_assets;
CREATE TRIGGER inventory_assets_new_in_use
  BEFORE INSERT ON public.inventory_assets
  FOR EACH ROW
  EXECUTE FUNCTION public.inventory_assets_new_in_use();
