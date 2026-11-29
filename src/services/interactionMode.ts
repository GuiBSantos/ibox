/**
 * Mode d'interaction : Bureau (souris, fenêtre) ou Console (manette, écran de console portable
 * ou télévision). Réglage dans Paramètres › Apparence ; Automatique choisit Console quand le cœur
 * natif reconnaît une console portable (`platform.rs` : Steam Deck, Ally, Legion Go, Claw) ou en
 * mode TV, sinon Bureau. Jamais déduit du seul système : un Linux de bureau reste Bureau.
 *
 * Posé sur `<html data-mode="console">` : texte et zones d'appui agrandis (`--mode-scale` dans
 * `styles/tokens.css`), barre du haut sans Réduire ni Éteindre, accueil à deux cases par rangée,
 * centre de contrôle sur l'avatar et la touche Menu.
 */
import { useSettings } from "./settings";
import { usePlatform, type PlatformInfo } from "./platform";

export type InteractionPreference = "auto" | "desktop" | "console";
export type InteractionMode = "desktop" | "console";

/** Console portable reconnue par le cœur natif (pas Android : sa mise en page tactile est à part). */
export const isHandheld = (p: Pick<PlatformInfo, "steamDeck" | "handheld" | "device" | "android">): boolean =>
  !p.android && (p.steamDeck != null || p.handheld === true || !!p.device);

export function resolveInteractionMode(pref: InteractionPreference | undefined, signals: { handheld: boolean; tvMode: boolean }): InteractionMode {
  if (pref === "desktop" || pref === "console") return pref;
  return signals.handheld || signals.tvMode ? "console" : "desktop";
}

export function useInteractionMode(): InteractionMode {
  const pref = useSettings((s) => s.interactionMode);
  const tvMode = useSettings((s) => !!s.tvMode);
  const handheld = usePlatform(isHandheld);
  return resolveInteractionMode(pref, { handheld, tvMode });
}

export const useConsoleMode = (): boolean => useInteractionMode() === "console";

/** Mode courant hors React (InputController). */
export const isConsoleMode = (): boolean => document.documentElement.dataset.mode === "console";

/** Pose `data-mode` sur `<html>` (App). */
export function applyInteractionMode(mode: InteractionMode): void {
  document.documentElement.dataset.mode = mode;
}
