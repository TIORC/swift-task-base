import { describe as suite, expect, it } from "vitest";
import { GRID, WALL_GAP, buildMaze, describe } from "@/lib/sidebar-maze";

suite("labirinto da sidebar", () => {
  for (const [w, h] of [[256, 900], [256, 1400], [288, 620]]) {
    it(`caminho só em linha reta e sem cruzar muralhas (${w}x${h})`, () => {
      const { blocks, pts } = buildMaze(w, h);
      expect(blocks.length).toBeGreaterThan(10);
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        expect(a.x === b.x || a.y === b.y).toBe(true); // só horizontal/vertical
        expect(a.x === b.x && a.y === b.y).toBe(false); // sem trechos vazios
        const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
        // O corredor tem meia largura de GRID/2 (largura do rastro); nenhum bloco pode tocá-lo.
        blocks.forEach((k) => {
          const hit = x1 + GRID / 2 > k.x && x0 - GRID / 2 < k.x + k.w && y1 + GRID / 2 > k.y && y0 - GRID / 2 < k.y + k.h;
          expect(hit).toBe(false);
        });
      }
      expect(WALL_GAP).toBeGreaterThan(GRID / 2);
      expect(pts[0].x).toBeLessThan(0);
      expect(pts[pts.length - 1].x).toBeGreaterThan(w);
      const d = describe(pts);
      expect(d.total).toBeGreaterThan(h / 2);
      expect(d.heading).toHaveLength(pts.length - 1);
    });
  }
});
