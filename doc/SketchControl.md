# SketchControl

Contrôle OpenLayers de **croquis** (dessin / édition de géométries) réutilisable par la carte principale et par `GeometryEditor`.

**Sources :**

- Classe : `src/geometry-editor/SketchControl.ts`
- Modules : `src/geometry-editor/sketch/` (historique, texte, mesures, I/O)
- Wrapper Vue : `src/components/map/SketchControl.vue`
- Standalone : `src/sketch/` (`mountSketch`, API `window.EntreeCartoSketch`)
- Moteur dessin : `DrawToolsBar` (+ `ModifyTransformController`)

**Bundles :**

- Déjà inclus dans `entree-carto-geometry-editor` (`EntreeCartoGeometryEditor.SketchControl`)
- Standalone : `dist/entree-carto-sketch[.min].js` + `dist/css/entree-carto-sketch[.min].css`  
  → `window.EntreeCartoSketch` (`mountSketch`, `attachGeometryTools`, `SketchControl`)

**CSS :** styles `ec-geometry-editor__*` (toolbar 48×48) + slot geopf `ec-sketch-control--geopf-slot`  
Sur la carte principale : colonne layout **48px** (`--ec-sketch-column-width`), scroll vertical si besoin ; infobulles à droite des boutons (zone `--ec-geom-tooltip-space`, sans élargir la colonne geopf) ; **clics traversants** sur la zone transparente de la toolbar (`pointer-events: none` sur `#ec-sketch-toolbar-*`, `auto` sur les boutons). La recherche lieu est décalée via `--ec-search-left-inset` (`map-controls.css`).

## Description

- Couche vectorielle dédiée (`zIndex` défaut **500**, propriété `ec-sketch`)
- Outils : Point, LineString, Polygon, Rectangle, Disc (+ modifier / supprimer)
- **Accrochage** : le dessin et la modification de forme s’accrochent aux sommets et segments des entités du croquis (`Snap` OL, maintenue en dernière interaction de la carte)
- Option `toolsToggle` : bouton menu (picto outils) dans un coin
- Barre d’outils **scrollable** verticalement si elle dépasse la hauteur carte (molette / touch sur la colonne boutons ou sur la **sous-barre modification** lorsqu’elle est ouverte). La sous-barre reste **visible** en mode modification ; sa **hauteur max.** est limitée au scrollport visible de la barre principale (scroll interne si besoin).
- Option `clearAll` : bouton « tout supprimer »
- Option `localStorageKey` : bouton **Enregistrer** → persiste croquis + historique undo/redo (`{clé}` et `{clé}:history`) ; au rechargement, restauration du **dernier enregistrement** uniquement (modifications non enregistrées perdues)
- Option `history` : **Annuler** / **Rétablir** en session ; piles restaurées après rechargement si un Enregistrer avait été fait
- Option `extraTools` : Text, Import, Export, MeasureDistance, MeasureArea
- Option `enableFeatureStyleEditor` : popup de style à la création (défaut **false** ; activé sur carte / démo)
- Infobulles style geopf sur chaque bouton
- Ordre barre (groupes séparés) : mesures → enregistrer / undo / redo → dessin + texte → modifier / supprimer → export / import

## Outils `extraTools`

