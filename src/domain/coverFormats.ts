import type { PlatformId } from "./types";
import { getPlatform, PLATFORMS } from "./platforms";

/**
 * Format des jaquettes proposées dans « Images du jeu » : la console dont on veut la
 * boîte. Celle du jeu par défaut ; une autre au choix (un portage PC habillé de sa
 * jaquette DS, un jeu Switch de sa jaquette 3DS…). Le choix des sources selon le
 * format se fait côté Rust (`metadata/formats.rs`).
 */

/** Types d'image qui dépendent de la boîte (les autres n'ont pas de format). */
export const FORMAT_KINDS = ["front", "back", "spine", "full"] as const;

export function hasFormat(kind: string): boolean {
  return (FORMAT_KINDS as readonly string[]).includes(kind);
}

interface WithConsole {
  provider: string;
  console: string | null;
}

/**
 * Formats proposés d'emblée : la console du jeu, celles des jaquettes iiDB de ce
 * jeu (les consoles où il existe vraiment), puis le format choisi s'il n'y est pas.
 */
export function formatChoices(gamePlatform: PlatformId, items: readonly WithConsole[], current: PlatformId): PlatformId[] {
  const out: PlatformId[] = [gamePlatform];
  const add = (id: string | null) => {
    if (id && !out.includes(id) && getPlatform(id)) out.push(id);
  };
  for (const c of items) if (c.provider === "iidb") add(c.console);
  add(current);
  return out;
}

/** Les autres consoles, pour « Autre console… » (ordre du registre). */
export function otherFormats(shown: readonly PlatformId[]): PlatformId[] {
  return PLATFORMS.map((p) => p.id).filter((id) => !shown.includes(id));
}

/** Rapport largeur/hauteur d'une jaquette de ce format (vignettes des propositions). */
export function coverAspect(format: PlatformId): number {
  return getPlatform(format)?.layout.coverAspect ?? 3 / 4;
}

/** Nom court d'une console (« DS », « PC »…). */
export function formatName(id: PlatformId): string {
  return getPlatform(id)?.shortName ?? id.toUpperCase();
}

/**
 * Mention de console sous une proposition : seulement quand elle ne va pas d'elle-même,
 * c'est-à-dire quand l'image habille une autre console que le format choisi.
 */
export function consoleTag(c: WithConsole, format: PlatformId): string | null {
  return c.console && c.console !== format ? formatName(c.console) : null;
}
