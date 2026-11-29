import { describe, expect, it } from "vitest";
import { pluginText, type PluginView } from "./plugins";
import { preview } from "./plugins.preview";

describe("plugin catalogue languages", () => {
  it("uses Portuguese and Japanese descriptions for both preview plugins", async () => {
    const { plugins } = await preview("plugins_list");
    const music = plugins.find((p) => p.id === "music-in-the-box")!;
    const hello = plugins.find((p) => p.id === "hello-box")!;
    expect(pluginText(music, "description", "pt-BR")).toBe("Controle o YouTube Music sem sair do jogo.");
    expect(pluginText(music, "description", "ja")).toBe("ゲーム中にYouTube Musicを操作できます。");
    expect(pluginText(hello, "description", "pt-BR")).toBe("Plugin de demonstração: um painel que mostra a música em reprodução.");
    expect(pluginText(hello, "description", "ja")).toBe("デモ用プラグイン：再生中の曲を表示するパネル。");
    expect(pluginText(music, "notes", "pt-BR")).toMatch(/^Primeira versão:/);
    expect(pluginText(music, "notes", "ja")).toMatch(/^初回リリース/);
    expect(pluginText(music, "name", "ja")).toBe("Music in the Box");
  });

  it("retains English and legacy text when a plugin has no matching translation", () => {
    const plugin: PluginView = {
      id: "legacy", name: "Legacy", description: "Description originale",
      author: { name: "Author" }, permissions: [], update: false,
    };
    expect(pluginText(plugin, "description", "pt-BR")).toBe("Description originale");
    plugin.i18n = { en: { description: "English fallback" } };
    expect(pluginText(plugin, "description", "ja")).toBe("English fallback");
  });
});
