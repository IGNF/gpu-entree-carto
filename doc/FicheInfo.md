# Fiche informations (panneau TabPanels)

Alignement cible avec **gpu-client** et **gpu-site**, à partir de :

- [`gpu-client/doc/FicheInfoDetaillee.md`](https://github.com/ignf/gpu-client/blob/main/doc/FicheInfoDetaillee.md) — fiche **Territoire** (clic carte / point) ;
- [`gpu-client/doc/FicheParcelleDetaillee.md`](https://github.com/ignf/gpu-client/blob/main/doc/FicheParcelleDetaillee.md) — contenu **parcelle** (ex-page `/map/parcel-info/`).

**UI :** `src/components/panels/FicheInfoPanel.vue` — onglets internes DSFR **Onglets** (`fr-tabs`, `tab.min.css`), distincts de la barre `fr-nav` du catalogue.  
**Orchestration :** `src/lib/fiche/ficheInfoService.ts`  
**Mapping JSON gpu-site :** `src/lib/fiche/ficheInfoFromGpuApi.ts`  
**Présentation documents :** `src/lib/fiche/ficheDocumentPresentation.ts`

## Rôle des deux modes carte

| Mode | Tag UI | Source métier gpu-client | Onglets panneau (cible Figma) |
| ---- | ------ | ------------------------ | ----------------------------- |
| **Parcelle** (`mode=1`) | Parcelle (violet) | Ancienne **fiche parcelle** (légende + documents à l’échelle parcelle) | **Infos** (règles intersectant la parcelle) + **Documents** |
| **Coordonnées** (`mode=3`) | Coordonnées | Règles au point cliqué (route `/coordonnees`) | **Infos** (règles au point, sinon « Aucune règle d’urbanisme trouvée. ») + **Documents** |
| **Territoire** (`mode=2`) | Territoire (vert) | **Fiche d’informations** au clic (commune / point) | **Documents**, **SUP**, **Procédures** (+ PSMV / SCoT si données) |

Changement de mode sur un point sans parcelle (donc sans emprise à recentrer) : la fiche du nouveau mode est tout de même chargée ; Parcelle affiche « Pas de parcelle à cet emplacement. », Coordonnées les règles au point.

La fiche parcelle **disparaît** de gpu-site (branche DSFR) : son contenu est **intégré** au mode Parcelle de entree-carto, sans page dédiée `/map/parcel-info/`.

## État actuel (entree-carto)

### Clic carte / recherche / permalink

- **Territoire :** `GET config.apiFicheInfoUrl` (`gpu_api_fiche_info`) avec `lon`, `lat`, `zoom`, `mode` — mapping vers onglets HTML (`documentTabs`).
- **Parcelle :** même API si configurée ; sinon APICarto `cadastre/parcelle` (en-tête + placeholders Infos/Documents).
- **Pas encore :** paramètres fiche-info complets (preview, `documentId`, communes absorbées, séquence anti-course, etc.).

### UI mode Parcelle

- Onglets **Infos** / **Documents** : chargement différé `gpu_api_parcel_fiche` ; cache mémoire par **`parcelId`** (`parcelFicheDetailCache.ts`) — reclic sur la même parcelle ou bouton « Charger les informations » sans nouvel appel si déjà en cache.
- Au clic carte, si l’API fiche-info répond, `parcelInfosHtml` / `parcelDocumentsHtml` sont **pré-remplis** depuis le JSON **point** (`/api/fiche-info`), pas depuis **`gpu_api_parcel_fiche`**.
- **Parcelles superposées au point** (ex. limite de communes, champ `otherParcels` de l’API) : `selection.extraParcels`, un bloc par parcelle à la suite de la première dans `.ec-fiche-info__inner--parcel` (`FicheParcelBlock.vue` : tag, bouton info → modale des références de **cette** parcelle, titre, onglets Infos / Documents), puis les notes `.ec-fiche-info__parcel-footnotes`. Toutes sont surlignées sur la carte et imprimées dans l’annexe fiche parcelle. Parcelle supplémentaire sans fiche : « Fiche indisponible pour cette parcelle. ». Le tag « Parcelle » de chaque bloc recentre sur **sa** parcelle ; le bouton de bascule (fiche Territoire, mode Coordonnées) liste toutes les parcelles : « Parcelle 0B 0140 / 0D 0182 ». À l’impression, les liens « fiche juridique de la SUP » sont retirés et les encarts de fin n’apparaissent qu’une fois.

### UI mode Territoire

- Proche du visuel cible (onglets Documents / SUP / Procédures) via `buildDocumentTabs`.
- Onglets DSFR animés par le JS DSFR (carrousel : glissement et hauteur, tous les panneaux rendus) ; sans JS DSFR, panneau sélectionné seul. L’onglet actif reste piloté par Vue : après chaque changement (mode, onglet, liste d’onglets), le JS DSFR est réaligné sur ce panneau (`src/lib/dsfrTabs.ts`). Changement de mode (Coordonnées, Parcelle, Territoire, dans l’ordre du sélecteur) : glissement latéral de la fiche ; chaque mode a son propre sous-panneau (`ec-fiche-info__inner--coordinates` / `--parcel` / `--territory`, Coordonnées réutilisant le gabarit parcelle avec des identifiants d’onglets propres) (0,3 s, désactivé si « réduire les animations » ; classes partagées `src/styles/slide-transition.css`, aussi utilisées par les onglets du catalogue).
- Manques fonctionnels listés au § « Écarts ».

## APIs gpu-site

### Fiche point (Territoire + en-tête parcelle au clic)

```
GET /api/fiche-info   (gpu_api_fiche_info)
```

Paramètres importants (voir FicheInfoDetaillee §6) :

| Paramètre | Usage |
| --------- | ----- |
| `lon`, `lat` | Obligatoires (sauf `supersede`) |
| `zoom` | Petite échelle, visibilité parcelle |
| `zone` | `production` / `validation` (preview) |
| `previewDocumentId` | Document en prévisualisation |
| `partition` | Filtre WFS en validation |
| `includeParcel` | Inclure attributs parcelle |
| `client`, `seq` | Abandon requêtes obsolètes |
| `supersede` | Contournement garde-fous coordonnées |

Réponse clé : `grid`, **`deletedGrids`** (communes absorbées), partitions `dus` / `psmvs` / `sups` / `scots`, `proceduresByDocument`, `typeref`, `parcel`, etc.

### Fiche parcelle (contenu détaillé à la parcelle)

```
GET /api/feature-info/parcel/{parcelId}/fiche   (gpu_api_parcel_fiche)
```

URL modèle injectée : `config.apiParcelFicheUrl` (placeholder `{parcelId}` dans gpu-client-config).

Réponse :

```json
{
  "parcel": { "type": "FeatureCollection", "features": [] },
  "features": [],
  "typeref": "01"
}
```

`parcelId` = `{code_dep}_{code_com}_{code_arr}_{com_abs}_{section}_{numero}` (gpu-site `ParcelService`, propriété `id` sur la feature cadastre).

Côté gpu-client, **ParcelLegend** + présentation documents transforment `features` en HTML (équivalent « VUE DETAILLEE DES DOCUMENTS D'URBANISME » + cartes documents). **À porter ou simplifier** dans entree-carto (configs `DU_CATEGORIES`, `SUP_CATEGORIES`, `LEGEND_CONFIG` déjà dans gpu-client-config).

## Comportement cible

### Mode Territoire (image maquette Territoire)

1. Clic / recherche → `fiche-info` avec paramètres complets selon contexte (carte normale vs **preview document**).
2. Titre : commune `(INSEE)` ; textes RNU / communes absorbées / documents manquants selon règles gpu-client.
3. Onglets :
   - **Documents** — DU / PSMV (panneau « Documents d’urbanisme ») ;
   - **SUP** ;
   - **Procédures** — procédures en cours.
4. Bandeau non-exécutoire, liens métadonnées / PDF, Envergo (si prévu).

### Mode Parcelle (image maquette Parcelle)

1. **Clic carte :** APICarto ou fiche-info **léger** — en-tête parcelle, bouton territoire, références cadastrales ; **ne pas** charger tout le détail tant que l’utilisateur n’a pas demandé (option produit : garder un résumé au clic).
2. **« Charger les informations »** (Infos ou Documents) :
   - construire `parcelId` depuis `selection.raw.parcel` ou propriétés cadastre ;
   - `GET apiParcelFicheUrl` ;
   - **Infos :** HTML type légende gpu-client (zonage, prescriptions, infos, MEC) ;
   - **Documents :** cartes documents intersectant la parcelle (badges **EN VIGUEUR** ou **NON EXÉCUTOIRE** + **APPROUVÉ** selon `effectiveStatus` / `status` ; statut **`document.preview`** → badge unique **PRÉVISUALISATION** bleu) ; encart « Certains documents ne sont pas exécutoires… » **uniquement** si au moins une carte est non exécutoire ; sans phrase d’intro « La parcelle est couverte… ».
   - **Bas de fiche (panneau)** : deux encarts DSFR (`fr-callout`) — caractère informatif non opposable ; SUP « protégées » + lien **FAQ** (`gpu.config.faqUrl`) lorsque configuré (`ficheParcelCallouts.ts`) ; en dernier, encart **Envergo** (simulateur de réglementation environnementale, comme gpu-client) au point de la cerise (`mlon` / `mlat`, 5 décimales au plus). Panneau seulement, pas à l’impression.
3. **Imprimer** : fenêtre d’impression navigateur une fois la fiche parcelle chargée (`gpu_api_parcel_fiche`).

### Preview document (`documentId`)

Hors fiche seule : au chargement carte en mode preview gpu-site :

- passer `previewDocumentId` / `zone=validation` à fiche-info au clic ;
- **recentrer** sur l’emprise du document (sans ouvrir la fiche ni placer la cerise au démarrage) ;
- activer les entrées catalogue correspondantes ;
- onglet **Documents** (territoire et parcelle) : tuile du document en **PRÉVISUALISATION** uniquement (pas EN VIGUEUR / HISTORIQUE).

Fichiers entree-carto concernés : permalink / `demoConfig`, `managedLayers`, `MapPermalinkSync`, service fiche (nouveaux query params).

### Communes absorbées (`deletedGrids`)

- Affichage titres / messages « commune fusionnée » ;
- recherche documents sur maillages absorbés quand aucune partition au point (règles FicheInfoDetaillee §11–12).

### Visibilité catalogue (couches Données)

Les cases cochées dans le catalogue (état reflété dans le **permalink** hash, clés `dev-du`, `dev-sup`, `dev-scot`, `mec`, etc.) pilotent la fiche :

- **Territoire** : onglets Documents / SUP / SCoT / Procédures (MEC) masqués si la famille est décochée ; contenu recalculé via `refreshFicheForCatalogVisibility` (`ficheCatalogVisibilityFilter.ts`, `ficheInfoFromGpuApi.ts`).
- **Parcelle** : sections **Infos** (zonage, prescriptions, SUP, MEC, SCoT…) et **Documents** (DU, SUP, SCoT, tuiles MEC de remplacement) filtrées ou reconstruites au changement catalogue (`TabPanelsControl`) ; **SUP** = assiettes intersectant la parcelle uniquement (pas la liste communale territoire). Une règle (zonage, prescription, SUP, SCoT) n’est affichée que si son document est en base **en production**, ou s’il s’agit du document affiché en **prévisualisation** (`config.document`, statut `document.preview`, même identifiant).
- **Requêtes (v2)** : au clic, seules les familles visibles partent en `activeFamilies` (`ficheActiveFamilies.ts`) ; si une famille est **réactivée** au même point cerise, un complément réseau ciblé fusionne le JSON (`ensureFicheFamiliesForCatalogAtMarker`).
- **Lien vers la fiche juridique** : dans les trois modes, les SUP de l’onglet Documents sont groupées par catégorie (ordre alphabétique), avec **un seul** lien « Lien vers la fiche juridique de la SUP (AC1) » au-dessus de la première tuile du groupe. Zone d’alerte EL9 : groupe EL9 en tête, tuile d’alerte puis documents EL9 sous le même lien (`buildSupGroupsHtml`, `ficheSupGroupedPresentation.ts`).
- **SUP territoire** : l’onglet **Servitude** liste les SUP **communales** (couche dérivée `municipality_sup` côté gpu-site), pas seulement celles dont l’assiette intersecte le clic.

### Liens externes (tuiles, procédures, PDF)

Les tuiles DSFR (`fr-tile__link`), liens SUP légaux et boutons pièce écrite PDF sont générés avec `target="_blank"` et `rel="noopener noreferrer"`. Le rendu passe par `SanitizedHtml` avec la prop `link-target-blank` pour que DOMPurify conserve l’attribut `target`.

## Écarts restants (après P0–P2)

| Priorité | Sujet | Fichiers / notes |
| -------- | ----- | ---------------- |
| P3 | **ParcelLegend** : libellés DU/SUP + pictos CNIG (`LEGEND_CONFIG`, `legendImageDetailDirectory`) — bascule lowscale/highscale au zoom carte (`useMapLegendZoom`) | `parcelLegendImage.ts`, `parcelFeatureLabel.ts` |
| P3 | Catalogue preview : activation partition côté arbre couches (embed gpu-site) | `gpuWmsLayers`, layer config |

## Fichiers de référence entree-carto

| Fichier | Rôle |
| ------- | ---- |
| `FicheInfoPanel.vue` | Layout Parcelle / Territoire, onglets DSFR (`fr-tabs`), chargement différé |
| `ficheInfoService.ts` | Fetch, cache par mode, APICarto, TabPanels |
| `parcelFicheDetailCache.ts` | Cache détail parcelle (`parcelId` → Infos/Documents + `_parcelFiche`) |
| `ficheInfoFromGpuApi.ts` | JSON fiche-info → `FicheInfoSelection` |
| `ficheDocumentPresentation.ts` | Cartes documents (Territoire / parcelle documents) |
| `ficheCadastreReferences.ts` | Modal références cadastrales |
| `ClickInfoControl.vue` | Déclencheur clic carte |

Voir aussi [ClickInfoControl](./ClickInfoControl.md), [MapModeSelector](./MapModeSelector.md), [TabPanelsControl](./TabPanelsControl.md).
