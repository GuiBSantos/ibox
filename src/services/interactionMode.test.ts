import { describe, expect, it } from "vitest";
import { isHandheld, resolveInteractionMode } from "./interactionMode";

describe("mode d'interaction", () => {
  it("Automatique : Console sur une console portable ou en mode TV, sinon Bureau", () => {
    expect(resolveInteractionMode(undefined, { handheld: true, tvMode: false })).toBe("console");
    expect(resolveInteractionMode("auto", { handheld: false, tvMode: true })).toBe("console");
    expect(resolveInteractionMode("auto", { handheld: false, tvMode: false })).toBe("desktop");
  });

  it("un choix explicite l'emporte", () => {
    expect(resolveInteractionMode("desktop", { handheld: true, tvMode: true })).toBe("desktop");
    expect(resolveInteractionMode("console", { handheld: false, tvMode: false })).toBe("console");
  });

  it("jamais déduit du seul système : un Linux de bureau reste Bureau", () => {
    const linux = { steamDeck: null };
    expect(isHandheld(linux)).toBe(false);
    expect(isHandheld({ ...linux, steamDeck: "Steam Deck OLED" })).toBe(true);
    expect(isHandheld({ ...linux, device: { id: "rog-ally", name: "ROG Ally", screen: null, gpu: "mid" } })).toBe(true);
    expect(isHandheld({ ...linux, handheld: true, android: true })).toBe(false);
  });
});
