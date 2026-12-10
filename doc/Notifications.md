# Notifications (Notivue)

Toasts **style cartes.gouv.fr** pour retours utilisateur (succès, erreur, avertissement, info).

**Référence :** [cartes.gouv.fr-entree-carto](https://github.com/IGNF/cartes.gouv.fr-entree-carto) — `Main.vue`, `main.ts`, icônes `src/icons/Notification*.vue`.

## Stack

| Élément           | Fichier                                               |
| ----------------- | ----------------------------------------------------- |
| Plugin Vue        | [notivue](https://docs.notivue.smastrom.io/) `^2.4.x` |
| Conteneur + thème | `src/components/notifications/CartoNotifications.vue` |
| Thème DSFR        | `src/lib/notifications/cartoNotificationsTheme.ts`    |
| API `push.*`      | `src/lib/notifications/cartoNotifications.ts`         |
| Surcharges CSS    | `src/styles/notifications.css`                        |
| Icônes            | `src/components/notifications/icons/`                 |

## Configuration globale

Dans `src/main.ts` :

- `createNotivue({ position: 'bottom-center', limit: 3, enqueue: true, duration: 5000, … })` — disparition automatique après **5 s**
- CSS : `notivue/notification.css`, `notivue/animations.css`, `styles/notifications.css`
- Montage : `<CartoNotifications />` dans `App.vue`

## Utilisation

```ts
import { push } from '@/lib/notifications/cartoNotifications'

push.success({ title: 'Enregistré', message: 'Vos modifications ont été sauvegardées.' })
push.error({ title: 'Erreur', message: 'Impossible de charger la couche.' })
push.warning({ title: 'Attention', message: '…' })
push.info({ title: 'Information', message: '…' })
```

Le thème suit le schéma clair / sombre DSFR (`useScheme`).

## Alerte « Données indisponibles » (tuiles en erreur)

`useTileLoadErrors` (`src/composables/useTileLoadErrors.ts`, monté par `TabPanelsControl`) écoute `tileloaderror` / `tileloadend` des sources tuilées de la carte (couches ajoutées au fil de l’eau, groupes compris). Pour une couche, **≥ 3 erreurs en 10 s** et au moins autant d’erreurs que de succès → `push.warning` unique (« « X » ne s’affiche pas entièrement : le service ne répond pas. », variante fond de plan), puis plus d’alerte pour cette couche pendant **5 min**. Un chargement réussi efface l’état. Les agrégats WMS multi-couches sont ignorés (ils se dégroupent d’abord, voir `gpuWmsLayers`). Les couches en erreur sont signalées dans [DataLayersManagerPanel](./DataLayersManagerPanel.md).

## Démo

Sur `/map` (`DemoView.vue`), bouton fixe **« Tips »** (haut droite sur ordinateur, à gauche du bouton « Paramètres d’affichage ») → `pushRandomTip()` : astuce ou pensée aléatoire (une centaine), type de notification aléatoire.

## Personnalisation

Variables Notivue surchargées (couleurs DSFR) :

- Succès : `#18753c`
- Erreur : `#ce0500`
- Avertissement : `#b34000`
- Info : `#0063cb`
- Largeur : `350px`, coins : `--nv-radius: 0`

Messages longs : scroll dans `.Notivue__content-message` (max `min(32vh, 12rem)`).
