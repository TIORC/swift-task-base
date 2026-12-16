import { useEffect, useRef } from "react";
import type { SceneProps } from "@/components/sidebar-themes/ThemeLayer";

const CELL = 14;
const CHARS = "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン0123456789";

// Chuva de caracteres verdes num canvas transparente: o rastro some apagando um pouco a cada quadro.
export function MatrixRain({ w, h, reduce }: SceneProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = "12px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";

    const rows = Math.ceil(h / CELL);
    const drops = Array.from({ length: Math.floor(w / CELL) }, () => -Math.random() * rows);

    const frame = () => {
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0,0,0,0.1)";
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "source-over";
      drops.forEach((row, i) => {
        if (row >= 0) {
          ctx.fillStyle = "hsl(140 95% 72%)";
          ctx.fillText(CHARS[Math.floor(Math.random() * CHARS.length)], i * CELL + CELL / 2, row * CELL + CELL / 2);
        }
        drops[i] = row * CELL > h && Math.random() > 0.97 ? 0 : row + 1;
      });
    };

    if (reduce) { for (let i = 0; i < 40; i++) frame(); return; } // imagem parada
    const timer = window.setInterval(() => { if (!document.hidden) frame(); }, 45);
    return () => window.clearInterval(timer);
  }, [w, h, reduce]);

  return <canvas ref={ref} style={{ width: w, height: h }} className="absolute inset-0 opacity-60" />;
}
