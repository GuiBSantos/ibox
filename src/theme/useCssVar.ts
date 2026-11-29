import { useEffect, useState } from "react";

/**
 * Valeur calculée d'une variable CSS de `<html>`, relue quand le thème change (attributs `style`,
 * `data-palette`, `data-theme`, `data-perf` de `<html>`). Pour ce qui ne passe pas par le CSS :
 * couleurs d'une scène 3D (brume, fond), lues comme de simples couleurs.
 */
export function useCssVar(name: string, fallback: string): string {
  const read = () => {
    if (typeof document === "undefined") return fallback;
    const css = getComputedStyle(document.documentElement);
    const raw = css.getPropertyValue(name).trim();
    return raw ? resolveLightDark(raw, css.colorScheme.includes("dark")) : fallback;
  };
  const [value, setValue] = useState(read);
  useEffect(() => {
    const update = () => setValue(read());
    update();
    if (typeof MutationObserver === "undefined") return;
    const mo = new MutationObserver(update);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["style", "data-palette", "data-theme", "data-perf", "class"] });
    return () => mo.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, fallback]);
  return value;
}

/**
 * `light-dark(jour, nuit)` → la valeur du mode courant (une variable personnalisée garde le texte
 * tel quel ; Three.js ne sait pas le lire). Pure, testée.
 */
export function resolveLightDark(value: string, dark: boolean): string {
  const m = /^light-dark\((.*)\)$/s.exec(value.trim());
  if (!m) return value;
  let depth = 0;
  for (let i = 0; i < m[1].length; i++) {
    const c = m[1][i];
    if (c === "(") depth++;
    else if (c === ")") depth--;
    else if (c === "," && depth === 0) return (dark ? m[1].slice(i + 1) : m[1].slice(0, i)).trim();
  }
  return value;
}
