import { describe, expect, it } from "vitest";
import { notesIn } from "./updater";

describe("notes d'une mise à jour dans la langue d'iBox", () => {
  const notes = "Titre : texte\nAutre : suite\n\nEnglish:\nTitle: text\nOther: more";
  it("français ou anglais selon la langue", () => {
    expect(notesIn(notes, "fr")).toBe("Titre : texte\nAutre : suite");
    expect(notesIn(notes, "en")).toBe("Title: text\nOther: more");
  });
  it("notes anciennes, sans anglais : telles quelles", () => {
    expect(notesIn("Titre : texte", "en")).toBe("Titre : texte");
    expect(notesIn(null, "fr")).toBeNull();
  });
});
