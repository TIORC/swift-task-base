import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { MatrixRain } from "@/components/sidebar-themes/MatrixRain";
import { SpaceScene } from "@/components/sidebar-themes/SpaceScene";
import { SnakeGame } from "@/components/sidebar-themes/SnakeGame";
import { WebScene } from "@/components/sidebar-themes/WebScene";

export interface SceneProps { w: number; h: number; reduce: boolean }

// Camada atrás do menu (o conteúdo da sidebar tem z-10). Mede a sidebar e entrega o tamanho à cena.
export function ThemeLayer({ kind }: { kind: "matrix" | "space" | "snake" | "teia" }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const reduce = !!useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width / 8) * 8, h: Math.round(e.contentRect.height / 8) * 8 }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const ready = size.w > 120 && size.h > 120; // recolhida (só ícones): sem cena
  const props: SceneProps = { w: size.w, h: size.h, reduce };
  return (
    <div ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {ready && kind === "matrix" && <MatrixRain {...props} />}
      {ready && kind === "space" && <SpaceScene {...props} />}
      {ready && kind === "snake" && <SnakeGame {...props} />}
      {ready && kind === "teia" && <WebScene {...props} />}
    </div>
  );
}
