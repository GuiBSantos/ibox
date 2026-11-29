import { create } from "zustand";

/** Onglet de l'accueil : vos cases, ou toutes les consoles (LB / RB, icônes de la barre du haut). */
export type HomeTab = "home" | "consoles";

export const useHomeTab = create<{
  tab: HomeTab;
  set: (tab: HomeTab) => void;
  /** l'accueil est en personnalisation (le crayon de la barre du haut s'efface) */
  customizing: boolean;
  /** la personnalisation est possible (collections chargées) */
  canCustomize: boolean;
}>((set) => ({
  tab: "home",
  set: (tab) => set({ tab }),
  customizing: false,
  canCustomize: false,
}));

/** Événement de `window` : ouvrir l'accueil en mode personnalisation (depuis les Paramètres). */
export const CUSTOMIZE_HOME = "ibox:customize-home";
