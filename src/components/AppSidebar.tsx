import { LayoutDashboard, Columns3, ListTodo, LogOut, Zap, Trophy, Target, GitBranch, Gauge, ShieldCheck, BarChart3, Headset, Bot, Loader2, ArrowLeftRight, Brain, Package, Repeat, DatabaseBackup, ShoppingCart } from "lucide-react";
import { Fragment } from "react";
import { NavLink } from "@/components/NavLink";
import { useLocation, useNavigate } from "react-router-dom";
import { useUserSystems } from "@/hooks/useUserSystems";
import { useAuth } from "@/hooks/useAuth";
import { useUserRole } from "@/hooks/useUserRole";
import { useMyMenuAccess } from "@/hooks/usePermissions";
import { canAccessMenuRoute } from "@/lib/menu-access";
import { canViewPurchases } from "@/lib/purchase-requesters";
import { isBackupOwner } from "@/lib/system-backup";
import { cn } from "@/lib/utils";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { UserXPBadge } from "@/components/UserXPBadge";
import logoOrcomaDark from "@/assets/logo-orcoma-dark.png";
import { SidebarBackground } from "@/components/sidebar-themes/SidebarBackground";
import type { RoleProfile } from "@/hooks/useUserRole";

const allNavItems = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard, profiles: ["admin", "gestor", "lider", "membro"] as RoleProfile[] },
  { title: "Painel Gestor", url: "/manager", icon: Gauge, profiles: ["admin", "gestor", "lider"] as RoleProfile[] },
  { title: "Kanban", url: "/kanban", icon: Columns3, profiles: ["admin", "gestor", "lider", "membro"] as RoleProfile[] },
  { title: "Tarefas", url: "/tasks", icon: ListTodo, profiles: ["admin", "gestor", "lider", "membro"] as RoleProfile[] },
  { title: "Chamados", url: "/support", icon: Headset, profiles: ["admin", "gestor", "lider"] as RoleProfile[] },
  { title: "Automações", url: "/automacoes", icon: Bot, profiles: ["admin", "gestor", "lider", "membro"] as RoleProfile[] },
  { title: "Hipocampo", url: "/hipocampo", icon: Brain, profiles: ["admin", "gestor", "lider", "membro"] as RoleProfile[] },
  { title: "Almoxarifado", url: "/almoxarifado", icon: Package, profiles: ["admin", "gestor", "lider", "membro"] as RoleProfile[] },
  { title: "Modo Foco", url: "/focus", icon: Target, profiles: ["admin", "lider", "membro"] as RoleProfile[] },
  { title: "Dependências", url: "/dependencies", icon: GitBranch, profiles: ["admin", "lider", "membro"] as RoleProfile[] },
  { title: "Relatórios Gerais", url: "/reports", icon: BarChart3, section: "Relatórios", profiles: ["admin", "gestor", "lider", "membro"] as RoleProfile[] },
  { title: "Chamados", url: "/reports/chamados", icon: Headset, profiles: ["admin", "gestor", "lider", "membro"] as RoleProfile[] },
  { title: "Automações/Sistemas", url: "/reports/automacoes", icon: Bot, profiles: ["admin", "gestor", "lider", "membro"] as RoleProfile[] },
  { title: "Entradas/Saídas", url: "/reports/entradas-saidas", icon: ArrowLeftRight, profiles: ["admin", "gestor", "lider", "membro"] as RoleProfile[] },
  { title: "Compras", url: "/compras", icon: ShoppingCart, section: "Pedidos", profiles: ["admin", "gestor", "lider", "membro"] as RoleProfile[], comprasOnly: true },
  { title: "Ranking", url: "/ranking", icon: Trophy, section: "Gamificação", profiles: ["admin", "gestor", "lider"] as RoleProfile[] },
  { title: "Administração", url: "/admin", icon: ShieldCheck, section: "Administração", profiles: ["admin"] as RoleProfile[] },
  // Visível apenas para o responsável pelo sistema (timaracas@orcoma.com.br).
  { title: "Backup", url: "/backup", icon: DatabaseBackup, profiles: ["admin"] as RoleProfile[], ownerOnly: true, danger: true },
];

