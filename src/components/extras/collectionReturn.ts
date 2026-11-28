/**
 * Retour d'une fiche ouverte depuis une collection : la collection se rouvre, son étagère
 * ramène le boîtier du jeu (et non plus l'accueil sans animation, retour de zay, 1.0.34).
 */
let pending: { collectionId: number; gameId: string } | null = null;

/** Un jeu est ouvert depuis l'étagère d'une collection. */
export function openedFromCollection(collectionId: number, gameId: string): void {
  pending = { collectionId, gameId };
}

/** LB / RB sur la fiche : le jeu à ramener sur l'étagère change. */
export function collectionGameChanged(gameId: string): void {
  if (pending) pending = { ...pending, gameId };
}

/** À l'accueil, au retour d'une fiche : la collection à rouvrir (lue une seule fois). */
export function takeCollectionReturn(): { collectionId: number; gameId: string } | null {
  const p = pending;
  pending = null;
  return p;
}
