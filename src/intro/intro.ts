/**
 * Intro d'iBox au lancement (« Le couvercle ») : la boîte s'ouvre sur la petite phrase de
 * piano, des jaquettes en sortent puis y rentrent avec le mot « iBox », le couvercle
 * retombe et la boîte s'ouvre sur la bibliothèque.
 *
 * - Jouée une fois par lancement : `public/intro-splash.js` pose le fond sombre avant tout
 *   rendu et ne le fait que dans la fenêtre principale, hors rechargement (sessionStorage).
 * - Pas d'intro si iBox démarre dans la zone de notification, ni en mouvement réduit.
 * - Clic, touche ou bouton de manette : on passe (ouverture accélérée, son en fondu) ; ces
 *   gestes ne vont pas à la bibliothèque derrière.
 * - Hors React, en SVG ; chaque image est une fonction du temps du son (`timeline.ts`).
 */
import introUrl from "../assets/intro/intro.m4a";
import { useSettings } from "../services/settings";
import { isTauri } from "../services/native";
import { padCapture } from "../input/gamepad";
import { music } from "../services/music";
import {
  START, REVEAL, SKIP_REVEAL,
  boxPose, lidPose, innerLight, haloOpacity, casePose, letterPose, revealProgress, bump,
} from "./timeline";

export const INTRO_CLASS = "ibox-intro";
const PLAYED_KEY = "ibox.introPlayed";
const NS = "http://www.w3.org/2000/svg";
const INK = "#48262C";
const RIM = "M239 77 Q256 68 273 77 L445 167 Q462 176 455 190 Q452 196 444 200 L273 290 Q256 299 239 290 L68 200 Q51 191 57 177 Q60 171 68 167 Z";
const BODY = "M57 181 L455 181 L437 331 Q436 347 421 356 L273 436 Q256 445 239 436 L91 356 Q76 347 75 331 Z";
const OPENING = "M246 106 Q256 101 266 106 L408 180 Q416 184 408 188 L266 263 Q256 268 246 263 L104 188 Q96 184 104 180 Z";
/** Échelle du logo dans la scène (1600 × 900). */
const S = 0.8;
/** Volume de l'intro par rapport au volume des sons d'interface (0,6 par défaut → 0,3). */
const LEVEL = 0.5;

