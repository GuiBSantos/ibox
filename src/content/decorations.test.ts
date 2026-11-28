import { describe, expect, it } from "vitest";
import { pokemonImages } from "./decorations";

describe("versions d'un Pokémon", () => {
  it("propose ses formes Méga, X et Y comprises, en 3D animée normale et chromatique", () => {
    const urls = pokemonImages("charizard", 6).map((v) => v.url);
    expect(urls).toContain("https://play.pokemonshowdown.com/sprites/ani/charizard-megax.gif");
    expect(urls).toContain("https://play.pokemonshowdown.com/sprites/ani-shiny/charizard-megay.gif");
    expect(pokemonImages("gengar").map((v) => v.label)).toContain("Méga animé 3D");
  });
  it("rien de plus pour un Pokémon sans forme Méga", () => {
    expect(pokemonImages("pikachu").some((v) => v.url.includes("-mega"))).toBe(false);
  });
});
