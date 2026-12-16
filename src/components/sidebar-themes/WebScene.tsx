import { motion } from "framer-motion";
import type { SceneProps } from "@/components/sidebar-themes/ThemeLayer";

const STROKE = "hsl(0 0% 100% / 0.4)";

// Teia de canto: raios saindo do canto e fios em arco entre eles (um pouco "caídos", como teia de verdade).
function Web({ cx, cy, r, from, to, spokes = 6, rings = 5 }: { cx: number; cy: number; r: number; from: number; to: number; spokes?: number; rings?: number }) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const pt = (ang: number, dist: number) => `${cx + Math.cos(rad(ang)) * dist} ${cy + Math.sin(rad(ang)) * dist}`;
  const angles = Array.from({ length: spokes }, (_, i) => from + ((to - from) * i) / (spokes - 1));
  return (
    <g fill="none" stroke={STROKE} strokeWidth={1}>
      {angles.map((a, i) => <path key={`s${i}`} d={`M${cx} ${cy} L${pt(a, r)}`} />)}
      {Array.from({ length: rings }, (_, k) => {
        const dist = (r * (k + 1)) / (rings + 0.4);
        return angles.slice(1).map((a, i) => {
          const prev = angles[i];
          const mid = (a + prev) / 2;
          return <path key={`r${k}-${i}`} d={`M${pt(prev, dist)} Q${pt(mid, dist * 0.86)} ${pt(a, dist)}`} />;
        });
      })}
    </g>
  );
}

function Spider() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <g stroke="hsl(0 0% 92%)" strokeWidth="1.1" strokeLinecap="round" fill="none">
        <path d="M13 14 L5 9 L2 12 M13 14 L4 15 L2 19 M13 14 L6 20 L5 24 M13 14 L21 9 L24 12 M13 14 L22 15 L24 19 M13 14 L20 20 L21 24" />
      </g>
      <ellipse cx="13" cy="16" rx="5" ry="6" fill="hsl(0 85% 48%)" />
      <ellipse cx="13" cy="17" rx="1.6" ry="2.8" fill="hsl(222 85% 40%)" />
      <circle cx="13" cy="9.5" r="3.2" fill="hsl(0 85% 48%)" />
      <circle cx="11.8" cy="9" r="0.9" fill="#fff" /><circle cx="14.2" cy="9" r="0.9" fill="#fff" />
    </svg>
  );
}

// Teias nos cantos e uma aranha que desce e sobe por um fio (nada de personagem: aranha genérica).
export function WebScene({ w, h, reduce }: SceneProps) {
  return (
    <>
      <svg className="absolute inset-0" width={w} height={h}>
        <Web cx={w} cy={0} r={150} from={92} to={178} />
        <Web cx={0} cy={h} r={170} from={-88} to={-2} />
        <Web cx={0} cy={0} r={90} from={5} to={85} spokes={5} rings={4} />
      </svg>
      <motion.div
        className="absolute flex flex-col items-center"
        style={{ left: w * 0.68 }}
        initial={{ height: 90 }}
        animate={reduce ? undefined : { height: [70, 190, 70] }}
        transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
      >
        <div className="w-px flex-1" style={{ background: "hsl(0 0% 100% / 0.55)" }} />
        <Spider />
      </motion.div>
    </>
  );
}