// ---------- jaquettes : boîtiers simples, une illustration chacun ----------
type Art = (w: number, h: number, id: string) => string;
const ART: Art[] = [
  (w, h, id) => `
    <defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF7A6B"/><stop offset=".55" stop-color="#FFB27A"/><stop offset="1" stop-color="#FFE0A3"/></linearGradient></defs>
    <rect width="${w}" height="${h}" fill="url(#${id}s)"/>
    <circle cx="${w * 0.62}" cy="${h * 0.5}" r="${w * 0.2}" fill="#FFF1C9"/>
    <path d="M0 ${h * 0.72} L${w * 0.28} ${h * 0.5} L${w * 0.5} ${h * 0.68} L${w * 0.74} ${h * 0.46} L${w} ${h * 0.7} V${h} H0Z" fill="#7B3B5E"/>
    <path d="M0 ${h * 0.86} L${w * 0.35} ${h * 0.7} L${w * 0.7} ${h * 0.84} L${w} ${h * 0.76} V${h} H0Z" fill="#4E2547"/>`,
  (w, h, id) => `
    <defs><linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1D1846"/><stop offset="1" stop-color="#6A3BB8"/></linearGradient></defs>
    <rect width="${w}" height="${h}" fill="url(#${id}s)"/>
    ${[[0.15, 0.2], [0.8, 0.15], [0.3, 0.82], [0.85, 0.7], [0.55, 0.1], [0.1, 0.6]].map(([x, y]) => `<circle cx="${w * x}" cy="${h * y}" r="1.4" fill="#fff" opacity=".85"/>`).join("")}
    <circle cx="${w * 0.5}" cy="${h * 0.5}" r="${w * 0.26}" fill="#5FD0C4"/>
    <path d="M${w * 0.24} ${h * 0.5} a${w * 0.26} ${w * 0.26} 0 0 0 ${w * 0.52} 0" fill="#3BA79C"/>
    <ellipse cx="${w * 0.5}" cy="${h * 0.5}" rx="${w * 0.44}" ry="${w * 0.09}" fill="none" stroke="#FFD27A" stroke-width="3" transform="rotate(-16 ${w * 0.5} ${h * 0.5})"/>`,
  (w, h, id) => `
    <defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6EC3FF"/><stop offset="1" stop-color="#D8F1FF"/></linearGradient></defs>
    <rect width="${w}" height="${h}" fill="url(#${id}s)"/>
    <circle cx="${w * 0.78}" cy="${h * 0.22}" r="${w * 0.11}" fill="#FFE27A"/>
    <path d="M${w * 0.12} ${h * 0.36} q4 -8 10 -3 q5 -7 12 0 q6 1 3 6 h-26 q-3 -2 1 -3z" fill="#fff"/>
    <ellipse cx="${w * 0.2}" cy="${h * 0.92}" rx="${w * 0.7}" ry="${h * 0.32}" fill="#5DBB63"/>
    <ellipse cx="${w * 0.95}" cy="${h}" rx="${w * 0.7}" ry="${h * 0.3}" fill="#3E9B4F"/>`,
  (w, h, id) => `
    <defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#123A4C"/><stop offset="1" stop-color="#2E8A86"/></linearGradient></defs>
    <rect width="${w}" height="${h}" fill="url(#${id}s)"/>
    <circle cx="${w * 0.7}" cy="${h * 0.25}" r="${w * 0.13}" fill="#F4F1D8"/>
    ${[[0.08, 0.62, 0.2], [0.3, 0.56, 0.24], [0.55, 0.64, 0.2], [0.78, 0.58, 0.24], [0.98, 0.66, 0.18]].map(([x, y, s]) => `<path d="M${w * x} ${h * y} l${w * s * 0.55} ${h * 0.42} h${-w * s * 1.1}z" fill="#0B2A33"/>`).join("")}
    <rect y="${h * 0.9}" width="${w}" height="${h * 0.1}" fill="#0B2A33"/>`,
  (w, h, id) => `
    <defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF8FA3"/><stop offset=".5" stop-color="#FFC1A1"/><stop offset=".5" stop-color="#2F6FB0"/><stop offset="1" stop-color="#173E73"/></linearGradient></defs>
    <rect width="${w}" height="${h}" fill="url(#${id}s)"/>
    <circle cx="${w * 0.5}" cy="${h * 0.5}" r="${w * 0.2}" fill="#FFE9B8"/>
    <rect y="${h * 0.5}" width="${w}" height="${h * 0.5}" fill="url(#${id}s)"/>
    ${[0.58, 0.66, 0.75, 0.85].map((y, i) => `<rect x="${w * (0.34 + i * 0.03)}" y="${h * y}" width="${w * (0.32 - i * 0.06)}" height="2.5" rx="1.25" fill="#FFE9B8" opacity="${0.7 - i * 0.12}"/>`).join("")}`,
];

function gameCase(i: number): string {
  const id = `ibox-intro-case${i}`;
  const w = 80;
  const h = 108;
  const x0 = -w / 2;
  const y0 = -h / 2;
  return `
    <rect x="${x0 + 2}" y="${y0 + 7}" width="${w}" height="${h}" rx="10" fill="#000" opacity=".3"/>
    <clipPath id="${id}c"><rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="9"/></clipPath>
    <g clip-path="url(#${id}c)">
      <g transform="translate(${x0} ${y0})">${ART[i](w, h, id)}</g>
      <rect x="${x0}" y="${y0}" width="9" height="${h}" fill="#000" opacity=".2"/>
      <rect x="${x0 + 9}" y="${y0}" width="1.6" height="${h}" fill="#fff" opacity=".25"/>
      <path d="M${x0 + w * 0.45} ${y0} H${x0 + w} V${y0 + h * 0.42}Z" fill="#fff" opacity=".1"/>
    </g>
    <rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="9" fill="none" stroke="${INK}" stroke-width="5"/>`;
}

