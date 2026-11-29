import { describe, expect, it } from "vitest";
import { wrapText, type Ctx } from "./paint";

const ctx = { measureText: (text: string) => ({ width: Array.from(text).length * 10 }) } as Ctx;
describe("cover text wrapping", () => {
  it("wraps Japanese synopses without spaces and preserves their text", () => {
    const text = "森に光を取り戻しましょう。夜明けまでに大樹を目指します。";
    const lines = wrapText(ctx, text, 80);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join("")).toBe(text);
    expect(lines.every(line => ctx.measureText(line).width <= 80)).toBe(true);
  });
  it("keeps Portuguese words together", () => {
    expect(wrapText(ctx, "Reacenda a floresta", 100)).toEqual(["Reacenda a", "floresta"]);
  });
});
