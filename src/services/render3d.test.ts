import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LOSS_WINDOW_MS, MAX_LOSSES, reportContextLost, resolveThreeD, retry3D, useRender3D } from "./render3d";
import { wantedRefresh } from "./androidDevice";
import { flatGrid, flatMove } from "@/domain/flatGrid";

describe("mode sans 3D", () => {
  const ok = { available: true, renderer: "Adreno (TM) 740" };
  it("WebGL absent : toujours en 2D, même si la 3D est demandée", () => {
    expect(resolveThreeD("on", { available: false, renderer: null }, false, "handheld")).toEqual({ enabled: false, reason: "missing" });
  });
  it("automatique : 2D sur rendu logiciel et au palier minimal", () => {
    expect(resolveThreeD("auto", ok, false, "handheld").enabled).toBe(true);
    expect(resolveThreeD(undefined, ok, false, "low").enabled).toBe(true);
    expect(resolveThreeD("auto", ok, false, "minimal")).toEqual({ enabled: false, reason: "tier" });
    expect(resolveThreeD("auto", { available: true, renderer: "Google SwiftShader" }, false, "full")).toEqual({ enabled: false, reason: "software" });
  });
  it("le choix de l'utilisateur l'emporte, sauf contexte perdu deux fois", () => {
    expect(resolveThreeD("on", ok, false, "minimal").enabled).toBe(true);
    expect(resolveThreeD("off", ok, false, "full")).toEqual({ enabled: false, reason: "choice" });
    expect(resolveThreeD("on", ok, true, "full")).toEqual({ enabled: false, reason: "lost" });
  });
});

describe("pertes de contexte", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("window", { setTimeout: () => 0 });
    retry3D();
    useRender3D.setState({ losses: 0, lost: false, generation: 0 });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  it("deux pertes rapprochées : 2D pour la session", () => {
    for (let i = 0; i < MAX_LOSSES; i++) reportContextLost(true);
    expect(useRender3D.getState().lost).toBe(true);
  });
  it("pertes espacées (longue session, fiches enchaînées) : la 3D reste", () => {
    for (let i = 0; i < 5; i++) {
      reportContextLost(true);
      vi.advanceTimersByTime(LOSS_WINDOW_MS + 1000);
    }
    expect(useRender3D.getState()).toMatchObject({ lost: false, losses: 1 });
  });
});

describe("grille de jaquettes", () => {
  it("colonnes et cases d'après la largeur", () => {
    const g = flatGrid(1000, 16, 25, 0.7);
    expect(g.cols).toBe(6);
    expect(g.rows).toBe(5);
    expect(g.cellW * g.cols + g.gap * (g.cols - 1)).toBeCloseTo(1000, 5);
    // au moins deux colonnes sur un écran étroit
    expect(flatGrid(120, 16, 3, 0.7).cols).toBe(2);
  });
  it("déplacements : bords haut et bas rendus à l'appelant (changer de console)", () => {
    expect(flatMove(0, "ArrowUp", 6, 25)).toBeNull();
    expect(flatMove(7, "ArrowUp", 6, 25)).toBe(1);
    expect(flatMove(20, "ArrowDown", 6, 25)).toBe(24);
    expect(flatMove(24, "ArrowDown", 6, 25)).toBeNull();
    expect(flatMove(0, "ArrowLeft", 6, 25)).toBe(0);
    expect(flatMove(24, "ArrowRight", 6, 25)).toBe(24);
    expect(flatMove(3, "PageDown", 6, 25, 2)).toBe(15);
    expect(flatMove(10, "End", 6, 25)).toBe(24);
  });
});

describe("fréquence d'affichage", () => {
  it("la plus haute au palier fort, 60 Hz ailleurs", () => {
    expect(wantedRefresh([60, 90, 120], true)).toBe(120);
    expect(wantedRefresh([60, 90, 120], false)).toBe(60);
    expect(wantedRefresh([60, 144], true)).toBe(60);
    expect(wantedRefresh([], true)).toBe(0);
  });
});
