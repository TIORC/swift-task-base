import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useTheme } from "next-themes";
import { useSidebarStyle } from "@/hooks/useSidebarStyle";

// Labirinto decorativo no fundo da sidebar (modo escuro): muralhas azuis por toda a altura e um Pac-Man
// que percorre os corredores, "comendo" os pontinhos do fundo (um rastro apaga os pontos), seguido por um fantasma.
// Fica atrás do menu, sem eventos de mouse, e fica parado se o usuário prefere menos movimento.

import { GHOST_LAG, GRID, SIDEBAR_BG, SIZE, SPEED, WALL, buildMaze, describe } from "@/lib/sidebar-maze";

const ROT = { r: 0, l: 0, d: 90, u: -90 } as const;
const FLIP = { r: 1, l: -1, d: 1, u: 1 } as const;

function Pac() {
  const open = "M12 12 L23 5 A12 12 0 1 0 23 19 Z";
  const closed = "M12 12 L23 11.2 A12 12 0 1 0 23 12.8 Z";
  return (
    <svg width={SIZE} height={SIZE} viewBox="0 0 24 24" aria-hidden="true">
      <motion.path fill="hsl(48 96% 55%)" initial={{ d: open }} animate={{ d: [open, closed, open] }} transition={{ duration: 0.22, repeat: Infinity, ease: "easeInOut" }} />
      <circle cx="13" cy="7.5" r="1.3" fill="hsl(0 0% 6%)" />
    </svg>
  );
}

function Ghost() {
  return (
    <svg width={SIZE} height={SIZE} viewBox="0 0 24 24" aria-hidden="true">
      <motion.g animate={{ y: [0, -0.8, 0] }} transition={{ duration: 0.25, repeat: Infinity }}>
        <path d="M3 22V11a9 9 0 0 1 18 0v11l-3-2.5-3 2.5-3-2.5-3 2.5-3-2.5z" fill="hsl(350 85% 58%)" />
        <circle cx="9" cy="11" r="2.4" fill="#fff" /><circle cx="15" cy="11" r="2.4" fill="#fff" />
        <circle cx="10" cy="11.4" r="1.1" fill="hsl(225 80% 30%)" /><circle cx="16" cy="11.4" r="1.1" fill="hsl(225 80% 30%)" />
      </motion.g>
    </svg>
  );
}

export function SidebarPacman() {
  const { resolvedTheme } = useTheme();
  const { style } = useSidebarStyle();
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width / 8) * 8, h: Math.round(e.contentRect.height / 8) * 8 }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const wide = size.w > 120 && size.h > 120;
  const maze = useMemo(() => (wide ? buildMaze(size.w, size.h) : null), [wide, size.w, size.h]);
  const run = useMemo(() => {
    if (!maze) return null;
    const { dist, total, heading } = describe(maze.pts);
    const duration = total / SPEED;
    const span = 1 - GHOST_LAG; // fração do ciclo em que cada personagem anda
    const build = (offset: number) => {
      const times = [0, ...dist.map((d) => offset + (d / total) * span)];
      const xs = [maze.pts[0].x, ...maze.pts.map((p) => p.x)];
      const ys = [maze.pts[0].y, ...maze.pts.map((p) => p.y)];
      // Fim do ciclo: espera fora da tela até o outro personagem terminar.
      times.push(1); xs.push(xs[xs.length - 1]); ys.push(ys[ys.length - 1]);
      // Direção em degraus: troca só nos cantos.
      const rTimes: number[] = [], rot: number[] = [], flip: number[] = [];
      heading.forEach((h, i) => {
        const t0 = offset + (dist[i] / total) * span, t1 = offset + (dist[i + 1] / total) * span;
        rTimes.push(t0, Math.max(t0, t1 - 0.0004)); rot.push(ROT[h], ROT[h]); flip.push(FLIP[h], FLIP[h]);
      });
      return { times, xs: xs.map((x) => x - SIZE / 2), ys: ys.map((y) => y - SIZE / 2), rTimes: [0, ...rTimes, 1], rot: [rot[0], ...rot, rot[rot.length - 1]], flip: [flip[0], ...flip, flip[flip.length - 1]] };
    };
    const d = maze.pts.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ");
    return { duration, pac: build(0), ghost: build(GHOST_LAG), d };
  }, [maze]);

  if (resolvedTheme !== "dark" || style !== "pacman") return null;

  const loop = (times: number[]) => ({ duration: run!.duration / (1 - GHOST_LAG), repeat: Infinity, ease: "linear" as const, times });
  const mover = (m: NonNullable<typeof run>["pac"]) => ({
    animate: { x: m.xs, y: m.ys, rotate: m.rot, scaleX: m.flip },
    transition: { x: loop(m.times), y: loop(m.times), rotate: loop(m.rTimes), scaleX: loop(m.rTimes) },
  });

  return (
    <div ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {maze && run && (
        <>
          {/* Rastro: apaga os pontinhos por onde o Pac-Man passou e some no fim do ciclo. */}
          {!reduce && (
            <svg className="absolute inset-0" width={size.w} height={size.h}>
              <motion.path
                d={run.d} fill="none" stroke={SIDEBAR_BG} strokeWidth={GRID - 2} strokeLinecap="round" strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 1 }}
                animate={{ pathLength: [0, 1, 1], opacity: [1, 1, 0] }}
                transition={{ duration: run.duration / (1 - GHOST_LAG), repeat: Infinity, ease: "linear", times: [0, 1 - GHOST_LAG, 1] }}
              />
            </svg>
          )}
          {/* Muralhas azuis (linha dupla, estilo arcade) */}
          <svg className="absolute inset-0 opacity-70" width={size.w} height={size.h} fill="none" stroke={WALL}>
            {maze.blocks.map((b, i) => (
              <g key={i}>
                <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={6} strokeWidth={2} />
                {b.w >= 24 && b.h >= 24 && <rect x={b.x + 4} y={b.y + 4} width={b.w - 8} height={b.h - 8} rx={3} strokeWidth={1} opacity={0.55} />}
              </g>
            ))}
          </svg>
          {!reduce && (
            <>
              <motion.div className="absolute left-0 top-0 opacity-90" initial={{ x: run.pac.xs[0], y: run.pac.ys[0] }} {...mover(run.pac)}><Pac /></motion.div>
              <motion.div className="absolute left-0 top-0 opacity-80" initial={{ x: run.ghost.xs[0], y: run.ghost.ys[0] }} {...mover(run.ghost)}><Ghost /></motion.div>
            </>
          )}
        </>
      )}
    </div>
  );
}
