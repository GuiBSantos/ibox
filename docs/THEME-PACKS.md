# Packs de thème locaux

Un pack de thème local remplace des images, des sons et le curseur d'iBox par des fichiers pris
sur le PC de l'utilisateur. **iBox ne fournit, n'héberge et ne référence aucun pack** : il sait
seulement en charger un. Chacun reste responsable des fichiers qu'il y met.

Code : `src-tauri/src/theme_pack.rs` (installation, liste, lecture), `src/services/themePack.ts`
(manifeste, activation, application), `screens/settings/DisplayPage.tsx` (section Thème),
`components/home/ChannelHome.tsx` (images de l'accueil en chaînes).

## Installer, changer, revenir au thème par défaut

Paramètres › Apparence › **Thème** :

- « Ajouter un pack » › « Fichier .ibxpack… » (archive) ou « Dossier… ». iBox copie le pack dans
  `<données>/theme-packs/<id>/` et l'active ; l'original n'est pas touché. Réinstaller un pack de
  même `id` le remplace (pour une mise à jour, ou après avoir modifié le dossier).
- Une carte par pack installé (aperçu, nom, auteur, description) : un appui l'active. Plusieurs
  packs restent installés côte à côte ; un seul est actif à la fois, par profil (réglage `themePack`).
- « Par défaut » : iBox d'origine. Activer un pack prend le thème qu'il déclare et mémorise la
  palette d'avant (`paletteBeforePack`) ; revenir à « Par défaut » la rend. Passer d'un pack à
  l'autre retire d'abord tout ce que le précédent avait posé (sons, musique, curseur, jingles,
  images). Les palettes de couleurs sont masquées tant qu'un pack est actif.
- La corbeille d'une carte désinstalle le pack (s'il était actif : retour à « Par défaut »).

Une archive `.ibxpack` est un zip du dossier du pack : `pack.json` à sa racine, ou dans un seul
dossier de premier niveau. Limites : 160 Mo, 4 000 fichiers, 5 niveaux de sous-dossiers. Seuls
sont copiés les fichiers `json`, `png`, `jpg`, `jpeg`, `webp`, `gif`, `svg`, `wav`, `ogg`, `mp3`,
`m4a` ; liens, exécutables et chemins qui sortent du pack sont ignorés.

## `pack.json`

```json
{
  "id": "mon-pack",
  "name": "Mon pack",
  "author": "Moi",
  "description": "Ce que change le pack, en une ligne",
  "preview": "preview.png",
  "version": 1,
  "theme": "wii",
  "images": { "clock0": "images/clock/0.png", "channelEmpty": ["images/e1.png", "images/e2.png"] },
  "sounds": { "move": "sounds/move.wav", "launch": "sounds/start.wav" },
  "cursor": {
    "default": { "file": "cursor/hand.png", "x": 9, "y": 0 },
    "grab": { "file": "cursor/grab.png", "x": 24, "y": 20 }
  }
}
```

- `id` : minuscules, chiffres, tirets (48 caractères au plus) ; absent ou mal écrit : tiré du nom.
- `preview` : image de la carte dans les Paramètres (2:1 conseillé, par exemple 480 × 240) ;
  absente : la première chaîne vide, le fond ou la touche principale du pack.
- `theme` : thème d'iBox pris à l'activation (`theme/appThemes.ts`) ; absent : la palette reste.
- Les chemins sont relatifs au dossier du pack, avec `/`, sans `..`.
- Tout ce qui manque garde le rendu d'iBox ; une clé inconnue est ignorée.

### Images (`images`)

Utilisées par l'accueil en chaînes (thèmes `home: "channels"`).

| Emplacement | Rôle | Remarque |
|---|---|---|
| `background` | motif répété derrière les chaînes | 8 rem par tuile |
| `clock0` … `clock9`, `clockColon`, `clockAm`, `clockPm` | chiffres de l'horloge du socle | pochoirs : seule la transparence compte, la couleur vient du thème ; il faut les dix chiffres |
| `channelEmpty` | chaîne vide | une image, ou jusqu'à quatre pour une animation (coupée en mode performance et en mouvement réduit) |
| `channelShape` | forme exacte d'une chaîne | pochoir étiré sur la chaîne (avec `channelBorder`) |
| `channelBorder` | liseré d'une chaîne, et halo de sélection | pochoir, même cadrage que `channelShape` |
| `discWii`, `discGamecube` | disque qui tourne derrière la jaquette d'un jeu de cette console | image telle quelle |
| `arrowLeft`, `arrowRight` | flèches de page | images telles quelles |
| `buttonMain` | grande touche ronde de gauche (Paramètres) | image telle quelle, anneau du thème autour |
| `buttonMail` ou `buttonRound` | grande touche ronde de droite (Communauté) | image telle quelle |
| `iconMail` | pictogramme posé sur la touche de droite | pochoir |
| `iconCard` | réservé | |

### Sons (`sounds`)

Une cue d'interface (`SOUND_CUES` de `services/sound.ts` : `move`, `tap`, `select`, `confirm`,
`save`, `back`, `open`, `close`, `tab`, `view`, `home`, `settings`, `friends`, `bell`, `profile`,
`search`, `menu`, `enter`, `power`, `minimize`, `toggle`, `on`, `off`, `favorite`, `unfavorite`,
`delete`, `error`, `notify`, `message`, `success`, `launch`, `clip`…) → un fichier audio.

### Musique (`music`)

`menu` : piste jouée en boucle à la place de l'ambiance synthétisée des menus (mêmes fondus et
pauses, réglage « Ambiance sonore ») ; `startup` : jingle joué une fois par session (et quand on
choisit le thème) à l'arrivée sur l'accueil en chaînes, une fois l'intro d'iBox finie et « Qui joue ? »
passé.

### Moments (`events`)

`arrive` : son joué à l'arrivée dans l'écran ouvert depuis une chaîne (après l'appui, cue `enter`).
`tabHome`, `tabConsoles` : passage à l'onglet Accueil ou Consoles (clic ou LB / RB), à la place du
son des onglets (`tab`, gardé partout ailleurs).

### Jingles d'écran (`jingles`)

Nom d'écran (`community`, `settings`, `achievements`…), `friends` (tiroir des amis) ou
`collection` (chaîne « Ma collection ») → un fichier audio. Il part après le son du geste (la fin du
son d'arrivée dans une chaîne, sinon 160 ms après le clic), entre en fondu, sort en fondu avant sa
fin, et s'éteint en fondu si on quitte l'écran ou ferme le tiroir avant. La musique du menu se baisse
pendant ce temps.

### Curseur (`cursor`)

`default` (partout, sauf champs de texte) et `grab` (glisser-déposer des cases) : une image de
128 px au plus, et son point actif `x`, `y` en pixels.

## Développement

Dans la version web (`npm run dev`), un pack peut être servi par Vite :
`localStorage["ibox.devThemePack"] = "/<dossier>"`, le dossier contenant `pack.json`. Jamais de
pack dans `public/` (il partirait dans l'installeur) ni dans le dépôt.
