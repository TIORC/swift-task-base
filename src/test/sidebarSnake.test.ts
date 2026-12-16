import { describe, expect, it } from "vitest";
import { newSnake, stepSnake, MAX_LENGTH } from "@/lib/sidebar-snake";

describe("cobrinha da sidebar", () => {
  it("nunca se cruza, nunca sai da grade e a maçã nunca nasce no corpo", () => {
    let s = newSnake(18, 60);
    let grew = false;
    for (let i = 0; i < 5000; i++) {
      const before = s.body.length;
      s = stepSnake(s);
      if (s.body.length > before) grew = true;
      const keys = s.body.map((c) => `${c.x},${c.y}`);
      expect(new Set(keys).size).toBe(keys.length);
      s.body.forEach((c) => { expect(c.x).toBeGreaterThanOrEqual(0); expect(c.x).toBeLessThan(18); expect(c.y).toBeGreaterThanOrEqual(0); expect(c.y).toBeLessThan(60); });
      expect(keys).not.toContain(`${s.food.x},${s.food.y}`);
      expect(s.body.length).toBeLessThanOrEqual(MAX_LENGTH);
    }
    expect(grew).toBe(true);
  });
  it("funciona em grade pequena", () => {
    let s = newSnake(4, 6);
    for (let i = 0; i < 500; i++) s = stepSnake(s);
    expect(s.body.length).toBeGreaterThan(0);
  });
});
