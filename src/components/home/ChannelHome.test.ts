import { describe, expect, it } from "vitest";
import type { Tile } from "@/services/homeTiles";
import { channelPages, PER_PAGE } from "./ChannelHome";

const game = (id: string): Tile => ({ id, type: "game", size: "M", config: { gameId: id } });

describe("accueil en chaînes", () => {
  it("une page de douze chaînes, complétée par des chaînes vides", () => {
    const pages = channelPages([game("a"), game("b")]);
    expect(pages).toHaveLength(1);
    expect(pages[0]).toHaveLength(PER_PAGE);
    expect(pages[0].filter(Boolean).map((t) => t!.id)).toEqual(["a", "b"]);
  });

  it("au-delà de douze, une page de plus, dans l'ordre de la disposition", () => {
    const tiles = Array.from({ length: 14 }, (_, i) => game(`g${i}`));
    const pages = channelPages(tiles);
    expect(pages).toHaveLength(2);
    expect(pages[1].slice(0, 2).map((t) => t!.id)).toEqual(["g12", "g13"]);
    expect(pages[1].filter(Boolean)).toHaveLength(2);
  });

  it("accueil vide : une page vide", () => {
    expect(channelPages([])).toEqual([Array(PER_PAGE).fill(null)]);
  });

});
