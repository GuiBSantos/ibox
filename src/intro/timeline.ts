/**
 * Intro d'iBox, « Le couvercle » : tout le mouvement en fonctions pures du temps de la
 * musique (secondes dans `assets/intro/intro.m4a`). Chaque image se calcule exactement,
 * quelle que soit la cadence : l'animation reste calée sur le son même si une image saute.
 *
 * Repères du piano : quatre notes douces, l'accord, trois notes, la note où le couvercle
 * retombe. Coordonnées du logo : celles de `public/logo.svg` (512 × 512).
 */

export const SOFT = [1.21, 1.41, 1.74, 1.85] as const;
export const HIT = 2.55;
export const N2 = 2.68;
export const N3 = 2.8;
export const N4 = 3.09;
export const LAND = 4.67;
/** Silence du début du fichier, sauté. */
export const START = 0.6;
/** L'ouverture sur la bibliothèque. */
export const REVEAL = [5.02, 5.85] as const;
/** Passer l'intro : durée de l'ouverture accélérée. */
export const SKIP_REVEAL = 0.5;

// ---------- courbes ----------
export const cl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const seg = (t: number, a: number, b: number) => cl((t - a) / (b - a));
export const lerp = (a: number, b: number, x: number) => a + (b - a) * x;
export const eo3 = (x: number) => 1 - (1 - x) ** 3;
export const eio = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
export const smooth = (x: number) => x * x * x * (x * (6 * x - 15) + 10);
/** Ressort amorti de 0 vers 1 (forme exacte : aucune intégration image par image). */
export function spring(t: number, f = 1.8, z = 0.5): number {
  if (t <= 0) return 0;
  const w = 2 * Math.PI * f;
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
}
/** Sinusoïde amortie partant de 0 (écrasement après un choc). */
export const kick = (t: number, f = 2.5, z = 0.3) =>
  t <= 0 ? 0 : Math.exp(-z * 2 * Math.PI * f * t) * Math.sin(2 * Math.PI * f * Math.sqrt(1 - z * z) * t);
/** Bosse douce : 0, 1 à `d`, puis retour vers 0. */
export const bump = (t: number, d = 0.3) => (t <= 0 ? 0 : (t / d) * Math.exp(1 - t / d));
export const bez = (a: number, c: number, b: number, t: number) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * c + t * t * b;
export const cub = (a: number, c1: number, c2: number, b: number, t: number) => {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * c1 + 3 * u * t * t * c2 + t * t * t * b;
};

// ---------- la boîte ----------
export interface BoxPose {
  /** Décalage vertical et échelle du logo (en plus de l'échelle de base). */
  y: number;
  scale: number;
  /** Écrasement : > 0 tassé, < 0 étiré. */
  squash: number;
  opacity: number;
}
export function boxPose(T: number): BoxPose {
  const pin = spring(T - 0.62, 1.4, 0.62);
  const pre = eio(seg(T, 2.36, HIT));
  const rel = T > HIT ? spring(T - HIT, 2.6, 0.32) : 0;
  return {
    y: lerp(30, 0, pin),
    scale: lerp(0.92, 1, pin),
    squash: pre * (1 - rel) - 0.5 * kick(T - LAND, 2.8, 0.34),
    opacity: eo3(seg(T, 0.62, 1.05)),
  };
}

// ---------- le couvercle ----------
export interface LidPose {
  y: number;
  rotate: number;
  scale: number;
  opacity: number;
  /** Lumière qui passe sous le couvercle. */
  seam: number;
}
/** Toutes les composantes sont continues dans le temps : aucun saut à l'accord ni à l'atterrissage. */
export function lidPose(T: number): LidPose {
  let y = -12;
  let rotate = 0;
  let scale = 1.035;
  let opacity = 1;
  let seam = 0;
  // petits sauts sur les notes douces, la lumière passe par l'entrebâillement
  SOFT.forEach((n, i) => {
    const u = (T - n) / 0.18;
    if (u > 0 && u < 1) {
      const h = Math.sin(Math.PI * u) ** 2;
      y -= [7, 9, 12, 15][i] * h;
      rotate += (i % 2 ? 1 : -1) * [1.1, 1.5, 1.9, 2.4][i] * h;
      seam = Math.max(seam, [0.35, 0.5, 0.7, 0.9][i] * h);
    }
  });
  const pre = eio(seg(T, 2.36, HIT));
  const release = smooth(seg(T, HIT, HIT + 0.14));
  y += 4 * pre * (1 - release);
  seam = Math.max(seam, 0.5 * pre * (1 - release));
  if (T < 4.3) {
    // s'élève en douceur (amortissement critique : part à l'arrêt, ne dépasse jamais),
    // s'incline et s'efface dans le noir
    const t = Math.max(0, T - HIT);
    const w = 6.2;
    const p = 1 - (1 + w * t) * Math.exp(-w * t);
    const away = smooth(seg(T, 2.75, 3.6));
    y += -318 * p - 70 * away;
    rotate += -9 * p;
    scale = 1.035 * lerp(1, 0.8, p) * lerp(1, 0.82, away);
    opacity = 1 - away;
  } else {
    // revient du même endroit et retombe sur la note de 4,67 s
    const u = seg(T, 4.3, LAND);
    y = lerp(-390, -12, u * u);
    rotate = lerp(-7, 0, eo3(u));
    scale = 1.035 * lerp(0.66, 1, eo3(u));
    opacity = eo3(seg(T, 4.3, 4.45));
    if (T > LAND) {
      y -= 8 * bump(T - LAND, 0.07) * Math.exp(-(T - LAND) * 2);
      rotate = 1.5 * kick(T - LAND, 2.8, 0.42);
    }
    seam = 0.55 * bump(T - LAND, 0.06) + 0.9 * bump(T - 4.95, 0.16);
  }
  return { y, rotate, scale, opacity, seam: Math.min(1, seam) };
}

