import { describe, expect, it } from "vitest";
import { START, HIT, LAND, REVEAL, SKIP_REVEAL, lidPose, boxPose, casePose, letterPose, revealProgress } from "./timeline";

/** Plus grand écart d'une valeur entre deux images à 240 Hz, sur tout le déroulé. */
function maxStep(value: (T: number) => number, from: number = START, to: number = REVEAL[1]): { step: number; at: number } {
  let prev = value(from);
  let step = 0;
  let at = from;
  for (let T = from + 1 / 240; T <= to; T += 1 / 240) {
    const v = value(T);
    if (Math.abs(v - prev) > step) {
      step = Math.abs(v - prev);
      at = T;
    }
    prev = v;
  }
  return { step, at };
}

describe("intro : le couvercle", () => {
  it("est fermé au début et après son retour", () => {
    expect(lidPose(START).y).toBeCloseTo(-12, 5);
    expect(lidPose(START).opacity).toBe(1);
    expect(lidPose(5.4).y).toBeCloseTo(-12, 1);
    expect(lidPose(5.4).rotate).toBeCloseTo(0, 1);
  });

  it("part sans à-coup sur l'accord", () => {
    // départ à l'arrêt : le premier déplacement après l'accord reste minuscule
    const before = lidPose(HIT - 1 / 240).y;
    const at = lidPose(HIT).y;
    const after = lidPose(HIT + 1 / 240).y;
    expect(Math.abs(at - before)).toBeLessThan(0.5);
    expect(Math.abs(after - at)).toBeLessThan(0.5);
    // aucun saut tant qu'il est visible (il réapparaît à 4,3 s au point où il s'est effacé)
    expect(maxStep((T) => lidPose(T).y, START, 4.29).step).toBeLessThan(5);
    expect(lidPose(4.29).opacity).toBeLessThan(0.01);
    expect(lidPose(4.3).opacity).toBe(0);
    expect(maxStep((T) => lidPose(T).y, 4.3, LAND).step).toBeLessThan(9);
    expect(maxStep((T) => lidPose(T).seam).step).toBeLessThan(0.12);
    // retour en fondu sur 0,15 s : au plus 8 % par image à 240 Hz
    expect(maxStep((T) => lidPose(T).opacity).step).toBeLessThan(0.09);
  });

  it("la boîte ne saute jamais", () => {
    // le plus grand écart est le choc de l'atterrissage du couvercle : 0,06 d'écrasement = 0,4 % d'échelle
    expect(maxStep((T) => boxPose(T).squash).step).toBeLessThan(0.07);
    expect(maxStep((T) => boxPose(T).y).step).toBeLessThan(1);
  });
});

describe("intro : jaquettes et mot", () => {
  it("les jaquettes sortent puis sont toutes rentrées avant le retour du couvercle", () => {
    for (let i = 0; i < 5; i++) {
      expect(casePose(HIT - 0.01, i).opacity).toBe(0);
      expect(casePose(3.6, i).opacity).toBeGreaterThan(0.9);
      expect(casePose(LAND, i).opacity).toBe(0);
    }
  });

  it("le mot apparaît puis rentre dans la boîte", () => {
    const cx = [-90, -40, 20, 75];
    cx.forEach((x, i) => {
      expect(letterPose(3.0, i, x, -101).opacity).toBe(0);
      expect(letterPose(3.8, i, x, -101).opacity).toBeGreaterThan(0.9);
      const end = letterPose(4.8, i, x, -101);
      expect(end.opacity).toBe(0);
      expect(end.x).toBeCloseTo(0, 5);
      expect(end.y).toBeCloseTo(-101, 5);
    });
  });
});

describe("intro : ouverture sur la bibliothèque", () => {
  it("s'ouvre à la fin, ou tout de suite quand on passe", () => {
    expect(revealProgress(4.9, null)).toBe(0);
    expect(revealProgress(REVEAL[1], null)).toBe(1);
    expect(revealProgress(1.5, 1.5)).toBe(0);
    expect(revealProgress(1.5 + SKIP_REVEAL, 1.5)).toBe(1);
  });
});
