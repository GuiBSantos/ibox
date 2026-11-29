import { describe, expect, it } from "vitest";
import { JACKET_TRICKS, nextTrick } from "./AnimatedJacket";

describe("jaquette animée", () => {
  it("tire une figure au hasard, jamais deux fois la même de suite", () => {
    for (const last of [null, ...JACKET_TRICKS]) {
      for (const roll of [0, 0.2, 0.5, 0.8, 0.999]) {
        const t = nextTrick(last, roll);
        expect(JACKET_TRICKS).toContain(t);
        expect(t).not.toBe(last);
      }
    }
  });

  it("toutes les figures peuvent sortir", () => {
    const seen = new Set(Array.from({ length: 60 }, (_, i) => nextTrick(null, i / 60)));
    expect(seen.size).toBe(JACKET_TRICKS.length);
  });
});
