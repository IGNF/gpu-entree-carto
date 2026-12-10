# Permalink carte (gpu-client)

Fragment d’URL (`#…`) synchronisé avec l’état carte, comme `PermalinkControl` gpu-client. Le mode `mode=1|2` est dans le hash ([MapModeSelector](./MapModeSelector.md)) ; l’ancien `?mode=` en query est lu une fois puis retiré.

**Bibliothèque :** `src/lib/map/mapPermalink.ts`  
**Composant sync :** `src/components/map/MapPermalinkSync.vue`  
**Pont couches :** `TabPanelsControl` → `mapPermalinkLayersBridgeRef`

## Paramètres hash

| Clé | Description |
| --- | ----------- |
| `lon`, `lat` | Centre vue (WGS84), **8 décimales** max dans le hash |
| `z` | Niveau de zoom (`zoom` accepté en lecture) |
| `tile` | Index fond de plan **1…n** (ordre `gpuBasePresets`) |
| `mlon`, `mlat` | Point cerise / fiche (WGS84), **8 décimales** max |
| `mode` | Parcelle / territoire (`1` / `2`) |
| *id couche* | État couche catalogue (ci-dessous) |

Mises à jour **debouncées** (300 ms) sur `moveend`, sur les changements **catalogue / Couches de données** (`TabPanelsControl`) et sur le **fond de plan** (`tile`). `mlon`/`mlat` : flush immédiat au déplacement de la cerise.

Les clés et valeurs de couche sont **encodées** (`encodeURIComponent`), y compris les `,` et `%` des identifiants gpu-client. Les hash legacy non encodés sont **normalisés** au chargement (compatibilité Vue Router).

## Clés couche

Dernier segment du chemin gpu-client (`pathToPermalinkId`), ex. `prescription_psmv021319505199`, quand il désigne sans ambiguïté la couche ; sinon chemin complet joint par `,` (ex. `prescription,prescription_psmv021319505199`). Les deux formes sont lues.

### Écriture différentielle

Comme gpu-client, seules les couches **différentes de `LAYER_CONFIG`** sont écrites : carte par défaut → aucun paramètre couche.

- Case cochée/décochée différente de la config, opacité, gris ou masquage modifiés.
- Groupe coché entièrement : seul le groupe est écrit (descendants identiques omis) ; sélection partielle → descendants écrits individuellement.
- Ordre de pile (`x`) écrit **seulement** si l’ordre affiché diffère de l’ordre par défaut ; toutes les couches de la pile sont alors écrites.
- Valeur la plus courte : `v:w` si `x`, `y`, `z` sont par défaut, sinon `v:w:x:y:z` (`x` vide si hors pile, ex. `1:0.7::1:1`).

Valeur : `v:w:x:y:z` (gpu-client) ou `v:w`

| Champ | Signification |
| ----- | ------------- |
| `v` | Case catalogue — `1` coché, `0` décoché. Clé absente → défaut **LAYER_CONFIG** ; `0:…` = décoché explicite. |
| `w` | Opacité `0`–`1` (curseur Couches de données) |
| `x` | Ordre dans la pile (0 = haut ; poignée « Glisser… ») |
| `y` | Niveaux de gris — `0` couleur, `1` gris |
| `z` | Affichage carte — `1` visible, `0` masquée (bouton Masquer/Afficher) |

Formats anciens encore lus :

- **2** segments `v:w` (ancien gpu-client : case + opacité) — pas de gris, affichée si cochée, **ordre de pile par défaut** conservé ;
- **4** segments `v:w:x:y` (`y` = gris ; `z` = `1` si `v=1`).

Opacité bornée à `0`–`1`. Sans `x` valide, l’ordre par défaut est rétabli.

Clé de **groupe** : la case est appliquée en cascade aux descendants ; opacité / gris / masquage **non par défaut** du groupe sont hérités par les lignes descendantes sans clé propre.

Exemple :

```text
#lon=2.35&lat=48.85&z=14&tile=1&mode=2&scot=1:0.8&prescription_psmv021319505199=1:0.7::1:1
```

## Restauration au chargement

1. Vue + `tile` depuis le hash  
2. Couches via `TabPanelsControl` si `LAYER_CONFIG` est disponible  
3. `mlon`/`mlat` → cerise + fiche (sauf `skipMarkerRestore` si `initialSearch` est défini)

## Intégration

```vue
<MapShell>
  <TabPanelsControl … />
  <MapPermalinkSync :skip-marker-restore="Boolean(initialSearch?.fullText)" />
</MapShell>
```

```typescript
provideMapPermalinkUi({
  presets: gpuBasePresets,
  getActiveBaseId: () => activeBase.value,
  setActiveBaseId: onUpdateBase,
  activeBaseIdRef: activeBase,
})
```
