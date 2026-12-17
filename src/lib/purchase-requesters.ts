// Únicos usuários que podem fazer pedidos de compra em Compras. A policy "pr insert" no banco usa a mesma lista.
export const PURCHASE_REQUESTER_EMAILS = [
  "welder@orcoma.com.br",
  "angel.kauan@orcoma.com.br",
  "gabriel.anacleto@orcoma.com.br",
  "jadson.amaral@orcoma.com.br",
  "timaracas@orcoma.com.br",
];

export function canRequestPurchase(email?: string | null) {
  return PURCHASE_REQUESTER_EMAILS.includes((email ?? "").trim().toLowerCase());
}
