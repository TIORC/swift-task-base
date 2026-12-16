import { useEffect, useRef } from "react";
import type { SceneProps } from "@/components/sidebar-themes/ThemeLayer";
import { newSnake, stepSnake, type SnakeState } from "@/lib/sidebar-snake";

const CELL = 14; // a mesma grade dos pontinhos do fundo
const STEP_MS = 85;

// Cobrinha que anda sozinha pela grade dos pontinhos, come maçãs e cresce.
export function SnakeGame({ w, h, reduce }: SceneProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let state: SnakeState = newSnake(Math.floor(w / CELL), Math.floor(h / CELL));
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const f = state.food;
      ctx.fillStyle = "hsl(0 85% 58%)";
      ctx.beginPath(); ctx.arc(f.x * CELL + CELL / 2, f.y * CELL + CELL / 2, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "hsl(130 60% 45%)";
      ctx.fillRect(f.x * CELL + CELL / 2 - 0.5, f.y * CELL + 2, 1.5, 3);
      const n = state.body.length;
      state.body.forEach((c, i) => {
        ctx.fillStyle = i === 0 ? "hsl(140 80% 62%)" : `hsl(140 70% ${52 - (i / n) * 18}%)`;
        ctx.beginPath(); ctx.roundRect(c.x * CELL + 2, c.y * CELL + 2, CELL - 4, CELL - 4, 3); ctx.fill();
      });
      const hd = state.body[0];
      ctx.fillStyle = "#0a0a0a";
      ctx.fillRect(hd.x * CELL + 4, hd.y * CELL + 5, 2, 2); ctx.fillRect(hd.x * CELL + 8, hd.y * CELL + 5, 2, 2);
    };

    draw();
    if (reduce) return;
    const timer = window.setInterval(() => { if (document.hidden) return; state = stepSnake(state); draw(); }, STEP_MS);
    return () => window.clearInterval(timer);
  }, [w, h, reduce]);

  return <canvas ref={ref} style={{ width: w, height: h }} className="absolute inset-0 opacity-70" />;
}
