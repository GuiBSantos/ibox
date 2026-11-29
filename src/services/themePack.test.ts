import { describe, expect, it, vi } from "vitest";

vi.mock("./sound", () => ({ sound: { registerSoundFile: vi.fn(), clearSoundFiles: vi.fn() }, SOUND_CUES: ["move", "select", "launch"] }));
vi.mock("./settings", () => ({ useSettings: { getState: () => ({ appTheme: "wii" }) } }));
vi.mock("./native", () => ({ isTauri: () => false }));
vi.mock("./music", () => ({ music: { setTrack: vi.fn(async () => undefined), duck: () => () => undefined } }));

const { parseManifest } = await import("./themePack");

describe("pack de thème local", () => {
  it("lit un pack.json complet", () => {
    const m = parseManifest(JSON.stringify({
      name: "Essai",
      theme: "wii",
      images: { clock0: "images/0.png", channelEmpty: ["a.png", "b.png"] },
      sounds: { move: "sounds/m.wav" },
      cursor: { default: { file: "cursor/hand.png", x: 9, y: 0 } },
    }))!;
    expect(m.name).toBe("Essai");
    expect(m.theme).toBe("wii");
    expect(m.images).toEqual({ clock0: "images/0.png", channelEmpty: ["a.png", "b.png"] });
    expect(m.sounds).toEqual({ move: "sounds/m.wav" });
    expect(m.cursor?.default).toEqual({ file: "cursor/hand.png", x: 9, y: 0 });
  });

  it("ignore ce qu'il ne connaît pas, sans casser", () => {
    const m = parseManifest(JSON.stringify({
      images: { inconnu: "x.png", clock1: 42, arrowLeft: "" },
      sounds: { klaxon: "k.wav", select: "s.wav" },
      cursor: { default: { file: "c.png", x: 9999 } },
    }))!;
    expect(m.name).toBe("Pack de thème");
    expect(m.theme).toBeUndefined();
    expect(m.images).toEqual({});
    expect(m.sounds).toEqual({ select: "s.wav" });
    expect(m.cursor?.default).toEqual({ file: "c.png", x: 0, y: 0 });
  });

  it("lit les moments de l'accueil (arrivée, onglets)", () => {
    const m = parseManifest(JSON.stringify({ events: { arrive: "a.wav", tabHome: "Home Button/0.wav", tabConsoles: "Home Button/1.wav", inconnu: "x.wav" } }))!;
    expect(m.events).toEqual({ arrive: "a.wav", tabHome: "Home Button/0.wav", tabConsoles: "Home Button/1.wav" });
  });

  it("lit les jingles d'écran, en ignorant les clés douteuses", () => {
    const m = parseManifest(JSON.stringify({ jingles: { settings: "music/t.mp3", friends: "music/m.mp3", "../x": "y.mp3", vide: "" } }))!;
    expect(m.jingles).toEqual({ settings: "music/t.mp3", friends: "music/m.mp3" });
  });

  it("refuse un pack.json illisible", () => {
    expect(parseManifest("pas du json")).toBeNull();
    expect(parseManifest("42")).toBeNull();
  });
});
