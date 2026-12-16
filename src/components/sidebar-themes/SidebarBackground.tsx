import { SidebarPacman } from "@/components/SidebarPacman";
import { useSidebarStyle } from "@/hooks/useSidebarStyle";
import { ThemeLayer } from "@/components/sidebar-themes/ThemeLayer";

/** Fundo decorativo da sidebar, conforme o estilo que a pessoa escolheu. "Normal" não desenha nada. */
export function SidebarBackground() {
  const { style } = useSidebarStyle();
  if (style === "normal") return null;
  if (style === "pacman") return <SidebarPacman />;
  return <ThemeLayer kind={style} />;
}
