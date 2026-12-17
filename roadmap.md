# Roadmap — Gestor de Demandas M7

## Paginação de /tasks
- [x] Buscar dez tarefas por página com filtros e totais no servidor; testes dos intervalos passaram.
- [ ] Verificar navegação, filtros e abertura de tarefas com sessão autenticada — bloqueado: sem permissão para preparar a sessão; usuário precisa entrar no preview.

## Chat de acompanhamento (12/11)
- [x] Publicar e verificar envio de imagens e emojis pelo solicitante.
- [x] Atualizar somente mensagens novas na conversa aberta, pausando consultas na aba oculta.

## Fase 1 (plano aprovado)
- [x] Natureza da demanda (Comercial / Onboarding / Recorrente / Avulsa) + filtros
- [x] Funis de status por natureza (board Comercial & Onboarding)
- [x] Onboarding padrão 30 dias com checklist fixo
- [x] Demanda avulsa com campo "cobrável"
- [x] SLA por prioridade visível no card
- [x] Motivo obrigatório ao desconsiderar
- [x] Simplificação: Banco de Ideias no Calendário, Modo Foco como botão
- [x] Endpoint de handoff para o CRM futuro

## Novo pedido (28/08)
- [x] Board "Comercial & Onboarding" no estilo da referência enviada
- [x] Construtor de fluxos de demanda (por serviço) — etapas configuráveis
- [x] Ao concluir onboarding: gerar automaticamente as tarefas da operação a partir do fluxo
- [x] Última etapa do fluxo cai como aprovação para o gestor

## Fase 2 M7 (melhorias do documento)
- [x] Detalhe da tarefa com edição, transferência, checklist, tempo e comentários
- [x] Cronômetro e registro de horas por tarefa (sm_task_time_logs)
- [x] Comentários com menção + notificação
- [x] Envio de tarefa para aprovação do gestor + aba de aprovações de tarefas
- [x] Checklist configurável por etapa do fluxo (replicado nas tarefas geradas)
- [x] Responsável pela conta no cadastro de cliente
- [x] Correção do prazo que voltava um dia
- [x] Relatórios por colaborador, cliente e natureza com horas
- [x] Remoção dos módulos Kanban de Conteúdo e Campanhas

## Ativação dos e-mails de Compras
- [x] Configurar os quatro segredos e atualizar Compras preservando campos antigos.
- [x] Aplicar a alteração de ativos; etapas de tarefas já existem.
- [x] Publicar compras-email; token inválido recusado e página de decisão verificada sem login na prévia e no domínio publicado.
- [x] Envio real e aprovação por e-mail confirmados (1 pedido aprovado com e-mail e IP gravados).
- [x] Republicar compras-email, criar COMPRAS_FORWARD_EMAILS e conferir as 3 migrações de 17/12.
- [ ] Confirmar o e-mail "Pedido de compra aprovado" para Angel e Welder — depende de uma nova aprovação feita pelo aprovador.
