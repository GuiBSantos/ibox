import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useSettings } from "@/services/settings";
import { useLibrary } from "@/services/library";
import { saved } from "@/services/saved";
import { sound } from "@/services/sound";
import { useNav } from "@/app/navigation";
import { Button, Segmented } from "@/components/ui/Button";
import { CUSTOMIZE_HOME } from "@/app/homeTab";
import { Group, Row } from "./ui";

// ——— Accueil ———

export function HomePage() {
  const s = useSettings();
  const go = useNav((n) => n.go);
  return (
    <>
      <Group title="Vos cases" icon="grid">
        <Row label="Déplacer, agrandir, ajouter ou retirer les cases de l'accueil">
          <Button variant="primary" icon="edit" onClick={() => { go({ name: "home" }); requestAnimationFrame(() => window.dispatchEvent(new Event(CUSTOMIZE_HOME))); }}>
            Personnaliser
          </Button>
        </Row>
        <Row label="Case Ma collection">
          <Segmented<"vitrine" | "shelves">
            label="Case Ma collection"
            value={s.collectionStyle ?? "vitrine"}
            onChange={(v) => s.set("collectionStyle", v)}
            options={[
              { value: "vitrine", label: "Vitrine 3D" },
              { value: "shelves", label: "Étagères" },
            ]}
          />
        </Row>
      </Group>
      <AnimatedStickers />
      <Group title="Horloge" icon="clock">
        <Row label="Format de l'heure">
          <Segmented<string>
            label="Format de l'heure"
            value={s.clock12h ? "12" : "24"}
            onChange={(v) => s.set("clock12h", v === "12")}
            options={[
              { value: "24", label: "24 h" },
              { value: "12", label: "12 h" },
            ]}
          />
        </Row>
      </Group>
    </>
  );
}

/**
 * Stickers animés des décorations (GIPHY) : la clé gratuite du joueur se règle ici, pas dans la
 * fenêtre de décoration ; la famille « Animés » n'y apparaît qu'une fois la clé enregistrée.
 */
function AnimatedStickers() {
  const native = useLibrary((l) => l.native);
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { invoke<boolean>("giphy_key_status").then(setHasKey, () => setHasKey(false)); }, []);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await invoke("provider_key_set", { provider: "giphy", key });
      setKey("");
      setHasKey(true);
      saved();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      sound.play("error");
    } finally { setBusy(false); }
  };
  return (
    <Group title="Stickers animés" icon="sparkle" note="Des personnages animés à poser sur l'accueil, avec une clé GIPHY gratuite : sur developers.giphy.com, connectez-vous, « Create an API Key », choisissez « API », puis collez la clé ici.">
      <Row label="Clé GIPHY" note={!native ? "Disponible dans l'application Windows." : hasKey ? "Clé enregistrée : les stickers animés sont proposés dans les décorations." : undefined}>
        <div className="flex items-center gap-2">
          <input
            data-focusable
            type="password"
            value={key}
            disabled={!native || busy}
            onChange={(e) => setKey(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && key.trim().length >= 16) { e.preventDefault(); void save(); } }}
            placeholder={hasKey ? "Remplacer la clé" : "Clé API GIPHY"}
            aria-label="Clé API GIPHY"
            className="ibox-focusable h-11 w-[16rem] rounded-full bg-cream-deep px-4 font-bold text-ink [--ring-radius:999px] disabled:opacity-50"
          />
          <Button icon="key" disabled={!native || busy || key.trim().length < 16} onClick={() => void save()}>Enregistrer</Button>
        </div>
      </Row>
      {error && <p role="alert" className="pb-3 text-[0.85rem] font-bold text-peach-deep">{error}</p>}
    </Group>
  );
}
