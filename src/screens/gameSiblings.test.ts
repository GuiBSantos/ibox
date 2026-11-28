import { describe, expect, it } from "vitest";
import type { Game } from "@/domain/types";
import { listedSiblings } from "./gameSiblings";

const game = (id: string) => ({ id, title: id, platformId: "switch" }) as Game;

describe("LB / RB sur la fiche d'un jeu ouvert depuis une collection", () => {
  it("ne feuillette que les jeux de la collection, dans son ordre", () => {
    const library = ["a", "b", "c", "d", "e"].map(game);
    expect(listedSiblings(["d", "a", "c"], library).map((g) => g.id)).toEqual(["d", "a", "c"]);
  });
  it("saute un jeu retiré de la bibliothèque depuis", () => {
    expect(listedSiblings(["x", "b"], [game("b")]).map((g) => g.id)).toEqual(["b"]);
  });
});
