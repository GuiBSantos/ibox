import { describe, expect, it } from "vitest";
import { ambientSlots } from "./AmbientShelf";

describe("vitrine légère", () => {
  it("neuf jaquettes visibles et une invisible de chaque côté pour une grande collection", () => {
    const s = ambientSlots(10, 40);
    expect(s.map((x) => x.offset)).toEqual([-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5]);
    expect(s.filter((x) => !x.edge)).toHaveLength(9);
    expect(s.find((x) => x.offset === 0)!.index).toBe(10);
  });

  it("boucle sur la collection et garde des clés stables d'un pas à l'autre", () => {
    expect(ambientSlots(4, 5).map((x) => x.index)).toEqual([1, 2, 3, 4, 0, 1, 2]);
    // la jaquette du milieu glisse d'un cran à gauche sans être remontée
    expect(ambientSlots(5, 5).find((x) => x.key === 4)!.offset).toBe(-1);
  });

  it("petites collections : pas de doublon visible", () => {
    expect(ambientSlots(0, 1)).toEqual([{ offset: 0, key: 0, index: 0, edge: false }]);
    expect(ambientSlots(0, 2).map((x) => x.offset)).toEqual([0]);
    const three = ambientSlots(0, 3).filter((x) => !x.edge).map((x) => x.index);
    expect(new Set(three).size).toBe(three.length);
    expect(ambientSlots(0, 0)).toEqual([]);
  });
});
