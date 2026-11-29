import { useEffect, useRef, useState } from "react";
import type { Game } from "@/domain/types";
import { requirePlatform } from "@/domain/platforms";
import { useReducedMotion } from "@/app/shellState";
import { usePerformanceMode, useInterfaceSleep } from "@/services/performance";
import { CoverImage } from "@/components/game/CoverImage";
import "./jacket.css";

/** Figures tirées au hasard (dans l'esprit des figures de l'étagère 3D en vitrine). */
export const JACKET_TRICKS = ["spin", "hop", "flip", "waddle", "peek", "top"] as const;
export type JacketTrick = (typeof JACKET_TRICKS)[number];

/** Prochaine figure : au hasard, jamais deux fois la même de suite (pure, testée). */
export function nextTrick(last: JacketTrick | null, roll: number): JacketTrick {
  const pool = JACKET_TRICKS.filter((t) => t !== last);
  return pool[Math.min(pool.length - 1, Math.floor(roll * pool.length))];
}

/**
 * Jaquette d'une case Jeu (accueil en cases comme en chaînes) : seule, sans texte, la plus grande
 * qui tienne dans la case, centrée. Elle flotte et se balance doucement, et toutes les 4 à 9 s fait
 * une figure au hasard : tour sur elle-même (on voit son dos), saut, salto, dandinement, coup d'œil,
 * toupie. Transformations seulement ; figures coupées en mouvement réduit, en mode performance et
 * quand iBox n'est pas regardé.
 */
export function AnimatedJacket({ game }: { game: Game }) {
  const aspect = requirePlatform(game.platformId).layout.coverAspect;
  const reduced = useReducedMotion();
  const lite = usePerformanceMode();
  const [trick, setTrick] = useState<{ kind: JacketTrick; id: number } | null>(null);
  const last = useRef<JacketTrick | null>(null);

  useEffect(() => {
    if (reduced || lite) return;
    let timer = 0;
    const next = (first = false) => {
      // première figure décalée au hasard : les jaquettes d'un même accueil ne bougent pas en même temps
      timer = window.setTimeout(() => {
        if (!document.hidden && !useInterfaceSleep.getState().asleep) {
          const kind = nextTrick(last.current, Math.random());
          last.current = kind;
          setTrick((t) => ({ kind, id: (t?.id ?? 0) + 1 }));
        }
        next();
      }, (first ? 1500 : 4000) + Math.random() * 5000);
    };
    next(true);
    return () => window.clearTimeout(timer);
  }, [reduced, lite]);

  return (
    <span className="ibox-jacket size-full">
      <span className="ibox-jacket-body" style={{ width: `min(72cqw, calc(80cqh * ${aspect}))`, aspectRatio: String(aspect) }}>
        <span aria-hidden className="ibox-jacket-shadow" />
        <span key={trick?.id ?? 0} className={`ibox-jacket-trick ${trick ? `ibox-jacket-${trick.kind}` : ""}`}>
          <span className="ibox-jacket-card">
            {/* face avant en premier : c'est elle qui s'envole vers la fiche (CoverFlight) */}
            <span className="ibox-jacket-front">
              <CoverImage game={game} className="size-full" rounded="rounded-[0.55rem]" sheen={false} thumb={480} />
            </span>
            {/* dos : la même jaquette, assombrie, vue pendant un tour */}
            <span aria-hidden className="ibox-jacket-back">
              <CoverImage game={game} className="size-full" rounded="rounded-[0.55rem]" sheen={false} thumb={480} />
            </span>
          </span>
        </span>
      </span>
    </span>
  );
}
