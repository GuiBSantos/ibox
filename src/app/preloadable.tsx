import { lazy, useState, type ComponentProps, type ComponentType, type JSX } from "react";

/**
 * Composant chargé à la demande, rendu directement une fois son module arrivé.
 *
 * `React.lazy` suspend toujours au premier rendu, même quand le module est déjà en mémoire
 * (préchargé pendant un temps mort) : l'écran qui entrait faisait son fondu sur du vide, puis
 * son contenu surgissait d'un coup à pleine opacité (Paramètres, Succès…). Ici, le module gardé
 * est rendu sans suspendre ; `lazy` ne sert que s'il n'est pas encore arrivé. Le choix est figé
 * au montage : passer de l'un à l'autre en cours de vie remonterait tout l'écran.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function preloadable<M, C extends ComponentType<any>>(load: () => Promise<M>, pick: (m: M) => C) {
  let mod: M | null = null;
  const preload = () => load().then((m) => (mod = m));
  const Lazy = lazy(() => preload().then((m) => ({ default: pick(m) })));
  function Preloaded(props: ComponentProps<C>): JSX.Element {
    const [Comp] = useState<ComponentType<ComponentProps<C>>>(() => (mod ? pick(mod) : Lazy) as ComponentType<ComponentProps<C>>);
    return <Comp {...props} />;
  }
  return { Component: Preloaded, preload };
}