/** Lumière de l'intérieur (fond de la boîte, faisceau) pendant que la boîte est ouverte. */
export function innerLight(T: number): { floor: number; cone: number; coneX: number; coneY: number } {
  const open = T > HIT ? 1 - smooth(seg(T, 4.0, 4.45)) : 0;
  return {
    floor: Math.min(1, (0.85 * bump(T - HIT, 0.25) + 0.4 * seg(T, HIT, HIT + 0.2)) * open),
    cone: Math.min(1, (0.55 * bump(T - 2.5, 0.3) + 0.2 * seg(T, 2.5, 2.7) + 0.12 * bump(T - N4, 0.2)) * open),
    coneX: lerp(0.75, 1, eo3(seg(T, 2.5, 3))),
    coneY: lerp(0.25, 1, eo3(seg(T, 2.5, 3.2))),
  };
}

export const haloOpacity = (T: number, fadeIn: number) =>
  0.55 * fadeIn + 0.45 * bump(T - HIT, 0.32) - 0.15 * seg(T, 3.6, 4.4) + 0.2 * bump(T - 4.95, 0.2);

// ---------- les jaquettes ----------
export const CASE_ANGLES = [-58, -29, 0, 29, 58] as const;
const CASE_LAUNCH = [N3, N2, HIT, N2, N3];
export interface CasePose {
  x: number;
  y: number;
  rotate: number;
  scale: number;
  opacity: number;
}
/** Sortent en éventail sur l'accord, flottent, puis rentrent (celles des bords d'abord). */
export function casePose(T: number, i: number): CasePose {
  const t0 = CASE_LAUNCH[i];
  if (T < t0) return { x: 256, y: 200, rotate: 0, scale: 0, opacity: 0 };
  const rad = (CASE_ANGLES[i] * Math.PI) / 180;
  const tx = 256 + Math.sin(rad) * 370;
  const ty = 120 - Math.cos(rad) * 320;
  const k = Math.abs(i - 2);
  const sp = spring(T - t0, 1.5, 0.5);
  let x = lerp(256, tx, sp);
  let y = lerp(200, ty, sp) - 70 * Math.sin(Math.PI * cl(sp));
  let scale = lerp(0.22, 1, cl(sp) + (sp - cl(sp)) * 0.3);
  let rotate = CASE_ANGLES[i] * 0.3 * sp;
  const bob = smooth(seg(T, t0 + 0.45, t0 + 1.1));
  y += 6 * Math.sin((T - t0) * 2.8 + i * 1.3) * bob;
  rotate += 2.2 * Math.sin((T - t0) * 2.2 + i) * bob;
  const b0 = 4.06 - k * 0.07;
  const back = eio(seg(T, b0, b0 + 0.48));
  x = bez(x, lerp(x, 256, 0.55), 256, back);
  y = bez(y, Math.min(y, 120) - 60, 196, back);
  scale = lerp(scale, 0.16, back * back);
  rotate = lerp(rotate, 0, back);
  return { x, y, rotate, scale: scale * 1.32, opacity: eo3(seg(T, t0, t0 + 0.1)) * (1 - seg(back, 0.72, 0.96)) };
}

// ---------- le mot « iBox » ----------
/**
 * Lettre `i` du mot (centre `cx`, ligne de base à 170 sous le centre de la scène) : arrive
 * sur la note de 3,09 s, puis le mot s'ouvre par le milieu, contourne la boîte et y plonge.
 */
export function letterPose(T: number, i: number, cx: number, openY: number): { x: number; y: number; rotate: number; scale: number; opacity: number } {
  const t0 = N4 + i * 0.05;
  const p = spring(T - t0, 1.9, 0.5);
  const y0 = 170 + lerp(40, 0, p);
  const order = [0, 2, 3, 1][i] ?? 0;
  const r0 = 3.98 + order * 0.05;
  const back = eio(seg(T, r0, r0 + 0.6));
  const side = cx < 0 ? -1 : 1;
  return {
    x: cub(cx, cx + side * 230, side * 250, 0, back),
    y: cub(y0, y0 + 10, -330, openY, back),
    rotate: side * 14 * Math.sin(Math.PI * back),
    scale: lerp(1, 0.12, back * back),
    opacity: eo3(seg(T, t0, t0 + 0.3)) * (1 - seg(back, 0.75, 0.96)),
  };
}

/** Ouverture sur la bibliothèque (0 → 1), accélérée si l'intro a été passée à `skippedAt`. */
export function revealProgress(T: number, skippedAt: number | null): number {
  const normal = eio(seg(T, REVEAL[0], REVEAL[1]));
  if (skippedAt === null) return normal;
  return Math.max(normal, eio(seg(T, skippedAt, skippedAt + SKIP_REVEAL)));
}