const SCENE = `
<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
  <defs>
    <path id="ibox-intro-rim" d="${RIM}"/>
    <clipPath id="ibox-intro-body"><path d="${BODY}"/></clipPath>
    <clipPath id="ibox-intro-open"><path d="${OPENING}"/></clipPath>
    <clipPath id="ibox-intro-left"><rect x="0" y="0" width="256" height="512"/></clipPath>
    <clipPath id="ibox-intro-right"><rect x="256" y="0" width="256" height="512"/></clipPath>
    <radialGradient id="ibox-intro-halo"><stop offset="0" stop-color="#FF8E7A" stop-opacity=".5"/><stop offset=".5" stop-color="#E0564C" stop-opacity=".14"/><stop offset="1" stop-color="#E0564C" stop-opacity="0"/></radialGradient>
    <radialGradient id="ibox-intro-shadow"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <radialGradient id="ibox-intro-floor" cx="256" cy="200" r="170" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#FFF4EC"/><stop offset=".5" stop-color="#FFC2AE" stop-opacity=".7"/><stop offset="1" stop-color="#FF9A85" stop-opacity="0"/></radialGradient>
    <linearGradient id="ibox-intro-lid" x1="0" y1="68" x2="0" y2="299" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#FF9A88"/><stop offset="1" stop-color="#FF7F6D"/></linearGradient>
    <linearGradient id="ibox-intro-panel" x1="0" y1="110" x2="0" y2="260" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#FFAE9E" stop-opacity=".55"/><stop offset="1" stop-color="#FFAE9E" stop-opacity="0"/></linearGradient>
  </defs>
  <g transform="translate(800 400)">
    <circle data-k="halo" cx="0" cy="-52" r="360" fill="url(#ibox-intro-halo)"/>
    <ellipse data-k="shadow" cx="0" cy="98" rx="185" ry="22" fill="url(#ibox-intro-shadow)"/>
    <g data-k="logo">
      <g clip-path="url(#ibox-intro-body)">
        <path fill="#F2695D" d="M45 170 H256 V450 H45 Z"/>
        <path fill="#D94A48" d="M256 170 H467 V450 H256 Z"/>
        <path d="M256 276 V440" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/>
      </g>
      <path d="${BODY}" fill="none" stroke="${INK}" stroke-width="12" stroke-linejoin="round"/>
      <use href="#ibox-intro-rim" fill="#FF8876" stroke="${INK}" stroke-width="12" stroke-linejoin="round"/>
      <g clip-path="url(#ibox-intro-open)">
        <path fill="#C64643" d="M90 97 H256 V280 H90 Z"/>
        <path fill="#A33538" d="M256 97 H425 V280 H256 Z"/>
        <path d="M91 270 L256 190 L421 270 L256 350 Z" fill="#E65A51"/>
        <path d="M256 106 V190" stroke="#873134" stroke-width="5" stroke-linecap="round"/>
        <rect data-k="floor" x="60" y="80" width="400" height="220" fill="url(#ibox-intro-floor)" opacity="0"/>
      </g>
      <path d="${OPENING}" fill="none" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
      <image data-k="seam" x="0" y="20" width="512" height="330" opacity="0"/>
      <g data-k="lid">
        <g transform="translate(0 22)">
          <use href="#ibox-intro-rim" fill="#EE6257" clip-path="url(#ibox-intro-left)"/>
          <use href="#ibox-intro-rim" fill="#C8403E" clip-path="url(#ibox-intro-right)"/>
          <use href="#ibox-intro-rim" fill="none" stroke="${INK}" stroke-width="12" stroke-linejoin="round"/>
          <path d="M256 280 V296" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>
        </g>
        <use href="#ibox-intro-rim" fill="url(#ibox-intro-lid)" stroke="${INK}" stroke-width="12" stroke-linejoin="round"/>
        <use href="#ibox-intro-rim" fill="url(#ibox-intro-panel)" transform="translate(256 184) scale(.72) translate(-256 -184)"/>
      </g>
      <circle data-k="anchor" cx="256" cy="186" r="1" fill="none"/>
    </g>
    <g data-k="fx">
      <image data-k="cone" x="-120" y="-560" width="752" height="780" preserveAspectRatio="none" opacity="0"/>
      ${ART.map((_, i) => `<g data-k="case${i}" opacity="0">${gameCase(i)}</g>`).join("")}
    </g>
    <g data-k="word"></g>
  </g>
</svg>`;

