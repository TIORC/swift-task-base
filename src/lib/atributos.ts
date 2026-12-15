// Atributos avaliados na avaliação 360°. As chaves batem com a migration
// 20261216170000_avaliacao_atributos_360.sql (CHECK de eval_scores.attribute).
export const ATRIBUTOS = [
  { key: "comunicacao", nome: "Comunicação", descricao: "Clareza na comunicação e transmissão de informações." },
  { key: "colaboracao", nome: "Colaboração", descricao: "Disposição para ajudar e trabalhar em equipe." },
  { key: "responsabilidade", nome: "Responsabilidade", descricao: "Comprometimento com tarefas e obrigações." },
  { key: "proatividade", nome: "Proatividade", descricao: "Iniciativa para identificar e resolver problemas." },
  { key: "organizacao", nome: "Organização", descricao: "Capacidade de organização e planejamento." },
  { key: "conhecimento_tecnico", nome: "Conhecimento técnico", descricao: "Domínio das atividades e ferramentas da função." },
  { key: "resolucao_problemas", nome: "Resolução de problemas", descricao: "Capacidade de analisar e solucionar situações." },
  { key: "inteligencia_emocional", nome: "Inteligência emocional", descricao: "Maturidade diante de cobranças, conflitos e desafios." },
] as const;

export const ESCALA_AVALIACAO = [
  { nota: 1, texto: "Muito abaixo do esperado" },
  { nota: 2, texto: "Abaixo do esperado" },
  { nota: 3, texto: "Dentro do esperado" },
  { nota: 4, texto: "Acima do esperado" },
  { nota: 5, texto: "Excelente" },
] as const;

export const MIN_AVALIACOES_VALIDAS = 5;

// Medalhas no ano necessárias para avaliar colegas (checado no banco em eval_submit_scores).
export const MIN_MEDALHAS_PARA_AVALIAR = 5;