| Id                | Comportement                                                                                                                                             |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Text`            | Label seul ; popup style (texte, taille, couleur, contour, rotation) si `enableFeatureStyleEditor` ; drag + icône rotation en modification               |
| `Import`          | Fichier `*.kml`, `*.json` ou `*.geojson` (filtre du sélecteur) → features croquis ; KML via parseur sécurisé, JSON/GeoJSON via `readSketchGeoJsonObject` |
| `Export`          | Dialogue (select GeoJSON/KML + Annuler / Exporter)                                                                                                       |
| `MeasureDistance` | LineString tirets sur couche `measureLayer` + popup distance (forme localisation, bouton Supprimer uniquement) ; picto Remix `ri-ruler-line`             |
| `MeasureArea`     | Polygon tirets sur `measureLayer` + popup aire (idem) ; picto Remix `ri-custom-size`                                                                     |

## Popup style (`enableFeatureStyleEditor`)

À la création d’une feature (dessin classique ou texte), ouvre une popup adaptée au type (Overlay OL `bottom-center`, comme les mesures ; fermeture au clic extérieur, sauf pan carte). En **modification**, une icône palette rouvre la popup.

Color pickers : clic sur la case → dialogue (sélecteur natif, hex, barre d’**opacité**).

Bouton **Enregistrer** : pastille verte (à jour) / orange (modifications non enregistrées), y compris après undo/redo.

Bouton **Options avancées** (repliées par défaut) : tirets, extrémités, jonctions, forme du point, gras / italique, zIndex, etc. Les champs non pertinents sont désactivés (ex. rotation d’un point circulaire, décalage tirets si trait plein).

Le style est stocké dans la propriété feature `ec-feature-style` (et `ec-sketch-text` pour le texte) — pris en compte à l’**import** / **export** GeoJSON ; en KML les objets sont sérialisés en JSON dans ExtendedData.

Les **disques / cercles** (`ol/geom/Circle`) sont sérialisés en GeoJSON avec une géométrie custom `{ "type": "Disc"|"Circle", "center": [lon, lat], "radius": m }` (propriété `ecKind`). En KML : polygone approximant + `ecKind` dans les propriétés.

### Compatibilité import gpu-client

Les exports GeoJSON de **gpu-client** (`properties.style` + `gpuGeometryType`) sont reconnus automatiquement et convertis en `ec-feature-style` / `ec-sketch-text` (textes inclus). Module : `sketch/gpuClientSketchAdapter.ts`.

Couleurs (popup style) : clic sur la **pastille** → sélecteur natif du navigateur uniquement (pas de second panneau). Sous la pastille : champ **hex `#RRGGBBAA`** et **curseur d’opacité**.

Popup attributs : hauteur max. **265px** (scroll interne) ; ouverture sans **auto-pan** carte ni scroll de la page document. Clic carte : fermeture au **relâchement** du bouton seulement si la souris n’a **pas bougé** (pan carte autorisé, popup suit l’ancre). Clic sur une **feature** (down + drag) : pan possible ; **singleclick** (sans drag) ouvre / repositionne la popup sur la feature. À la **création**, la popup ne s’ouvre qu’à la fin du dessin (disque/cercle : après le 2ᵉ clic fixant le rayon, pas au centre seul). **Ancrage à la création** : disque au **centre** du cercle, ligne au **dernier sommet** ajouté, polygone au point intérieur ou sommet le plus haut (réouverture en modification : position du clic).

En **modification**, sous-outils **forme** / **déplacement** : pas de curseur « pointer » sur le corps de la feature ; **forme** → `pointer` près des sommets (ou curseur de redimensionnement rectangle / rayon) ; **déplacement** → curseur de translation dès qu’une feature est survolée (lignes / labels : petite tolérance de sélection). Sous-outil par défaut à l’ouverture de « Modifier » : **modification de forme**. En modes **déplacement**, **rotation** (sauf point et disque) et **style**, ainsi qu’en mode **Supprimer**, la feature survolée (feature du dessus si empilement) est **mise en valeur** (contour renforcé) ; au **mousedown** (modification) le style d’origine est rétabli. **Annuler** ferme la popup d’attributs si la feature éditée a été retirée. Le bouton **Enregistrer localement** n’interrompt pas l’outil de dessin actif.

| Type                          | Champs de base                            | Avancés (aperçu)                                                    |
| ----------------------------- | ----------------------------------------- | ------------------------------------------------------------------- |
| Texte                         | texte, taille, couleur, contour, rotation | police, gras, italique, épaisseur contour, zIndex                   |
| Point                         | rayon, remplissage, contour, épaisseur    | forme, rotation symbole (hors cercle), zIndex                       |
| Ligne                         | contour, épaisseur                        | tirets, extrémités, jonctions, décalage, limite des pointes, zIndex |
| Polygone / Rectangle / Disque | remplissage, contour, épaisseur           | idem ligne                                                          |
| Cercle                        | contour, épaisseur                        | idem ligne                                                          |

