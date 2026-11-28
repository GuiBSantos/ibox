import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { tr, translate } from "./index";
import { FALLBACK_LANG, LANGUAGES, SOURCE_LANG, language, offeredLanguages, pickLanguage, share } from "./languages";
import { notesIn } from "@/services/updater";

/**
 * Langues du registre (`src/i18n/<code>.ts`). Une langue partielle ne fait jamais échouer
 * ces tests : ses clés manquantes sont signalées et retombent sur l'anglais. Échouent
 * seulement les fautes qui casseraient l'affichage (marqueur inventé, valeur non textuelle).
 *
 * Liste des textes à traduire d'une langue (fichier JSON à la racine, non suivi) :
 *   I18N_MISSING=pt-BR npx vitest run src/i18n/languages.test.ts
 */
const english = language(FALLBACK_LANG)!.strings;
const others = LANGUAGES.filter((l) => l.code !== FALLBACK_LANG && l.code !== SOURCE_LANG);
const markers = (s: string) => new Set([...s.matchAll(/\{(\d+)(?:\?[^}]*)?\}/g)].map((m) => m[1]));

describe("registre des langues", () => {
  it("l'anglais d'abord, le français ensuite, puis pt-BR et ja", () => {
    const codes = LANGUAGES.map((l) => l.code);
    expect(codes.slice(0, 2)).toEqual(["en", "fr"]);
    expect(codes).toContain("pt-BR");
    expect(codes).toContain("ja");
  });
  it("chaque langue a un nom affiché", () => {
    for (const l of LANGUAGES) expect(l.name.trim(), l.code).not.toBe("");
  });
});

describe.each(others.map((l) => [l.code, l] as const))("langue %s", (code, lang) => {
  const entries = Object.entries(lang.strings);

  it("valeurs textuelles", () => {
    expect(entries.filter(([, v]) => typeof v !== "string").map(([k]) => k)).toEqual([]);
  });

  it("aucun marqueur absent de la clé ({0}, {1}… repris tels quels)", () => {
    const bad = entries.filter(([k, v]) => typeof v === "string" && [...markers(v)].some((m) => !markers(k).has(m))).map(([k, v]) => `${k} → ${v}`);
    expect(bad).toEqual([]);
  });

  it("couverture signalée, jamais bloquante", () => {
    const missing = Object.keys(english).filter((k) => !(typeof lang.strings[k] === "string" && lang.strings[k].trim() !== ""));
    const stale = entries.map(([k]) => k).filter((k) => !(k in english));
    console.info(
      `[i18n] ${code} (${lang.name}) : ${Math.round(share(code) * 100)} % traduit, ${missing.length} texte(s) en anglais faute de traduction` +
        (stale.length ? `, ${stale.length} clé(s) inconnue(s) (texte changé dans le code ?) : ${stale.slice(0, 5).join(" | ")}` : ""),
    );
    if (process.env.I18N_MISSING === code) writeFileSync(`i18n-missing-${code}.json`, JSON.stringify(Object.fromEntries(missing.map((k) => [k, english[k]])), null, 2) + "\n");
    expect(share(code)).toBeGreaterThanOrEqual(0);
  });

  it("une clé non traduite s'affiche en anglais", () => {
    const untranslated = Object.keys(english).find((k) => !lang.strings[k] && !/\{\d+\}/.test(k));
    if (untranslated) expect(tr(untranslated, code)).toBe(english[untranslated]);
  });
});

describe("langue par défaut", () => {
  const offered = LANGUAGES;
  it("anglais si le système n'est dans aucune langue proposée", () => {
    expect(pickLanguage(["de-DE", "es-ES"], offered)).toBe("en");
    expect(pickLanguage([], offered)).toBe("en");
  });
  it("la langue du système si elle est proposée", () => {
    expect(pickLanguage(["fr-FR", "en-US"], offered)).toBe("fr");
    expect(pickLanguage(["fr-CA"], offered)).toBe("fr");
    expect(pickLanguage(["en-GB"], offered)).toBe("en");
    expect(pickLanguage(["pt-BR"], offered)).toBe("pt-BR");
    expect(pickLanguage(["pt-PT"], offered)).toBe("pt-BR");
    expect(pickLanguage(["ja-JP"], offered)).toBe("ja");
    expect(pickLanguage(["de-DE", "fr-FR"], offered)).toBe("fr");
  });
  it("une langue trop peu traduite n'est pas choisie d'office", () => {
    const ready = offered.filter((l) => l.code !== "ja");
    expect(pickLanguage(["ja-JP"], ready)).toBe("en");
  });
  it("une langue incomplète reste proposée à qui l'a choisie", () => {
    expect(offeredLanguages("ja").some((l) => l.code === "ja")).toBe(true);
  });
});

describe("traduction par langue", () => {
  it("le français reste tel quel, l'anglais traduit", () => {
    expect(translate("Accueil", "fr")).toBeNull();
    expect(tr("Accueil", "fr")).toBe("Accueil");
    expect(tr("Accueil", "en")).toBe("Home");
    expect(tr("12 jeux", "en")).toBe("12 games");
  });
  it("notes de mise à jour : anglais pour les langues sans notes", () => {
    const notes = "Titre : texte\n\nEnglish:\nTitle: text";
    expect(notesIn(notes, "pt-BR")).toBe("Title: text");
    expect(notesIn(notes, "ja")).toBe("Title: text");
    expect(notesIn(notes, "fr")).toBe("Titre : texte");
  });
});
