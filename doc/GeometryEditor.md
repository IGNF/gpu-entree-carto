# entree-carto-geometry-editor

Outil **standalone** d’édition de géométries (remplacement DSFR d’[ol-geometry-editor](https://github.com/IGNF/ol-geometry-editor)).  
Associe une mini-carte à un champ de formulaire ou un élément HTML pour produire / consommer du **GeoJSON** ou du **KML**.

**Sources :** `src/geometry-editor/`  
**Bundle :** `dist/entree-carto-geometry-editor[.min].js` + `dist/css/entree-carto-geometry-editor[.min].css`  
**API globale :** `window.EntreeCartoGeometryEditor`  
**Démo :** `/geometry-editor`

OpenLayers est **embarqué** dans le bundle (contrairement à ol-geometry-editor historique qui s’appuyait sur `ol.js` du site).

La barre d’outils est un **overlay vertical à gauche dans la carte** (pas sous la carte), boutons 48×48 style cartes.gouv / contrôles geopf — sauf si `toolsToggle` est défini : un **bouton outils** dans le coin choisi ouvre / ferme alors la barre.  
Les pictos de la toolbar utilisent **[Remix Icon](https://remixicon.com/)** (`remixicon.css`, chargé avec le bundle) ; l’outil **Ligne** conserve le picto geopf via la classe custom `ri-draw-line` (`src/assets/custom-icons/draw-line.svg`). Correspondance des classes : `src/geometry-editor/geometryToolIcons.ts`.  
Infobulles : même style geopf que zoom / territoire (`aria-label` → `::before` au survol) ; masquées si le bouton est actif.  
Colonne layout **48px** : la zone transparente à droite des boutons (réserve infobulle) laisse passer pan / zoom / dessin sur la carte (`pointer-events` ciblés + marge négative sur la toolbar).

## Usage

```html
<link rel="stylesheet" href="…/css/entree-carto-geometry-editor.min.css" />
<textarea id="extent" class="fr-input">{…}</textarea>
<script src="…/entree-carto-geometry-editor.min.js"></script>
<script>
  const { editor } = EntreeCartoGeometryEditor.mountGeometryEditor('#extent', {
    geometryType: 'Rectangle',
    height: 400,
    editable: true,
    hide: true,
  })
  // editor.getMap()
  // editor.setOptions({ blockView: true, showZoom: false })
  // editor.destroy()
</script>
```

Équivalent classe :

```js
const editor = new EntreeCartoGeometryEditor.GeometryEditor(document.getElementById('extent'), {
  geometryType: 'Polygon',
})
editor.setOptions({ editable: false, blockView: true })
```

## Options

Alignées sur ol-geometry-editor (principales) :

| Option                 | Défaut         | Description                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `geometryType`         | `'Geometry'`   | Un type (`Point`, `LineString`, `Polygon`, `Multi*`, `Rectangle`, `Disc`, `MultiDisc`, `Geometry`) **ou plusieurs séparés par des virgules** (`Point,Disc`) : mêmes outils que `Geometry`, mais filtrés. `Circle` / `MultiCircle` restent acceptés (compat) et exposent l’outil **Disc**.                                                                                               |
| `hide`                 | `true`         | Masque l’élément source (`hidden` + classes `ec-geometry-editor-source--hidden` / `fr-hidden` — `display: none !important`, car DSFR `.fr-input` écrase sinon l’attribut `hidden`)                                                                                                                                                                                                      |
| `editable`             | `true`         | Affiche la barre d’outils à gauche dans la carte (sinon viewer seul)                                                                                                                                                                                                                                                                                                                    |
| `tileLayers`           | Plan IGN WMTS  | Fonds XYZ `{ url, attribution?, title?, maxZoom? }`                                                                                                                                                                                                                                                                                                                                     |
| `width` / `height`     | `100%` / `400` | Taille du conteneur carte                                                                                                                                                                                                                                                                                                                                                               |
| `lon` / `lat` / `zoom` | France         | Vue initiale                                                                                                                                                                                                                                                                                                                                                                            |
| `minZoom` / `maxZoom`  | `4` / `19`     | Limites                                                                                                                                                                                                                                                                                                                                                                                 |
| `centerOnResults`      | `true`         | Recadre après chargement / édition                                                                                                                                                                                                                                                                                                                                                      |
| `precision`            | `7`            | Décimales GeoJSON / bbox                                                                                                                                                                                                                                                                                                                                                                |
| `outputFormat`         | `'geojson'`    | `'geojson'` \| `'kml'` (écriture)                                                                                                                                                                                                                                                                                                                                                       |
| `className`            | —              | Classe CSS additionnelle sur le conteneur                                                                                                                                                                                                                                                                                                                                               |
| `blockView`            | `false`        | Bloque pan / zoom manuels (molette, drag, double-clic, pinch, clavier, boutons +/-). Le `fit` programmatique reste possible.                                                                                                                                                                                                                                                            |
| `showZoom`             | `true`         | Affiche les boutons +/- de zoom (ignoré si `blockView` est `true`)                                                                                                                                                                                                                                                                                                                      |
| `showSettings`         | `false`        | Bouton roue crantée (haut droite) : formulaire pour modifier les options à chaud ; décale le zoom en dessous. Longitude / latitude / zoom **courants** sont tronqués (7 / 1 décimales) pour la validation HTML, et se mettent à jour en direct quand la vue change (sauf champ en focus). Bouton **Réinitialiser** : remet les options du chargement initial (`editor.resetOptions()`). |
| `showAttributions`     | `false`        | Affiche le contrôle d’attributions des couches de fond                                                                                                                                                                                                                                                                                                                                  |
| `toolsToggle`          | `null`         | `null` : barre d’outils toujours visible à gauche. Sinon coin du **bouton menu** (`top-left` \| `top-right` \| `bottom-left` \| `bottom-right`) : un clic ouvre / ferme les outils (sous le bouton si `top-*`, au-dessus si `bottom-*`).                                                                                                                                                |
| `customStyle`          | `null`         | Style OL (`Style` / `Style[]` / `StyleFunction`) des features et du croquis ; défaut bleu France                                                                                                                                                                                                                                                                                        |

## Mise à jour à chaud

Après création, `editor.setOptions(patch)` (ou `handle.setOptions(patch)`) applique un sous-ensemble d’options sans recréer la carte :

- `blockView`, `showZoom`, `showSettings`, `showAttributions`, `editable`, `customStyle`, `geometryType`, `toolsToggle`
- `tileLayers`, `width` / `height`, `className`, `hide`
- `lon` / `lat` / `zoom` / `minZoom` / `maxZoom`
- `outputFormat`, `precision`, `centerOnResults`

Seules les clés présentes dans `patch` sont modifiées. Un changement de `geometryType` / `outputFormat` / `precision` réécrit l’élément source.

`editor.resetOptions()` (ou `handle.resetOptions()`, ou le bouton **Réinitialiser** du panneau) restaure l’ensemble des options telles qu’au montage de l’éditeur.

## Comportement

- Si l’élément contient du GeoJSON (geometry / Feature / FeatureCollection), du **KML**, une **bbox** `[minX,minY,maxX,maxY]`, ou un **cercle / disque / multi** `{ type: "Circle"|"Disc"|"MultiCircle"|"MultiDisc", … }` → géométries dessinées sur la carte.
- **KML entrant** (champ formulaire ou import croquis) : détection stricte (`looksLikeKmlDocument`), rejet des balises / attributs actifs (`safeKmlParse.ts`), validation XML puis lecture **sans `DOMParser`** (fast-xml-parser → géométries OpenLayers ; pas d’interprétation HTML).
- Écoute `input` / `change` sur l’élément → met à jour la carte (écoute native **et** pont jQuery : `$el.trigger('change')` est pris en charge).
- Dessin / modification / suppression → réécrit l’élément (GeoJSON geometry, FeatureCollection si plusieurs, bbox si `Rectangle`, format Circle/Disc, ou KML).
- Événement carte `change:geometry` avec `{ geometry: string }` (compat).
- **Aucun outil actif** : navigation seule (pas de modification au clic).
- **Accrochage** : le dessin et la modification de forme s’accrochent aux sommets et segments des géométries existantes (`Snap` OL, maintenue en dernière interaction de la carte).
- **Modification** : activer l’outil crayon (icône edit) affiche une **barre d’outils séparée**, juxtaposée au bouton « Modifier » (vers l’intérieur carte), avec **modification de forme** (défaut lorsqu’il est proposé), **déplacement**, **rotation**, **style** (palette, si éditeur de style activé). Les sous-outils visibles dépendent du **`geometryType`** :
  - **Point** / **MultiPoint** : **déplacement** uniquement ;
  - **Rectangle** : forme + déplacement (+ style si activé), **sans rotation** ;
  - **Disc** / **MultiDisc** : forme + déplacement (+ style si activé), **sans rotation** ;
  - autres types : sous-ensemble complet (rotation pour lignes, polygones, texte, etc.).
    Recliquer sur un sous-outil déjà actif le **désactive** (aucune action carte tant qu’un sous-outil n’est pas sélectionné). Recliquer sur « Modifier » referme le mode et masque cette barre. L’activation de « Modifier » **ferme** la popup d’attributs si elle était ouverte. La molette sur la sous-barre **fait défiler** d’abord la sous-barre si elle déborde, sinon la barre d’outils principale ; hauteur max. de la sous-barre = zone visible scrollée de la barre principale.
  - **Déplacement** : glisser l’intérieur d’un polygone / rectangle / disque, une ligne (zone « corps »), un cercle rempli, un point ou le label texte — sans éditer les sommets ni le rayon.
  - **Modification de forme** : sommets OpenLayers (ligne, polygone, point), redimensionnement d’un **rectangle** aux poignées, rayon d’un cercle / disque sur le contour.
  - **Rotation** : clic + drag sur la feature (ligne, polygone, texte) ; curseur rotation au survol.
  - **Style** : clic sur la feature → popup attributs (couleur, épaisseur, etc.) **ancrée au point de clic**.
  - **Rectangle (bbox)** : pas de rotation ; poignées de redimensionnement en **modification de forme** uniquement.
- **Suppression** : activer l’outil poubelle puis cliquer une géométrie. Pour un **cercle** legacy (`ecKind` contour), cliquer uniquement sur le **contour** (un clic dans l’intérieur ne supprime pas). Un **disque** se supprime aussi en cliquant dans l’aire.
- Les `Multi*` sont **éclatés** en géométries simples à l’édition, et **recombinés** en Multi* à l’écriture.
- Zoom OL placé en haut à droite pour laisser la colonne d’outils à gauche ; boutons **48×48** avec pictos +/− (masques geopf `DSFRzoomStyle`), même look que le zoom de la carte principale.

## Démo

Page `/geometry-editor` : un exemple par `geometryType` (`Point`, `LineString`, `Polygon`, `Multi*`, `Rectangle`, `Disc`, `MultiDisc`, CSV, `Geometry`), avec **deux cartes côte à côte** (GeoJSON et KML) et un champ HTML associé à chacune.

### Format Disc / MultiDisc (et Circle legacy)

```json
{ "type": "Disc", "center": [2.4, 48.87], "radius": 3500 }
{
  "type": "MultiDisc",
  "geometries": [
    { "center": [2.32, 48.85], "radius": 2500 },
    { "center": [2.4, 48.88], "radius": 1800 }
  ]
}
```

- `center` : longitude / latitude (EPSG:4326)
- `radius` : mètres dans la projection carte (EPSG:3857)
- En **KML**, le disque est exporté comme polygone approximant (64 côtés)
- Les formats `Circle` / `MultiCircle` restent **lus** (compat) ; le dessin n’expose plus que l’outil **Disc** (picto cercle).

### `geometryType` multi-valeurs

```js
mountGeometryEditor('#field', { geometryType: 'Point,Disc' })
```

Affiche uniquement les outils listés (+ modifier / supprimer), comme `Geometry` mais de façon explicite. `MultiPoint` / `MultiDisc` / etc. dans la liste exposent l’outil de dessin correspondant (sans remplacer la géométrie précédente).

## Build

```sh
node scripts/build-bundles.mjs geometry-editor
```

## Intégration gpu-site

Les pages qui utilisaient `ol-geometry-editor` appellent directement l’API globale (pas de pont jQuery).

```html
<link rel="stylesheet" href="…/vendor/entree-carto/css/entree-carto-geometry-editor.min.css" />
<script src="…/vendor/entree-carto/entree-carto-geometry-editor.min.js"></script>
<script>
  const { editor } = EntreeCartoGeometryEditor.mountGeometryEditor(fieldEl, {
    geometryType: 'Rectangle',
    editable: true,
    showZoom: true,
    height: 400,
    tileLayers: [{ url: layerSourceUrl, attribution: '…', maxZoom: 18 }],
  })
  // editor.getMap()
  // editor.getGeometryLayer()
  // editor.destroy()
</script>
```

Helpers du même OpenLayers que la carte (pour overlays type `ShowGridOnMinimap`) :

- `EntreeCartoGeometryEditor.featureFromWkt(wkt)`
- `EntreeCartoGeometryEditor.bboxStringFromWkt(wkt)`
- `EntreeCartoGeometryEditor.createSimpleStyle({ fill, stroke, strokeWidth })`

Pages : métadonnées (`/metadata/`), fiche document, territoire, admin grille.

## Limites actuelles

- Pas encore de `tileLayerSwitcher` / `allowCapture` (prévus si besoin).
- Outils croquis avancés (texte, import/export, mesures, popup style) : roadmap `_local/TODO_LIST.txt` ; types réservés `FUTURE_GEOMETRY_TOOL_NAMES`.

## Carte principale (map-attached)

Le moteur de croquis est **`SketchControl`** (contrôle OL) — voir [SketchControl.md](./SketchControl.md).

`GeometryEditor` l’instancie en interne (sans localStorage / clearAll / extraTools).  
Sur une Map existante :

```js
const tools = EntreeCartoGeometryEditor.attachGeometryTools(map, {
  toolsToggle: 'bottom-left',
  position: 'bottom-left',
  geometryType: 'Point,LineString,Polygon',
  clearAll: true,
  localStorageKey: 'entree-carto-sketch',
  onChange: (features) => {
    /* … */
  },
})
// tools.sketch / tools.serialize() / tools.load(raw) / tools.destroy()
```

Équivalent direct : `new EntreeCartoGeometryEditor.SketchControl({…})` puis `map.addControl(…)`.

`GeometryEditor` (formulaire) reste la façade gpu-site ; la carte principale utilise le wrapper Vue `SketchControl.vue`.


Boutons de zoom / boussole OpenLayers en français (« Zoomer », « Dézoomer », « Réorienter la carte vers le nord ») via `src/ol/frenchControls.ts`.

## Aimantation

L'aimantation aux éléments déjà dessinés (sommets et segments) est **désactivée par défaut**. Elle ne s'active que tant que **Ctrl** (ou Cmd sur Mac) est maintenu pendant le dessin ou la modification ; Ctrl + clic pose alors un point accroché. Au tactile, il n'y a jamais d'aimantation.

## Suppression de sommet et aide au tracé (souris)

- Modifier propose, sur tous les écrans, le sous-outil « Supprimer un sommet » : un clic ou un tap sur un sommet le supprime ; dans ce mode, un sommet ne peut pas être déplacé. À la souris, Alt+clic reste valable dans « Modification de forme ».
- Pendant le tracé d'une ligne ou d'un polygone (croquis et mesures), une infobulle « Double-cliquez pour terminer » suit le curseur à la souris (absente au tactile, où la barre Terminer / Dernier point / Annuler est affichée).

## Utilisation tactile

Sur téléphone, tablette ou écran tactile (détection par événement : `pointerType` tactile/stylet, ou `(pointer: coarse)`), la souris garde son fonctionnement actuel.

- **Loupe** : un appui prolongé (≈ 250 ms) fait apparaître une loupe (zoom ×2, croix rouge, éléments dessinés à 50 % d'opacité) au-dessus du doigt ; elle suit le doigt pendant tout le toucher, y compris quand la carte se déplace ou pivote.
- **Dessin** (point, ligne, polygone, rectangle, disque, texte, mesures) : un tap pose un sommet ; appui prolongé puis glisser pour viser avec la loupe, le sommet est posé au relâchement ; un glissé immédiat déplace la carte.
- **Barre d’actions** (lignes, polygones, mesures) : « Terminer », « Dernier point », « Annuler » (remplacent le double-clic).
- **Modifier** : zones de toucher agrandies (sommets, poignées, accroche) ; un tap sélectionne l’élément et affiche ses poignées ; sous-outil « Supprimer un sommet » (remplace Alt+clic).