// ---------- lumières floutées une fois, puis seulement déplacées ----------
function bakeCone(): string {
  const c = document.createElement("canvas");
  c.width = 752;
  c.height = 780;
  const g = c.getContext("2d");
  if (!g) return "";
  const gr = g.createLinearGradient(0, 750, 0, 40);
  gr.addColorStop(0, "rgba(255,230,218,.8)");
  gr.addColorStop(0.4, "rgba(255,198,180,.28)");
  gr.addColorStop(1, "rgba(255,198,180,0)");
  g.filter = "blur(16px)";
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(238, 750);
  g.lineTo(514, 750);
  g.lineTo(680, 40);
  g.lineTo(72, 40);
  g.closePath();
  g.fill();
  return c.toDataURL();
}
function bakeSeam(): string {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 660;
  const g = c.getContext("2d");
  if (!g) return "";
  g.scale(2, 2);
  g.translate(0, -20);
  g.filter = "blur(7px)";
  g.strokeStyle = "#FFD5C6";
  g.lineWidth = 16;
  g.lineJoin = "round";
  g.stroke(new Path2D(RIM));
  return c.toDataURL();
}

// ---------- son ----------
interface IntroAudio {
  ctx: AudioContext;
  gain: GainNode;
  /** Instant du contexte où le son (à START dans le fichier) commence. */
  t0: number;
}
async function loadAudio(level: number): Promise<{ ctx: AudioContext; buffer: AudioBuffer } | null> {
  if (level <= 0 || typeof AudioContext === "undefined") return null;
  try {
    const ctx = new AudioContext({ latencyHint: "interactive" });
    const buffer = await ctx.decodeAudioData(await (await fetch(introUrl)).arrayBuffer());
    if (ctx.state === "suspended") await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 300))]);
    // son refusé par le WebView sans geste : l'intro se joue en silence
    if (ctx.state !== "running") {
      void ctx.close();
      return null;
    }
    return { ctx, buffer };
  } catch (error) {
    console.warn("Intro : son indisponible", error);
    return null;
  }
}

const reducedMotion = () =>
  useSettings.getState().motion === "reduced" ||
  (useSettings.getState().motion === "system" && typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);

async function shellVisible(): Promise<boolean> {
  if (document.hidden) return false;
  if (!isTauri()) return true;
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    return await invoke<boolean>("shell_visible");
  } catch {
    return true;
  }
}

/** Fond sombre posé par `public/intro-splash.js` : l'intro est attendue à ce lancement. */
export const introPending = () => typeof document !== "undefined" && document.documentElement.classList.contains(INTRO_CLASS);

/** Lance l'intro si elle est attendue. Se termine seule (ou quand on la passe) ; ne lève jamais. */
export async function playIntro(): Promise<void> {
  if (!introPending()) return;
  const cleanups: (() => void)[] = [];
  try {
    await run(cleanups);
  } catch (error) {
    console.error("Intro", error);
  } finally {
    // quoi qu'il arrive, la bibliothèque reste accessible
    document.documentElement.classList.remove(INTRO_CLASS);
    for (const fn of cleanups.splice(0)) fn();
  }
}

