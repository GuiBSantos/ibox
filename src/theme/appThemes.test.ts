import { describe, expect, it } from "vitest";
import { APP_THEMES } from "./appThemes";
import { resolveLightDark } from "./useCssVar";

describe("thèmes", () => {
  it("identifiants uniques, palette d'origine en premier", () => {
    expect(APP_THEMES[0].id).toBe("ibox");
    expect(new Set(APP_THEMES.map((t) => t.id)).size).toBe(APP_THEMES.length);
  });

  it("thème Wii : complet, il remplace la couleur d'action, les formes, les polices et la vitrine", () => {
    const wii = APP_THEMES.find((t) => t.id === "wii")!;
    expect(wii.full).toBe(true);
    for (const k of ["--brand", "--accent-key", "--focus-ring", "--ibox-ink", "--key-lip", "--key-stroke", "--radius-key", "--radius-tile", "--font-display", "--font-clock", "--vitrine-base", "--vitrine-fog"]) {
      expect(wii.vars[k], k).toBeTruthy();
    }
    // sans tranche : la touche ne s'enfonce pas d'un cran entier
    expect(wii.vars["--key-lip"]).toBe("0px");
  });

  it("les couleurs lues par la scène 3D se résolvent en couleur simple, jour comme nuit", () => {
    const wii = APP_THEMES.find((t) => t.id === "wii")!;
    for (const k of ["--vitrine-base", "--vitrine-fog"]) {
      expect(resolveLightDark(wii.vars[k], false)).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(resolveLightDark(wii.vars[k], true)).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
    // voile : trois composantes séparées par des espaces (une virgule couperait light-dark en deux)
    expect(resolveLightDark(wii.vars["--vitrine-veil"], true)).toBe("14 17 20");
  });
});

describe("light-dark()", () => {
  it("choisit la valeur du mode, parenthèses imbriquées comprises", () => {
    expect(resolveLightDark("light-dark(#fff, #000)", false)).toBe("#fff");
    expect(resolveLightDark("light-dark(#fff, #000)", true)).toBe("#000");
    expect(resolveLightDark("light-dark(rgba(1, 2, 3, 0.5), rgba(4, 5, 6, 0.5))", true)).toBe("rgba(4, 5, 6, 0.5)");
    expect(resolveLightDark("#123456", true)).toBe("#123456");
  });
});
