-- ============================================================================
-- Ativos que estavam "Disponível" passam para "Em uso".
--
-- Só muda o status (available -> in_use). Não altera colaborador, local,
-- departamento, valor nem histórico de movimentações.
-- Patrimônios com outros status (danificado, descartado, manutenção) ficam como estão.
-- ============================================================================

UPDATE public.inventory_assets
SET status = 'in_use', updated_at = now()
WHERE status = 'available';
