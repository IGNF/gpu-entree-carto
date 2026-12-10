# Documentation entree-carto

## Projet

- [Développement et build](./CODING.md) — stack, commandes, conventions, release
- [Journal des modifications](./CHANGELOG.md)
- [Licence](../LICENCE.md) — CeCILL-B et code tiers

## Intégration site tiers

- [Intégration gpu-site](./INTEGRATION.md) — remplacement de gpu-client, `dist/`, limites actuelles
- [CSS bundles lib](./LibCssBundles.md) — chunks CSS (accueil léger, SVGO webpack)
- [Équivalents gpu-client ↔ IGNF](./GPU_CLIENT_EQUIVALENTS.md) — matrice fonctionnalités / vue-components / geopf / entree-carto IGNF
- [Démonstration](./Demo.md) — pages `/` (localisation), `/map` (carte), `/geometry-editor`, `/sketch`, `/fiche-info` + nav DSFR
- [Configuration démo](./DemoConfig.md) — `public/js/demo-config.js` (équivalent gpu-client `exemple-config.js`)
- [Assets externes démo](./DemoExternal.md) — `public/external/` (DSFR + Remix pour la démo autonome, pas d’icônes DSFR dans les bundles lib)
- [Notifications](./Notifications.md) — toasts Notivue style cartes.gouv.fr
- [Référence des icônes](./icone-references.md) — classes DSFR / Remix et URLs catalogue utilisées dans l’app

## Contrôles

| Contrôle                    | Fichier source                                               | Documentation                                                   |
| --------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------- |
| MapShell                    | `src/components/map/MapShell.vue`                            | [MapShell.md](./MapShell.md)                                    |
| ZoomControl                 | `src/components/map/ZoomControl.vue`                         | [ZoomControl.md](./ZoomControl.md)                              |
| FullScreenControl           | `src/components/map/FullScreenControl.vue`                   | [FullScreenControl.md](./FullScreenControl.md)                  |
| ScaleLineControl            | `src/components/map/ScaleLineControl.vue`                    | [ScaleLineControl.md](./ScaleLineControl.md)                    |
| RotateControl               | `src/components/map/RotateControl.vue`                       | [RotateControl.md](./RotateControl.md)                          |
| SearchEngineControl         | `src/components/map/SearchEngineControl.vue`                 | [SearchEngineControl.md](./SearchEngineControl.md)              |
| mountSearchEngine           | `src/lib/mountSearchEngine.ts`                               | [mountSearchEngine.md](./mountSearchEngine.md)                  |
| LocationSearchWidget        | `src/components/search/LocationSearchWidget.vue`             | [LocationSearchWidget.md](./LocationSearchWidget.md)            |
| OverviewMapControl          | `src/components/map/OverviewMapControl.vue`                  | [OverviewMapControl.md](./OverviewMapControl.md)                |
| MapPrintControl             | `src/components/map/MapPrintControl.vue`                     | [MapPrintControl.md](./MapPrintControl.md)                      |
| TerritoriesControl          | `src/components/map/TerritoriesControl.vue`                  | [TerritoriesControl.md](./TerritoriesControl.md)                |
| MapModeSelector             | `src/components/map/MapModeSelector.vue`                     | [MapModeSelector.md](./MapModeSelector.md)                   |
| ClickInfoControl            | `src/components/map/ClickInfoControl.vue`                    | [ClickInfoControl.md](./ClickInfoControl.md)                 |
| FicheInfoPanel              | `src/components/panels/FicheInfoPanel.vue`                   | [FicheInfo.md](./FicheInfo.md), [FicheInfoApi.md](./FicheInfoApi.md) |
| FicheParcelBlock | `src/components/panels/FicheParcelBlock.vue` | [FicheInfo.md](./FicheInfo.md) |
| MapPermalinkSync            | `src/components/map/MapPermalinkSync.vue`                    | [MapPermalink.md](./MapPermalink.md)                         |
| TabPanelsControl            | `src/components/map/TabPanelsControl.vue`                    | [TabPanelsControl.md](./TabPanelsControl.md)                    |
| LayerCataloguePanel         | `src/components/panels/LayerCataloguePanel.vue`              | [TabPanelsControl.md](./TabPanelsControl.md#composants-panneau) |
| DataLayersManagerPanel      | `src/components/panels/DataLayersManagerPanel.vue`           | [DataLayersManagerPanel.md](./DataLayersManagerPanel.md)        |
| LayerLegendsPanel           | `src/components/panels/LayerLegendsPanel.vue`                | [LayerLegendsPanel.md](./LayerLegendsPanel.md)                  |
| CatalogLayerTree            | `src/components/layers/CatalogLayerTree.vue`                 | [CatalogLayerTree.md](./CatalogLayerTree.md)                    |
| CatalogLayerSearch          | `src/components/layers/CatalogLayerSearch.vue`               | [CatalogLayerSearch.md](./CatalogLayerSearch.md)                |
| BaseLayerRadioList          | `src/components/layers/BaseLayerRadioList.vue`               | [BaseLayerRadioList.md](./BaseLayerRadioList.md)                |
| TileLayerSwitcher           | `src/components/layers/TileLayerSwitcher.vue`                | [TileLayerSwitcher.md](./TileLayerSwitcher.md)                  |
| TreeLayerSwitcher           | `src/components/layers/TreeLayerSwitcher.vue`                | [TreeLayerSwitcher.md](./TreeLayerSwitcher.md)                  |
| BaseLayerSwitcher           | `src/components/map/BaseLayerSwitcher.vue`                   | [BaseLayerSwitcher.md](./BaseLayerSwitcher.md)                  |
| GeometryEditor (standalone) | `src/geometry-editor/`                                       | [GeometryEditor.md](./GeometryEditor.md)                        |
| SketchControl               | `src/geometry-editor/SketchControl.ts` + `SketchControl.vue` | [SketchControl.md](./SketchControl.md)                          |