async function run(cleanups: (() => void)[]): Promise<void> {
  const root = document.documentElement;
  try {
    sessionStorage.setItem(PLAYED_KEY, "1");
  } catch {
    /* stockage indisponible : l'intro se rejouera au rechargement, sans gravité */
  }
  if (reducedMotion() || !(await shellVisible())) {
    root.classList.remove(INTRO_CLASS);
    return;
  }

  // ---- scène ----
  const layer = document.createElement("div");
  layer.className = "ibox-intro-layer";
  layer.setAttribute("aria-hidden", "true");
  layer.innerHTML = SCENE;
  document.body.appendChild(layer);
  cleanups.push(() => layer.remove());
  root.classList.remove(INTRO_CLASS);
  const q = (k: string) => layer.querySelector(`[data-k="${k}"]`) as SVGGraphicsElement;
  const el = {
    halo: q("halo"), shadow: q("shadow"), logo: q("logo"), floor: q("floor"), seam: q("seam"), lid: q("lid"),
    anchor: q("anchor"), fx: q("fx"), cone: q("cone"), word: q("word"),
    cases: ART.map((_, i) => q(`case${i}`)),
  };
  el.cone.setAttribute("href", bakeCone());
  el.seam.setAttribute("href", bakeSeam());

  // gestes pris par l'intro, pas par la bibliothèque derrière
  if (!padCapture.active) {
    padCapture.active = true;
    cleanups.push(() => (padCapture.active = false));
  }
  const restoreAmbience = music.duck();
  cleanups.push(() => window.setTimeout(restoreAmbience, 900));

  // ---- son et police (au plus 1,2 s d'attente, sinon l'intro part sans) ----
  const { soundEnabled, soundVolume } = useSettings.getState();
  const level = soundEnabled ? soundVolume * LEVEL : 0;
  const font = document.fonts?.load('112px "Cal Sans"').catch(() => undefined);
  const [loaded] = await Promise.race([
    Promise.all([loadAudio(level), font]),
    new Promise<[null, undefined]>((r) => setTimeout(() => r([null, undefined]), 1200)),
  ]);

  // mot « iBox », lettre par lettre en gardant l'approche de la police
  const letters = layoutWord(el.word);

  let audio: IntroAudio | null = null;
  if (loaded) {
    const gain = loaded.ctx.createGain();
    gain.gain.value = level;
    gain.connect(loaded.ctx.destination);
    const src = loaded.ctx.createBufferSource();
    src.buffer = loaded.buffer;
    src.connect(gain);
    const t0 = loaded.ctx.currentTime + 0.05;
    src.start(t0, START);
    audio = { ctx: loaded.ctx, gain, t0 };
    src.onended = () => void loaded.ctx.close();
  }
  const perf0 = performance.now() + 50;
  const now = () =>
    audio
      ? START + audio.ctx.currentTime - audio.t0 - (audio.ctx.outputLatency || audio.ctx.baseLatency || 0)
      : START + (performance.now() - perf0) / 1000;

  // ---- passer ----
  let skippedAt: number | null = null;
  const skip = () => {
    if (skippedAt !== null) return;
    const T = Math.max(START, now());
    if (T >= REVEAL[0]) return;
    skippedAt = T;
    if (audio) {
      const t = audio.ctx.currentTime;
      audio.gain.gain.cancelScheduledValues(t);
      audio.gain.gain.setValueAtTime(audio.gain.gain.value, t);
      audio.gain.gain.linearRampToValueAtTime(0, t + 0.45);
    }
  };
  const swallow = (e: Event) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    skip();
  };
  const events = ["keydown", "pointerdown", "wheel", "contextmenu"] as const;
  for (const type of events) window.addEventListener(type, swallow, { capture: true, passive: false });
  cleanups.push(() => {
    for (const type of events) window.removeEventListener(type, swallow, { capture: true });
  });
  // boutons déjà enfoncés au lancement : on attend qu'ils soient relâchés
  const held = new Set<string>();
  const padPressed = (snapshot: boolean) => {
    if (typeof navigator === "undefined" || !navigator.getGamepads) return false;
    let pressed = false;
    for (const pad of navigator.getGamepads()) {
      if (!pad) continue;
      pad.buttons.forEach((b, i) => {
        const key = `${pad.index}:${i}`;
        if (!b.pressed) held.delete(key);
        else if (snapshot) held.add(key);
        else if (!held.has(key)) pressed = true;
      });
    }
    return pressed;
  };
  padPressed(true);

  await new Promise<void>((done) => {
    const frame = () => {
      const T = Math.max(START, now());
      if (padPressed(false)) skip();
      render(T);
      const end = skippedAt !== null ? skippedAt + SKIP_REVEAL : REVEAL[1];
      if (T >= end + 0.02) return done();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });

  // fin : la bibliothèque est là (nettoyage dans `playIntro`), la résonance du piano s'éteint seule

  function render(T: number) {
    const set = (e: Element, k: string, v: string | number) => e.setAttribute(k, String(v));
    const box = boxPose(T);
    const s = S * box.scale;
    const logoTf = (sx = 1, sy = 1) => `translate(0 ${94 + box.y}) scale(${s * sx} ${s * sy}) translate(-256 -440)`;
    set(el.logo, "transform", logoTf(1 + 0.035 * box.squash, 1 - 0.06 * box.squash));
    set(el.logo, "opacity", box.opacity);
    set(el.fx, "transform", logoTf());
    set(el.shadow, "opacity", box.opacity);
    set(el.shadow, "transform", `scale(${1 + 0.04 * box.squash} 1)`);
    set(el.halo, "opacity", haloOpacity(T, box.opacity));
    set(el.halo, "r", 360 + 50 * bump(T - 2.55, 0.35));

    const lid = lidPose(T);
    set(el.lid, "transform", `translate(0 ${lid.y}) translate(256 190) rotate(${lid.rotate}) scale(${lid.scale}) translate(-256 -190)`);
    set(el.lid, "opacity", lid.opacity);
    set(el.seam, "opacity", lid.seam);
    set(el.seam, "transform", `translate(0 ${Math.min(0, lid.y + 12) * 0.5})`);

    const light = innerLight(T);
    set(el.floor, "opacity", light.floor);
    set(el.cone, "opacity", light.cone);
    set(el.cone, "transform", `translate(256 190) scale(${light.coneX} ${light.coneY}) translate(-256 -190)`);

    el.cases.forEach((c, i) => {
      const p = casePose(T, i);
      set(c, "transform", `translate(${p.x} ${p.y}) rotate(${p.rotate}) scale(${p.scale})`);
      set(c, "opacity", p.opacity);
    });

    const openY = 94 + box.y + (196 - 440) * s;
    letters.forEach((L, i) => {
      const p = letterPose(T, i, L.cx, openY);
      set(L.el, "transform", `translate(${p.x} ${p.y}) rotate(${p.rotate}) scale(${p.scale}) translate(${-L.w / 2} 40)`);
      set(L.el, "opacity", p.opacity);
    });

    // la boîte s'ouvre sur la bibliothèque : trou circulaire qui grandit depuis son ouverture
    const ex = revealProgress(T, skippedAt);
    if (ex > 0) {
      const r = el.anchor.getBoundingClientRect();
      const R = ex * Math.hypot(innerWidth, innerHeight) * 1.1;
      const soft = 26 * (1 - ex) + 2;
      const mask = `radial-gradient(circle at ${r.x}px ${r.y}px, transparent ${Math.max(0, R - soft)}px, #000 ${R}px)`;
      layer.style.webkitMaskImage = mask;
      layer.style.maskImage = mask;
    }
  }
}

function layoutWord(group: SVGGElement | SVGGraphicsElement): { el: SVGTextElement; w: number; cx: number }[] {
  const word = "iBox";
  const meas = document.createElementNS(NS, "text");
  meas.setAttribute("font-size", "112");
  meas.setAttribute("font-family", '"Cal Sans"');
  meas.setAttribute("y", "-3000");
  group.appendChild(meas);
  const width = (t: string) => {
    meas.textContent = t;
    return t ? meas.getComputedTextLength() : 0;
  };
  const W = width(word);
  const out = [...word].map((ch, i) => {
    const x0 = width(word.slice(0, i));
    const x1 = width(word.slice(0, i + 1));
    const t = document.createElementNS(NS, "text");
    t.setAttribute("font-size", "112");
    t.setAttribute("font-family", '"Cal Sans"');
    t.setAttribute("fill", "#F8F7F3");
    t.setAttribute("opacity", "0");
    t.textContent = ch;
    group.appendChild(t);
    return { el: t, w: x1 - x0, cx: x0 + (x1 - x0) / 2 - W / 2 };
  });
  meas.remove();
  return out;
}
