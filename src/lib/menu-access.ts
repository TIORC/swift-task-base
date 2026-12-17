import type { RoleProfile } from "@/hooks/useUserRole";

export const MENU_ACCESS_ITEMS = [
  { key: "/", label: "Dashboard" },
  { key: "/manager", label: "Painel Gestor" },
  { key: "/kanban", label: "Kanban" },
  { key: "/tasks", label: "Tarefas" },
  { key: "/support", label: "Chamados" },
  { key: "/automacoes", label: "Automações" },
  { key: "/focus", label: "Modo Foco" },
  { key: "/dependencies", label: "Dependências" },
  { key: "/reports", label: "Relatórios Gerais" },
  { key: "/reports/chamados", label: "Relatório de Chamados" },
  { key: "/reports/automacoes", label: "Relatório de Automações/Sistemas" },
  { key: "/reports/entradas-saidas", label: "Relatório de Entradas/Saídas" },
  { key: "/ranking", label: "Ranking" },
  { key: "/notifications", label: "Notificações" },
  { key: "/hipocampo", label: "Hipocampo" },
  { key: "/almoxarifado", label: "Almoxarifado" },
  { key: "/compras", label: "Compras" },
] as const;

const MENU_ACCESS_KEYS = new Set<string>(MENU_ACCESS_ITEMS.map((item) => item.key));

const FALLBACK_ROUTES_BY_PROFILE: Record<RoleProfile, string[]> = {
  admin: ["/", "/manager", "/kanban", "/tasks", "/support", "/automacoes", "/focus", "/dependencies", "/reports", "/reports/chamados", "/reports/automacoes", "/reports/entradas-saidas", "/ranking", "/notifications", "/hipocampo", "/almoxarifado", "/admin"],
  gestor: ["/manager", "/", "/kanban", "/tasks", "/automacoes", "/reports", "/reports/chamados", "/reports/automacoes", "/reports/entradas-saidas", "/ranking", "/notifications", "/hipocampo", "/almoxarifado"],
  lider: ["/manager", "/", "/kanban", "/tasks", "/automacoes", "/support", "/reports", "/reports/chamados", "/reports/automacoes", "/reports/entradas-saidas", "/ranking", "/focus", "/dependencies", "/notifications", "/hipocampo", "/almoxarifado"],
  membro: ["/kanban", "/tasks", "/automacoes", "/focus", "/dependencies", "/reports", "/reports/chamados", "/reports/automacoes", "/reports/entradas-saidas", "/notifications", "/hipocampo", "/almoxarifado", "/"],
};

export function canAccessMenuRoute({
  route,
  profile,
  canAccess,
  isMenuEnabled,
}: {
  route: string;
  profile: RoleProfile;
  canAccess: (route: string) => boolean;
  isMenuEnabled: (route: string) => boolean | null;
}) {
  if (profile === "admin") return true;

  const menuOverride = MENU_ACCESS_KEYS.has(route) ? isMenuEnabled(route) : null;

  if (menuOverride === false) return false;
  if (menuOverride === true) return true;

  return canAccess(route);
}

export function getAccessibleFallbackRoute({
  profile,
  canAccess,
  isMenuEnabled,
  defaultRoute,
}: {
  profile: RoleProfile;
  canAccess: (route: string) => boolean;
  isMenuEnabled: (route: string) => boolean | null;
  defaultRoute: string;
}) {
  const candidates = Array.from(
    new Set([defaultRoute, ...FALLBACK_ROUTES_BY_PROFILE[profile], ...MENU_ACCESS_ITEMS.map((item) => item.key)]),
  );

  return (
    candidates.find((route) =>
      canAccessMenuRoute({
        route,
        profile,
        canAccess,
        isMenuEnabled,
      }),
    ) ?? null
  );
}
