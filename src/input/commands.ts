import { create } from "zustand";

/**
 * Commandes globales (bouton Start, Select, bouton central) : menu rapide, recherche et centre de
 * contrôle (mode Console : avatar, touche Menu), ouverts au-dessus de n'importe quel écran. Une
 * seule de ces fenêtres à la fois.
 */
interface CommandsState {
  menu: boolean;
  search: boolean;
  control: boolean;
  setMenu: (open: boolean) => void;
  setSearch: (open: boolean) => void;
  setControl: (open: boolean) => void;
}

export const useCommands = create<CommandsState>((set) => ({
  menu: false,
  search: false,
  control: false,
  setMenu: (menu) => set({ menu, ...(menu ? { search: false, control: false } : {}) }),
  setSearch: (search) => set({ search, ...(search ? { menu: false, control: false } : {}) }),
  setControl: (control) => set({ control, ...(control ? { menu: false, search: false } : {}) }),
}));
