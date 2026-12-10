# Journal des modifications

Format [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/), versionnement [SemVer](https://semver.org/lang/fr/).

## [Non publié]

### Ajouté

- Fiche parcelle : toutes les parcelles présentes au point cliqué sont affichées, surlignées et imprimées, chacune avec ses références cadastrales et son recentrage ; le bouton de la fiche territoire les liste toutes.
- Fiche parcelle : lien vers le simulateur Envergo (réglementation environnementale) au point de la cerise.
- Alerte et repère dans le panneau des couches quand le service d’une couche ne répond pas.
- Démo : bouton « Tips » (astuces et pensées cartographiques) et « Paramètres d’affichage » (thème clair / sombre) dans l’en-tête.
- Croquis et mesures utilisables au tactile : loupe au-dessus du doigt, boutons Terminer / Dernier point / Annuler, zones de toucher agrandies, suppression de sommet.
- Croquis : segments déjà posés tracés en trait plein pendant le dessin des lignes et polygones.
- Sélecteur de couleur du croquis utilisable au tactile.
- Croquis : aimantation désactivée par défaut, activable en maintenant Ctrl ; éléments dessinés estompés dans la loupe tactile.
- Croquis : sous-outil « Supprimer un sommet » disponible sur tous les écrans (sommet non déplaçable dans ce mode) ; infobulle « Double-cliquez pour terminer » à la souris ; loupe tactile visible pendant tout le toucher.
- Démo Fiche info : affichage d’un document par son identifiant (prévisualisation selon son statut, vue sur son emprise).
- Mode « Coordonnées » : fiche des règles d’urbanisme au point cliqué uniquement, en premier dans le sélecteur de mode.
- Modes de la fiche info (Coordonnées, Parcelle, Territoire) choisis par la configuration de la carte ; carte principale limitée à Parcelle et Territoire.
- Fiche info Parcelle et Coordonnées : lien vers la fiche juridique des SUP, un seul par catégorie.
- Boussole : remet la carte face au nord, un second clic rend l’orientation précédente (ordinateur et mobile).
- Impression : bouton « Récupérer » à la fin de la préparation (feuille de partage sur téléphone, téléchargement sur ordinateur) ; un export identique est réaffiché sans nouvelle préparation ; sur téléphone, résolution limitée à 150 DPI, échelle et logos corrigés.
- Impression de la carte (PDF / PNG / JPEG) avec annexes : fiches territoire et parcelle, légendes.
- Fiche info parcelle / territoire branchée sur l’API gpu-site `/api/fiche-info` ([FicheInfoApi](./FicheInfoApi.md)).
- Fiche info : bouton « Réessayer » en cas d’échec, message dédié en cas de saturation (HTTP 429).
- Sélecteur de mode Parcelle / Territoire et emprise du lieu en rouge pointillé.
- Permalink de la carte (position, cerise, mode, couches) compatible gpu-client.
- Panneau latéral mobile en bottom sheet.
- Démo autonome avec assets DSFR / Remix locaux ([DemoExternal](./DemoExternal.md)).
- Référence des icônes ([icone-references](./icone-references.md)).
- Démo « Fiche info » : carte, catalogue, recherche de lieu, sélecteur de mode, recherche par identifiant de parcelle (`34_301_000_000_AS_0136` ou `34301000000AS0136`) et onglet « Données brutes » (champs non utilisés grisés).
- Démo « Fiche info » : bouton pour activer / désactiver l’interrogation au clic.

### Modifié

- Fiche info territoire : titre redondant retiré de l’onglet Procédures.
- Liens de carte beaucoup plus courts (seules les couches modifiées sont enregistrées) ; les anciens liens restent reconnus.
- Fiche info Territoire : l’onglet Procédures affiche aussi les procédures approuvées du document.
- Tuiles de procédures et de MEC homogènes : titre « Procédure … concernant {document} » et date de validation ou de démarrage ; les MEC non publiées n’apparaissent plus. Badge « Non exécutoire » sur les procédures concernées.
- Fiche info Parcelle et Coordonnées : couche SCoT décochée, plus aucune tuile SCoT (ni MEC de SCoT) dans l’onglet Documents.
- Démos (hors accueil) : en-tête réduit à la barre de navigation, sans logo ni titre ; en mobile, seulement le bouton « Menu ».
- Carte : parcelle en bleu, commune en rouge pointillé et arrondissement en orange pointillé, sans fond, dans tous les modes.
- Panneau ouvert : un clic ou une recherche ne change plus l’onglet affiché ni la hauteur du panneau (mobile).
- Changement de mode depuis les boutons de la fiche : la vue se recentre sur la parcelle ou la commune.
- Mobile : barre du bas adaptée aux petits écrans, attributions plus discrètes.
- Roue de patience dans les onglets Couches, Légendes et Données brutes pendant le chargement.
- Fiche info et catalogue : onglets animés comme le composant onglet DSFR, glissement de la fiche au changement de mode (Coordonnées, Parcelle, Territoire).
- Carte : plus de recentrage automatique sur la parcelle ou la commune (changement de mode, permalien) ; les tags Parcelle / Territoire de la fiche recentrent la vue.
- Fiche info : une seule requête par point, familles (DU, SUP, SCoT) demandées selon le catalogue.
- Fiche info : contenu filtré selon les couches cochées, mis à jour sans nouvel appel.
- Fonds Géoplateforme en WMTS et couche cadastre selon la commune, comme gpu-client.
- Contrôles carte harmonisés (couleurs, mobile, plein écran).
- Documentation en français uniquement, regroupée dans `doc/`.
- Mises à jour des dépendances.
- Carte : zoom par niveaux entiers, comme gpu-client (moins de tuiles chargées).
- Fonds de plan nets : mêmes tuiles que cartes.gouv.fr à zoom égal (libellés à leur taille normale) ; impression inchangée.
- Carte : couches GPU en résolution standard sur écran haute densité (tuiles 4 fois plus légères) ; impression toujours nette.
- Carte : affichage plus rapide et plus fluide (plus de chargements en parallèle, limites administratives chargées seulement quand elles s’affichent).
- Carte : couches GPU affichées ensemble chargées en une seule requête (moins de requêtes et de données par tuile).

### Corrigé

- Accessibilité : onglets du catalogue reconnus par les lecteurs d’écran ; libellés des couches hors échelle de zoom plus lisibles (contraste) ; boutons « Légendes » nommés par leur couche.
- Boutons de zoom et de boussole libellés en français et de façon homogène sur toutes les cartes.
- Impression de la fiche parcelle : encarts de fin imprimés une seule fois, sans feuille en trop ni contenu perdu sur les fiches longues ; sans lien vers la fiche juridique des SUP.
- Rechargement d’un lien de carte : ordre, opacité et réglages des groupes de couches restitués fidèlement.
- Boussole : l’icône ne fait plus de demi-tour inverse lors de grandes rotations.
- Affichage très étroit : boutons de la barre basse et barre de recherche de lieu (loupe, « Avancée ») à la bonne taille et alignés.
- Fiche info : la modale des références cadastrales est lisible en mode sombre.
- Fiche info : les règles d’urbanisme d’un document affiché en prévisualisation s’affichent.
- Fiche info : en passant de Parcelle à Coordonnées (ou l’inverse) là où il n’y a pas de parcelle, la fiche du nouveau mode s’affiche bien (coordonnées et règles au point, ou « Pas de parcelle à cet emplacement. »).
- Thème sombre : échelle lisible, fond Cadastre sur fond blanc ; impression (aperçu et fichier exporté) toujours en couleurs claires.
- Impression sur téléphone qui restait bloquée : export même si des tuiles manquent, mémoire libérée au fil de l’export, message de fin conservé.
- Démo fiche info : barre d’outils vide en bas de carte.
- Accueil : pictogrammes DSFR du bandeau qui ne s’affichaient pas.
- Fiche parcelle : mise en compatibilité d’un SCoT affichée en double dans l’onglet Documents.
- Fiche info territoire : documents invisibles dans les onglets sur la version construite.
- Légendes : plus de clignotement à chaque changement de zoom ; légendes hors échelle nettement grisées (titre, libellés, pictos).
- Fiche parcelle : périmètres d’informations manquants avec le catalogue du Géoportail de l’urbanisme.
- Fiche parcelle : lien vers la pièce écrite (PDF) de chaque règle quand le service ne fournit que le nom du fichier, servitudes comprises ; pas d’icône sans pièce écrite.
- Démo en ligne : emprise de la commune affichée en mode Territoire.
- Fiche info : les tuiles mènent à la page du document, jamais à un téléchargement (pas de lien si le document n’est pas en base) ; liens SUP et MEC corrigés sur le Géoportail de l’urbanisme.
- Fiche territoire : titre « Pas de commune à cet emplacement » et message adapté hors commune (en mer).
- Fiche info : servitude de passage sur le littoral (EL9) affichée pour les communes littorales (territoire) et dans la zone d’alerte (parcelle), avec lien vers l’article L. 121-31 du code de l’urbanisme.
- Couches WMS : héritage des niveaux de zoom du groupe parent.
- Carte : plus de zonage absent entre les zooms 11 et 11,4 ; catalogue grisé selon l’affichage réel des couches.
- Fiche info : chargements en double ou bloqués au rechargement et après une recherche.
- Fiche info : documents et règles SUP / SCoT / MEC affichés à tort ou manquants.
- Permalink : état des couches du catalogue mal restauré.
- Impression : rendu, pagination des annexes, lenteur et blocages d’export.
- Recherche de lieu : erreur 400 sur saisie avec espaces.
- Contrôle Territoires : erreur à l’ouverture.
- Croquis : accrochage aux sommets existants.

### Sécurité

- Déploiement GitHub Pages limité aux `push` du dépôt.
- Suppression de l’`eval` de la recherche geopf, contrôle des bundles `dist/` en CI.
- Assainissement HTML renforcé (DOMPurify, liens `target`).

## [0.3.0] - 2026-09-25

### Ajouté

- Bundles autonomes : search-engine, location-search, geometry-editor, sketch.
- Démo accueil GPU et carte pilotée par `demo-config`.
- Panneau latéral, croquis, éditeur de géométries, registre WMS.
- Tests, lint, CI et démo GitHub Pages.

### Modifié

- Stack Vue 3 + OpenLayers 10 + VueDSFR en remplacement de gpu-client.

[Non publié]: https://github.com/IGNF/gpu-entree-carto/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/IGNF/gpu-entree-carto/releases/tag/v0.3.0