const groupLabels: Record<string, string> = {
  membro: "Execução",
  lider: "Operação & Gestão",
  gestor: "Acompanhamento",
  admin: "Sistema",
};

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();
  const navigate = useNavigate();
  const { systems } = useUserSystems();
  const { user, signOut } = useAuth();
  const { profile, canAccess, loading: roleLoading } = useUserRole();
  const { isMenuEnabled, loading: menuLoading } = useMyMenuAccess();
  // A sidebar é escura nos dois temas (azul no claro), então a logo é sempre a versão para fundo escuro.
  const currentLogo = logoOrcomaDark;

  // "/" e "/reports" só ficam ativos na própria página, para não acender junto com "/reports/chamados".
  const isActive = (path: string) =>
    path === "/" || path === "/reports" ? location.pathname === path : location.pathname.startsWith(path);

  const initials = user?.user_metadata?.full_name
    ? user.user_metadata.full_name.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()
    : user?.email?.slice(0, 2).toUpperCase() ?? "U";

  const visibleItems = roleLoading || menuLoading
    ? []
    : allNavItems.filter((item) =>
        (!item.ownerOnly || isBackupOwner(user?.email)) &&
        (!item.comprasOnly || canViewPurchases(user?.email)) &&
        canAccessMenuRoute({
          route: item.url,
          profile,
          canAccess,
          isMenuEnabled,
        }),
      );

  const groupLabel = roleLoading ? "Carregando" : groupLabels[profile] || "Menu";
  const profileLabel = roleLoading ? "Carregando" : profile === "admin" ? "Administrador" : profile === "gestor" ? "Gestor" : profile === "lider" ? "Líder" : "Membro";

  return (
    <Sidebar collapsible="icon">
      <SidebarBackground />
      <SidebarHeader className="relative z-10 shrink-0 px-4 py-5">
        <div className="flex items-center gap-2.5">
          <img src={currentLogo} alt="Orcoma" className="h-8 w-8 shrink-0 rounded-lg object-contain" />
          {!collapsed && (
            <span className="text-lg font-bold text-white tracking-tight">Orcoma TI</span>
          )}
        </div>
      </SidebarHeader>

      <Separator className="bg-sidebar-border" />

      <SidebarContent className="relative z-10 px-2 scrollbar-azul">
        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] uppercase tracking-widest text-sidebar-foreground/70 font-semibold px-3 mb-1">
            {groupLabel}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            {roleLoading || menuLoading ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-4 w-4 animate-spin text-sidebar-foreground/70" />
              </div>
            ) : (
              <SidebarMenu>
                {visibleItems.map((item, index) => {
                  const active = isActive(item.url);
                  // Título de seção (ex.: "Relatórios") aparece antes do primeiro item dela; some ao recolher o menu.
                  const novaSecao = !!item.section && item.section !== visibleItems[index - 1]?.section;
                  return (
                    <Fragment key={item.title}>
                    {novaSecao && !collapsed && (
                      <SidebarMenuItem>
                        <p className="px-3 pb-1 pt-3 text-[10px] uppercase tracking-widest text-sidebar-foreground/70 font-semibold">
                          {item.section}
                        </p>
                      </SidebarMenuItem>
                    )}
                    <SidebarMenuItem>
                      <SidebarMenuButton asChild isActive={active}>
                        <NavLink
                          to={item.url === "/almoxarifado" ? "/almoxarifado?tela=cheia" : item.url}
                          end={item.url === "/" || item.url === "/reports"}
                          {...(item.url === "/almoxarifado" ? { target: "_blank", rel: "noreferrer" } : {})}
                          className={cn(
                            "rounded-lg transition-all duration-150 hover:bg-sidebar-accent",
                            item.danger && "font-semibold text-red-300 hover:bg-red-500/10",
                          )}
                          activeClassName={cn(
                            item.danger
                              ? "bg-red-500/10 text-red-300 font-semibold"
                              : "bg-sidebar-accent text-sidebar-accent-foreground font-medium",
                          )}
                        >
                          <item.icon className={cn("h-4 w-4", item.danger && "text-red-300")} />
                          {!collapsed && <span className="text-sm">{item.title}</span>}
                        </NavLink>
                      </SidebarMenuButton>
                      {item.url === "/automacoes" && !collapsed && (
                        <SidebarMenuSub>
                          <SidebarMenuSubItem>
                            <SidebarMenuSubButton asChild isActive={location.pathname === "/k7f3q9x2/solicitacoes"}>
                              <NavLink to="/k7f3q9x2/solicitacoes" target="_blank" rel="noreferrer" className="rounded-lg">
                                <span className="text-sm">Solicitações</span>
                              </NavLink>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        </SidebarMenuSub>
                      )}
                    </SidebarMenuItem>
                    </Fragment>
                  );
                })}
              </SidebarMenu>
            )}
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="relative z-10 shrink-0">
        <Separator className="bg-sidebar-border" />
        {systems.length > 1 && (
          <div className="px-2 pt-2">
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start gap-2 text-sidebar-foreground/70 hover:bg-white/40"
              onClick={() => navigate("/select-system")}
            >
              <ArrowLeftRight className="h-4 w-4" />
              {!collapsed && <span className="text-xs">Trocar ambiente</span>}
            </Button>
          </div>
        )}
        <div className="flex items-center gap-3 p-3">
          <Avatar className="h-8 w-8 shrink-0">
            <AvatarFallback className="bg-white/40 text-xs font-semibold font-semibold">
              {initials}
            </AvatarFallback>
          </Avatar>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="truncate text-sm font-medium text-white">
                {user?.user_metadata?.full_name || user?.email}
              </p>
              <p className="text-[10px] text-sidebar-foreground/70 uppercase tracking-wider">{profileLabel}</p>
              {(profile === "membro" || profile === "lider") && <UserXPBadge />}
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 text-sidebar-foreground/70 hover:bg-white/40 transition-colors"
            onClick={signOut}
            title="Sair"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
