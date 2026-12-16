import { useMemo } from "react";
import { motion } from "framer-motion";
import type { SceneProps } from "@/components/sidebar-themes/ThemeLayer";

function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Estrelas piscando (CSS), planeta com anel à deriva e um cometa que cruza de tempos em tempos.
export function SpaceScene({ w, h, reduce }: SceneProps) {
  const stars = useMemo(() => {
    const r = rng(11);
    return Array.from({ length: Math.round((w * h) / 4200) }, () => ({ x: r() * w, y: r() * h, s: r() < 0.15 ? 2.5 : 1.5, d: 2 + r() * 3, delay: r() * 4 }));
  }, [w, h]);

  return (
    <>
      {stars.map((s, i) => (
        <span key={i} className="sb-star absolute rounded-full bg-white" style={{ left: s.x, top: s.y, width: s.s, height: s.s, ["--sb-d" as string]: `${s.d}s`, ["--sb-delay" as string]: `${s.delay}s` }} />
      ))}

      <motion.div
        className="absolute"
        style={{ right: -54, bottom: 110, width: 150, height: 150 }}
        animate={reduce ? undefined : { y: [0, -10, 0] }}
        transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
      >
        <div className="absolute inset-0 rounded-full opacity-80" style={{ background: "radial-gradient(circle at 32% 30%, hsl(265 80% 72%), hsl(250 70% 45%) 55%, hsl(240 70% 20%))" }} />
        <div className="absolute left-[-30px] top-[62px] h-[26px] w-[210px] rounded-[50%] border-2 opacity-70" style={{ borderColor: "hsl(40 90% 70%)", transform: "rotate(-18deg)" }} />
      </motion.div>

      {!reduce && (
        <motion.div
          className="absolute h-px w-24 origin-left"
          style={{ left: 0, top: 0, rotate: 32, background: "linear-gradient(90deg, transparent, hsl(200 100% 90%))" }}
          initial={{ x: -40, y: 20, opacity: 0 }}
          animate={{ x: [-40, w + 20], y: [20, 20 + (w + 60) * Math.tan((32 * Math.PI) / 180)], opacity: [0, 1, 1, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 4.5, ease: "easeIn", times: [0, 0.1, 0.8, 1] }}
        />
      )}
    </>
  );
}
