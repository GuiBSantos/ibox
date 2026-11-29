/**
 * Ouverture d'une fiche : la jaquette choisie s'envole de sa place (grille, rangée, case de
 * l'accueil) jusqu'au boîtier de la fiche, puis s'y fond pendant que le boîtier 3D apparaît.
 *
 * Le boîtier est une scène WebGL : la vraie jaquette ne peut pas « devenir » le boîtier. On fait
 * donc voler une copie légère (une image), en transformations seulement (calculées par la carte
 * graphique) : elle est posée à la taille d'arrivée, et part de la place d'origine par une
 * translation et une mise à l'échelle qui reviennent à zéro.
 *
 * L'origine est notée au clic (phase de capture, donc avant la navigation) sur toute carte de
 * jeu : `[data-focus-id="game:<id>"]` (grille, rangées) ou `[data-cover-flight="<id>"]`. La
 * manette et le clavier passent aussi par un clic. Une origine trop ancienne est ignorée.
 */
import { useEffect, useLayoutEffect, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { motion, useIsPresent } from "motion/react";
import { useReducedMotion } from "@/app/shellState";

interface Origin { gameId: string; rect: DOMRect; src: string; at: number }

let origin: Origin | null = null;
const MAX_AGE = 1200;

function remember(e: MouseEvent) {
  const el = (e.target as Element | null)?.closest<HTMLElement>('[data-focus-id^="game:"], [data-cover-flight]');
  if (!el) return;
  noteCoverOrigin(el.dataset.coverFlight ?? el.dataset.focusId!.slice("game:".length), el);
}

/** Note la jaquette de `el` comme point de départ (pour une ouverture sans clic : manette, clavier). */
export function noteCoverOrigin(gameId: string, el: Element | null) {
  const img = el?.querySelector<HTMLImageElement>("img");
  const src = img?.currentSrc || img?.src;
  if (!img || !src || !img.complete) return;
  const rect = img.getBoundingClientRect();
  if (rect.width < 8 || rect.height < 8) return;
  origin = { gameId, rect, src, at: performance.now() };
}

if (typeof document !== "undefined") document.addEventListener("click", remember, true);

/** Reprend l'origine notée pour ce jeu (une seule fois), si elle est récente. */
function takeOrigin(gameId: string): Origin | null {
  const o = origin;
  origin = null;
  if (!o || o.gameId !== gameId || performance.now() - o.at > MAX_AGE) return null;
  return o;
}

/** Jaquette du dernier vol, par jeu : le retour à la grille la reprend. */
const flown = new Map<string, string>();

/**
 * Retour de la fiche : la jaquette repart du boîtier et se repose à sa place dans la grille (ou la
 * rangée) qui revient. Hors React (l'écran de la fiche est déjà parti) : une image posée sur la
 * page, animée par le navigateur (transformations et opacité), la vraie jaquette masquée le temps
 * du vol. Rien si la carte n'est pas revenue à l'écran à temps (autre écran, étagère 3D).
 */
function flyBack(gameId: string, from: DOMRect, reduced: boolean) {
  const src = flown.get(gameId);
  if (!src || reduced || from.width < 40) return;
  const start = performance.now();
  const seek = () => {
    const card = document.querySelector(`[data-focus-id="game:${CSS.escape(gameId)}"], [data-cover-flight="${CSS.escape(gameId)}"], #flat-${CSS.escape(gameId)}`);
    const img = card?.querySelector<HTMLImageElement>("img");
    const r = img?.getBoundingClientRect();
    const visible = r && r.width > 8 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    if (!img || !r || !visible || !img.complete) {
      if (performance.now() - start < 700) requestAnimationFrame(seek);
      return;
    }
    // départ : debout au centre du boîtier, à la taille de sa face (comme à l'aller)
    const ratio = r.width / r.height;
    let h = from.height * 0.72;
    let w = h * ratio;
    if (w > from.width * 0.8) { w = from.width * 0.8; h = w / ratio; }
    const fx = from.left + (from.width - w) / 2 - r.left, fy = from.top + (from.height - h) / 2 - r.top;
    const ghost = document.createElement("img");
    ghost.src = src;
    ghost.alt = "";
    ghost.setAttribute("aria-hidden", "true");
    Object.assign(ghost.style, {
      position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, zIndex: "250",
      pointerEvents: "none", objectFit: "cover", borderRadius: "0.7rem", transformOrigin: "0 0", willChange: "transform",
      boxShadow: "0 18px 36px -14px rgba(40,20,30,0.5)",
    });
    document.body.appendChild(ghost);
    img.style.visibility = "hidden";
    const anim = ghost.animate(
      [
        { transform: `translate(${fx}px, ${fy}px) scale(${w / r.width}, ${h / r.height})`, opacity: 0.4 },
        { transform: `translate(${fx * 0.15}px, ${fy * 0.15}px) scale(1.04)`, opacity: 1, offset: 0.7 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 480, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
    const done = () => { img.style.visibility = ""; ghost.remove(); };
    anim.onfinish = done;
    anim.oncancel = done;
  };
  requestAnimationFrame(seek);
}

interface Flight { src: string; to: { left: number; top: number; width: number; height: number }; from: { x: number; y: number; sx: number; sy: number } }

/** La jaquette qui vole jusqu'à `target` (la zone du boîtier), puis s'efface. */
export function CoverFlight({ gameId, target }: { gameId: string; target: RefObject<HTMLElement | null> }) {
  const reduced = useReducedMotion();
  const [flight, setFlight] = useState<Flight | null>(null);
  // la fiche se ferme : la jaquette retourne à sa place
  const present = useIsPresent();
  useEffect(() => {
    if (present) return;
    const box = target.current?.getBoundingClientRect();
    if (box) flyBack(gameId, box, reduced);
  }, [present, gameId, target, reduced]);
  useLayoutEffect(() => {
    const o = takeOrigin(gameId);
    if (!o || reduced) return;
    // la zone du boîtier peut n'être posée qu'une ou deux images plus tard (écran qui se monte) :
    // on l'attend un court instant au lieu de perdre le vol
    let frame = 0;
    let tries = 0;
    const start = () => {
      const box = target.current?.getBoundingClientRect();
      if (!box || box.width < 40 || box.height < 40) {
        if (++tries < 20) frame = requestAnimationFrame(start);
        return;
      }
      // arrivée : la jaquette debout au centre du boîtier, à peu près à la taille de sa face
      const ratio = o.rect.width / o.rect.height;
      let height = box.height * 0.72;
      let width = height * ratio;
      if (width > box.width * 0.8) { width = box.width * 0.8; height = width / ratio; }
      const to = { left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) / 2, width, height };
      flown.set(gameId, o.src);
      setFlight({
        src: o.src,
        to,
        from: { x: o.rect.left - to.left, y: o.rect.top - to.top, sx: o.rect.width / width, sy: o.rect.height / height },
      });
    };
    start();
    return () => cancelAnimationFrame(frame);
  }, [gameId, target, reduced]);

  if (!flight) return null;
  const { to, from } = flight;
  return createPortal(
    <motion.img
      src={flight.src}
      alt=""
      aria-hidden
      draggable={false}
      initial={{ x: from.x, y: from.y, scaleX: from.sx, scaleY: from.sy, opacity: 1, rotate: 0 }}
      animate={{ x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 0, rotate: [0, -1.5, 0] }}
      transition={{
        x: { type: "spring", stiffness: 210, damping: 26, mass: 0.9 },
        y: { type: "spring", stiffness: 210, damping: 26, mass: 0.9 },
        scaleX: { type: "spring", stiffness: 210, damping: 26, mass: 0.9 },
        scaleY: { type: "spring", stiffness: 210, damping: 26, mass: 0.9 },
        rotate: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
        // visible pendant le vol, puis fondue dans le boîtier qui apparaît dessous
        opacity: { duration: 0.32, delay: 0.42, ease: [0.4, 0, 0.2, 1] },
      }}
      onAnimationComplete={() => setFlight(null)}
      className="pointer-events-none fixed z-[250] rounded-[0.7rem] object-cover shadow-[0_24px_48px_-16px_rgba(40,20,30,0.55)] will-change-transform"
      style={{ left: to.left, top: to.top, width: to.width, height: to.height, transformOrigin: "0 0" }}
    />,
    document.body,
  );
}
