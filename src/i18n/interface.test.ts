import { describe, expect, it } from "vitest";
import { CONSOLES, localizeSpec } from "../domain/platformCatalog";
import { DEMO_GAMES } from "../domain/demoLibrary";
import { PC_DEMO_GAMES } from "../domain/pcDemo";
import { tr } from "./index";
import { STRINGS } from "./pt-BR";
import { STRINGS as EN } from "./en";

describe("Brazilian Portuguese interface coverage", () => {
  it("covers the English reference without missing or obsolete keys", () => {
    expect(Object.keys(STRINGS).sort()).toEqual(Object.keys(EN).sort());
    expect(Object.values(STRINGS).every(value => value.trim())).toBe(true);
  });
  it("translates console histories and all demo cover descriptions and taglines", () => {
    const texts = [
      ...CONSOLES.map(console => console.history.fr),
      ...[...DEMO_GAMES, ...PC_DEMO_GAMES].flatMap(game => [game.description!, game.art.tagline!]),
      "Le lancement des jeux est disponible dans l'application Windows (pas dans l'aperçu navigateur).",
      "La gestion des dossiers est disponible dans l'application Windows (pas dans l'aperçu navigateur).",
      "La récupération des jaquettes est disponible dans l'application Windows (pas dans l'aperçu navigateur).",
      "Moins de réglages. Plus de jeu.",
    ];
    for (const text of texts) {
      expect(STRINGS[text], text).toBeTruthy();
      expect(tr(text, "pt-BR"), text).toBe(STRINGS[text]);
      expect(tr(text, "pt-BR"), text).not.toBe(text);
    }
  });
  it("formats generations, player counts and hardware specs", () => {
    expect(tr("1re génération", "pt-BR")).toBe("1ª geração");
    expect(tr("6e génération", "pt-BR")).toBe("6ª geração");
    expect(tr("1 à 4 joueurs", "pt-BR")).toBe("1 a 4 jogadores");
    expect(localizeSpec("4 Mo RDRAM (8 Mo avec l'Expansion Pak)", "pt-BR")).toBe("4 MB RDRAM (8 MB com o Expansion Pak)");
    expect(localizeSpec("NEC VR4300, 93,75 MHz", "fr")).toBe("NEC VR4300, 93,75 MHz");
  });
});
