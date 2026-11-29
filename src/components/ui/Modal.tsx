import { DUR, SPRING, TWEEN } from "@/motion/tokens";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { input } from "@/input/InputController";
import { Icon } from "./Icon";
import { sound } from "@/services/sound";

/**
 * Rangée de validation d'une fenêtre (Enregistrer, Ajouter, Terminé) : collée au bas de la
 * fenêtre pendant le défilement, toujours visible sans remonter ni descendre.
 */
export const MODAL_ACTIONS =
  "sticky -bottom-7 z-10 -mx-7 -mb-7 mt-2 flex flex-wrap items-center justify-between gap-2 bg-white px-7 pt-3 pb-6 shadow-[0_-14px_18px_-16px_rgba(0,0,0,0.45)]";

/**
 * Fenêtre modale navigable au clavier et à la manette :
 * - devient la racine de navigation (le focus ne s'échappe pas) ;
 * - Échap / Retour la ferme ;
 * - le focus revient à l'élément d'origine à la fermeture ;
 * - elle se retire en douceur : la demande de fermeture joue la sortie, puis prévient le parent
 *   (un parent qui la démonte lui-même la retire aussitôt, comme avant).
 */
export function Modal({
  title,
  subtitle,
  headerAction,
  onClose,
  children,
  width = "36rem",
  layer,
  locked = false,
}: {
  title: string;
  subtitle?: string;
  headerAction?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  width?: string;
  /** Au-dessus d'un panneau déjà ouvert (ex. le panneau Social, z-70). */
  layer?: number;
  /** Ne se ferme pas (opération en cours) : ni Échap, ni Retour, ni clic à côté, pas de croix. */
  locked?: boolean;
}) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  const [closing, setClosing] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const requestClose = useCallback(() => {
    if (timer.current !== undefined || lockedRef.current) return;
    setClosing(true);
    sound.play("close");
    timer.current = window.setTimeout(() => closeRef.current(), DUR.exit * 1000);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    sound.play("open");
    const off = input.onBack(() => {
      requestClose();
      return "quiet";
    });
    const id = requestAnimationFrame(() => input.focusInitial());
    return () => {
      off();
      cancelAnimationFrame(id);
      if (previous?.isConnected) requestAnimationFrame(() => previous.focus({ preventScroll: true }));
    };
  }, [requestClose]);

  return createPortal(
    <motion.div
      data-nav-root
      role="dialog"
      aria-modal="true"
      aria-label={title}
      initial={{ opacity: 0 }}
      animate={{ opacity: closing ? 0 : 1 }}
      transition={closing ? TWEEN.exit : TWEEN.base}
      style={layer ? { zIndex: layer, pointerEvents: closing ? "none" : undefined } : closing ? { pointerEvents: "none" } : undefined}
      className="fixed inset-0 z-50 grid place-items-center bg-[color-mix(in_oklab,var(--ibox-ink)_22%,transparent)] p-8 backdrop-blur-[3px]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={closing ? { opacity: 0, y: 8, scale: 0.985 } : { opacity: 1, y: 0, scale: 1 }}
        transition={closing ? TWEEN.exit : { ...SPRING.smooth, opacity: TWEEN.fast }}
        className="flex max-h-full flex-col overflow-hidden rounded-[2rem] bg-white shadow-[0_8px_0_light-dark(color-mix(in_srgb,var(--key-line)_18%,transparent),rgba(0,0,0,0.45))]"
        style={{ width }}
      >
        {/* bandeau d'en-tête aux couleurs du thème (console active ou palette) */}
        <div className="flex items-center gap-4 px-7 pt-6 pb-1">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-[1.6rem] font-semibold text-ink">{title}</h2>
            {subtitle && <p className="mt-1 text-[0.9rem] font-semibold text-ink-soft">{subtitle}</p>}
          </div>
          {headerAction}
          {!locked && <button
            data-focusable
            data-nav-chrome
            aria-label="Fermer"
            onClick={requestClose}
            className="ibox-focusable ibox-key grid h-11 w-11 shrink-0 place-items-center rounded-full! [--ring-radius:999px]"
          >
            <Icon name="plus" className="rotate-45" />
          </button>}
        </div>
        {/* l'écart sous l'en-tête est dans le défilement : une touche choisie en haut du contenu
            (saut de 2 px, ×1,04, anneau à 3 px) y a sa place au lieu d'être rognée par le bord */}
        <div className="min-h-0 overflow-y-auto px-7 pt-3 pb-7">{children}</div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
