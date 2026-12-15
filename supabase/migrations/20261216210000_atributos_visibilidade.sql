-- ============================================================================
-- Visibilidade da avaliação de atributos (ajusta 20261216170000).
--
--  - Média consolidada (eval_results): visível a todos os colaboradores logados.
--  - Notas individuais (eval_scores), ou seja, quem deu quanto para quem:
--    só líderes e administradores leem. O avaliador continua vendo as próprias notas
--    (a tela de avaliação precisa delas para pré-preencher), e o avaliado nunca vê as notas.
-- ============================================================================

DROP POLICY IF EXISTS "eval_results view" ON public.eval_results;
CREATE POLICY "eval_results view" ON public.eval_results
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "eval_scores admin view" ON public.eval_scores;
DROP POLICY IF EXISTS "eval_scores leader view" ON public.eval_scores;
CREATE POLICY "eval_scores leader view" ON public.eval_scores
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'lider'::app_role)
    OR public.has_role(auth.uid(), 'admin'::app_role)
  );
