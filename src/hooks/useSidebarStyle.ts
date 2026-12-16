import { useCallback, useSyncExternalStore } from "react";

// Estilo da sidebar do TAB escolhido por cada pessoa. Fica salvo neste navegador (localStorage);
// para criar outro estilo, basta incluí-lo em SIDEBAR_STYLES e tratá-lo no componente da sidebar.

export const SIDEBAR_STYLES = [
  { id: "normal", label: "Normal", description: "A sidebar padrão" },
  { id: "pacman", label: "Pac-Man", description: "Labirinto azul com Pac-Man (modo escuro)" },
  { id: "matrix", label: "Matrix", description: "Chuva de caracteres verdes" },
  { id: "space", label: "Espaço", description: "Estrelas, planeta e cometa" },
  { id: "snake", label: "Cobrinha", description: "Cobrinha comendo maçãs nos pontinhos" },
  { id: "teia", label: "Teia", description: "Teias nos cantos e uma aranha descendo" },
] as const;

export type SidebarStyleId = (typeof SIDEBAR_STYLES)[number]["id"];

const KEY = "tab-sidebar-style";
const EVENT = "tab-sidebar-style-change";
const isValid = (v: string | null): v is SidebarStyleId => SIDEBAR_STYLES.some((s) => s.id === v);

function read(): SidebarStyleId {
  try {
    const v = window.localStorage.getItem(KEY);
    return isValid(v) ? v : "normal";
  } catch {
    return "normal";
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb); // outras abas
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", cb); };
}

export function useSidebarStyle() {
  const style = useSyncExternalStore(subscribe, read, () => "normal" as SidebarStyleId);
  const setStyle = useCallback((next: SidebarStyleId) => {
    try { window.localStorage.setItem(KEY, next); } catch { /* navegador sem storage: vale só até recarregar */ }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return { style, setStyle };
}
