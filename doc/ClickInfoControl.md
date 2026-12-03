# ClickInfoControl

Clic carte **permanent** qui remplit l’onglet **fiche** (premier onglet du panneau latéral) avec des informations parcelle ou document d’urbanisme, selon le [MapModeSelector](./MapModeSelector.md) (`mode=1` parcelle, `mode=2` territoire).

**Source :** `src/components/map/ClickInfoControl.vue`  
**Service :** `src/lib/fiche/ficheInfoService.ts`  
**Spécification cible (Territoire / Parcelle, APIs, backlog) :** [FicheInfo.md](./FicheInfo.md)  
**Styles :** `src/styles/click-info.css`  
**Verrou croquis :** `src/composables/sketchToolEngaged.ts` (mis à jour par `SketchControl`)

## Comportement

- Écoute `singleclick` OpenLayers sur la carte injectée (`olMap`).
- **Désactivé** tant qu’un outil croquis est actif (dessin, modification, suppression, mesure, texte, etc.).
- Ignore les clics sur l’UI (panneaux, recherche, sélecteur de mode, barre croquis, champs de formulaire) et les pixels touchant les couches vectorielles croquis / mesure.
- Appelle `loadFicheForMapPoint({ lon, lat, mode, zoom })` :
  - **Territoire** : uniquement `config.apiFicheInfoUrl` (fourni par gpu-client-config) ; sans URL ou en cas d’échec → « Indisponibilité du service » (pas d’appel APICarto `gpu/document`) ; la réponse JSON gpu-site alimente la fiche : titre commune, puis onglets par type de document (DU, PSMV, SUP, SCoT) et onglet « Procédures » (en cours et approuvées) si applicable ;
  - **Parcelle** : uniquement l’API gpu-site (`apiFicheInfoUrl` / v2 parcelle) ; plus d’appel APICarto depuis le navigateur ; message d’indisponibilité si l’API est absente ou en échec.
- Ouvre l’onglet fiche via `tabPanelsApiRef.showSelection`.
- Pose la **cerise** geopf dès le `singleclick` (sans bulle popup — fiche dans le panneau), puis charge la fiche en **asynchrone** ; **sans recentrer** la vue.
- Affiche une **emprise mode** sur la couche SearchEngine (`searchResultGraphics`) : géométries **`parcelGeometry` / `gridGeometry` / `parentGridGeometry`** renvoyées par **fiche-info v2** (gpu-site) ; **parcelle** (rouge) en mode **Parcelle** ; **commune** (rouge) en mode **Territoire**, et **arrondissement** (orange) + **commune ville** (rouge) à Paris, Lyon et Marseille ; indépendant du niveau de zoom ; pas d’emprise « lieu » geopf au clic ; **aucun appel APICarto / geo.api depuis le navigateur**.

## Curseur

Quand le clic info est actif et les croquis inactifs, ajoute `ec-map-shell--click-info` sur `.ec-map-shell`. Le CSS applique un curseur composite pointeur + « i » sur le viewport carte (glyph inspiré Remix).

## Intégration

À monter en frère des autres contrôles sous `MapShell` (après `provideMapMode()`) :

```vue
<script setup lang="ts">
import ClickInfoControl from '@/components/map/ClickInfoControl.vue'
import '@/styles/click-info.css'
</script>

<template>
  <MapShell>
    <TabPanelsControl />
    <SearchEngineControl />
    <ClickInfoControl />
    <MapModeSelector />
    <!-- … -->
  </MapShell>
</template>
```

Nécessite `provideMapMode()` sur la même vue pour une fiche adaptée au mode.

## Props

| Prop         | Type      | Défaut  | Rôle                                                                                                                                                             |
| ------------ | --------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `toggleable` | `boolean` | `false` | Ajoute un bouton carte (`fr-icon-information-line`) pour activer / désactiver le clic, placé sous la barre de recherche, bord gauche aligné (sous le sélecteur de mode quand il passe sous la recherche). |

Avec `toggleable`, le clic est **actif au départ** ; le bouton porte `aria-pressed` et un libellé « Désactiver / Activer l’interrogation au clic sur la carte ». Désactivé : plus d’écoute `singleclick` ni de curseur « i ». Sans la prop, comportement inchangé (clic permanent, pas de bouton) — c’est le cas de la carte `/map`.

```vue
<ClickInfoControl toggleable />
```

## Interrogation d’un point

La séquence cerise → fiche → emprise est exposée par `queryFicheAtMapPoint({ lon, lat, mode, zoom })` (`src/lib/fiche/queryFicheAtMapPoint.ts`), réutilisée par la saisie d’identifiant de parcelle de la démo « Fiche parcelle ».

## Voir aussi

- [SearchEngineControl](./SearchEngineControl.md) — remplit aussi la fiche après une recherche (`loadFicheForSearch`).
- [TabPanelsControl](./TabPanelsControl.md) — onglet fiche (index 0).