GeometryEditor **ne** active **pas** `enableFeatureStyleEditor` (comportement historique).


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

## Démo

Route `/sketch` (`SketchDemoView.vue`) : encart utilisation / options + carte via `mountSketch`.  
Nav démo : lien **Croquis**.

## Bundle standalone (`entree-carto-sketch`)

```bash
node scripts/build-bundles.mjs sketch
```

```js
const handle = EntreeCartoSketch.mountSketch('#sketch-map', {
  toolsToggle: 'top-left',
  clearAll: true,
  history: true,
  localStorageKey: 'entree-carto-sketch',
  extraTools: ['Text', 'Import', 'Export', 'MeasureDistance', 'MeasureArea'],
  enableFeatureStyleEditor: true,
  showSettings: true,
  height: 480,
})
// handle.setOptions({ toolsToggle: 'bottom-right' })
// handle.resetOptions()
// handle.destroy()
```

### Options `mountSketch` (conteneur + carte)

| Option                 | Défaut           | Description                                                                                                          |
| ---------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------- |
| `showSettings`         | `false`          | Bouton roue crantée (haut droite) : formulaire d’options à chaud ; zoom décalé sous le bouton (comme GeometryEditor) |
| `showZoom`             | `true`           | Contrôle +/- OpenLayers (haut droite)                                                                                |
| `width` / `height`     | `'100%'` / `480` | Taille du conteneur carte                                                                                            |
| `lon` / `lat` / `zoom` | défauts France   | Vue initiale                                                                                                         |
| `minZoom` / `maxZoom`  | `4` / `19`       | Limites de zoom                                                                                                      |
| `tileLayers`           | Plan IGN         | Fonds XYZ                                                                                                            |

Après montage : `handle.getOptions()`, `handle.setOptions(patch)`, `handle.resetOptions()` (snapshot du mount initial).

## Options (classe TS)

| Option                     | Défaut       | Description                                                    |
| -------------------------- | ------------ | -------------------------------------------------------------- |
| `geometryType`             | `'Geometry'` | Types d’outils (CSV accepté)                                   |
| `toolsToggle`              | `null`       | `null` = barre toujours visible ; sinon coin du bouton menu    |
| `position`                 | —            | Coin geopf pour la carte principale                            |
| `source` / `layer`         | créés        | Réutiliser une source / couche existante                       |
| `style`                    | bleu France  | Style OL des features / croquis                                |
| `zIndex`                   | `500`        | zIndex si la couche est créée ici                              |
| `onChange`                 | —            | Callback après dessin / modif / suppression                    |
| `localStorageKey`          | `null`       | Clé `localStorage` (restore + bouton Enregistrer)              |
| `clearAll`                 | `false`      | Bouton tout supprimer                                          |
| `history`                  | `false`      | Annuler / Rétablir (persisté au Enregistrer, `{clé}:history`)  |
| `extraTools`               | `[]`         | Text, Import, Export, Measure*                                 |
| `enableFeatureStyleEditor` | `false`      | Popup de style à la création (+ icône palette en modification) |

## Props Vue (`SketchControl.vue`)

Défauts carte principale (`SketchControl.vue`) : `position` / `toolsToggle` : **`bottom-left`** (bouton menu ancré au-dessus de la minimap ; barre d’outils vers le haut) ; `history: true`, `clearAll: true`, `localStorageKey: 'entree-carto-sketch'`, tous les `extraTools`, `enableFeatureStyleEditor: true`.

## GeometryEditor

Sans `localStorageKey`, `clearAll`, `history`, `extraTools`, ni `enableFeatureStyleEditor` → comportement historique inchangé.
