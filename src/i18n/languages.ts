/**
 * Registre des langues de l'interface. Chaque langue est un fichier `src/i18n/<code>.ts`
 * (code BCP 47 : `en`, `pt-BR`, `ja`…) qui exporte :
 *   - `NAME` : le nom de la langue écrit dans la langue elle-même (« Português (Brasil) ») ;
 *   - `STRINGS` : le dictionnaire « texte français → traduction », même forme que `en.ts`.
 * Un fichier ajouté ici est trouvé tout seul (aucune liste à tenir). Le français est la langue
 * source du code (pas de fichier) ; l'anglais est la langue par défaut et le repli de toute
 * clé absente ou vide d'une autre langue. Guide des contributeurs : `docs/TRANSLATING.md`.
 */
export type Lang = string;

/** Langue des textes écrits dans le code. */
export const SOURCE_LANG = "fr";
/** Langue par défaut et repli des clés non traduites. */
export const FALLBACK_LANG = "en";
/**
 * Part minimale de textes traduits pour qu'une langue soit proposée aux joueurs (choix des
 * Paramètres, langue de Windows à la première ouverture). En développement, toutes le sont.
 */
export const MIN_SHARE = 0.5;

export interface Language {
  code: Lang;
  /** Nom affiché, dans la langue elle-même. */
  name: string;
  /** Texte français → traduction (vide pour le français). */
  strings: Record<string, string>;
}

interface LanguageModule {
  NAME: string;
  STRINGS: Record<string, string>;
}

const FILE = /\/([a-z]{2,3}(?:-[A-Z][A-Za-z0-9]{1,7})?)\.ts$/;
// seulement les fichiers de langue (jamais `index.ts` ni ce fichier : import circulaire)
const modules = import.meta.glob<LanguageModule>(["./??.ts", "./???.ts", "./??-*.ts", "./???-*.ts", "!./*.test.ts"], { eager: true });

const found: Language[] = [];
for (const [path, mod] of Object.entries(modules)) {
  const code = FILE.exec(path)?.[1];
  if (!code || !mod || typeof mod.NAME !== "string" || typeof mod.STRINGS !== "object") continue;
  found.push({ code, name: mod.NAME, strings: mod.STRINGS });
}

/** Toutes les langues : anglais, français, puis les autres par code. */
export const LANGUAGES: readonly Language[] = [
  ...found.filter((l) => l.code === FALLBACK_LANG),
  { code: SOURCE_LANG, name: "Français", strings: {} },
  ...found.filter((l) => l.code !== FALLBACK_LANG && l.code !== SOURCE_LANG).sort((a, b) => a.code.localeCompare(b.code)),
];

export function language(code: Lang | null | undefined): Language | undefined {
  return code ? LANGUAGES.find((l) => l.code === code) : undefined;
}

const english = () => language(FALLBACK_LANG)?.strings ?? {};

/** Part des textes anglais (référence) qui ont une traduction dans cette langue (0 à 1). */
export function share(code: Lang): number {
  if (code === SOURCE_LANG || code === FALLBACK_LANG) return 1;
  const strings = language(code)?.strings;
  const keys = Object.keys(english());
  if (!strings || keys.length === 0) return 0;
  return keys.filter((k) => typeof strings[k] === "string" && strings[k].trim() !== "").length / keys.length;
}

/** Langues proposées aux joueurs ; `current` reste proposée même incomplète. */
export function offeredLanguages(current?: Lang | null): Language[] {
  const dev = import.meta.env?.DEV === true;
  return LANGUAGES.filter((l) => dev || l.code === current || share(l.code) >= MIN_SHARE);
}

/**
 * Langue choisie à la première ouverture : la première langue du système qui est proposée
 * (code exact, sinon même langue de base : `pt-PT` → `pt-BR`), sinon l'anglais.
 */
export function pickLanguage(preferred: readonly string[], offered: readonly Language[] = offeredLanguages()): Lang {
  for (const tag of preferred) {
    const exact = offered.find((l) => l.code.toLowerCase() === tag.toLowerCase());
    if (exact) return exact.code;
    const base = tag.split("-")[0].toLowerCase();
    const near = offered.find((l) => l.code.split("-")[0].toLowerCase() === base);
    if (near) return near.code;
  }
  return FALLBACK_LANG;
}

/** Locale `Intl` d'une langue (dates, nombres). */
export function intlLocale(code: Lang, english = "en-US"): string {
  return code === SOURCE_LANG ? "fr-FR" : code === FALLBACK_LANG ? english : code;
}
